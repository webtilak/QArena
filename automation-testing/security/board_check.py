"""Offline fixtures for the QArena mock production preview only. No live credentials."""
import base64
import json
import os
import time
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect

origin = "http://127.0.0.1:5185"
host = "https://qa-security.invalid"
factors = [dict(id=name.lower(), friendly_name=name+" device", factor_type="totp",
                created_at="2026-12-25T12:00:00Z", status="verified") for name in ("Backup", "Primary")]
user = dict(id="00000000-0000-4000-8000-000000000001", email="fixture@example.invalid",
            app_metadata={"provider":"email","providers":["email"]}, user_metadata={}, factors=factors)
errors = []

def session():
    def encode(obj):
        return base64.urlsafe_b64encode(json.dumps(obj).encode()).decode().rstrip("=")
    expires = int(time.time())+3600
    token = encode({"alg":"HS256"})+"."+encode({"aal":"aal2","sub":user["id"],"exp":expires})+".dGVzdA"
    return dict(access_token=token, refresh_token="fixture", user=user, expires_at=expires,
                expires_in=3600, token_type="bearer")

rows = [dict(handle=f"Player_{i:02}", place=i, bugs=1, points=200-i) for i in range(1, 14)]
queries = []


def intercept(route):
    req = route.request
    if req.url.startswith(origin + "/"):
        return route.continue_()

    def send(value):
        return route.fulfill(json=value, headers={"Access-Control-Allow-Origin": origin})

    if req.url == host + "/auth/v1/user":
        return send(user)
    if req.url == host + "/rest/v1/rpc/qa_registered":
        return send(True)
    if req.url == host + "/rest/v1/rpc/qa_board_page":
        args = req.post_data_json
        queries.append(args)
        matches = [r for r in rows if args["p_search"].lower() in r["handle"].lower()]
        n = args["p_page"]
        return send(dict(alias="Player_13", mine=rows[-1], total=len(rows), top=rows[:3],
                         topCount=3, current=n, matched=len(matches), pages=2 if len(matches)>10 else 1,
                         rows=matches[(n-1)*10:n*10]))
    errors.append(urlsplit(req.url).path)
    route.abort()


with sync_playwright() as pw:
    engine = os.getenv("QA_BROWSER", "chromium")
    browser = getattr(pw, engine).launch(executable_path=os.getenv("CHROMIUM") if engine=="chromium" else None)
    page = browser.new_page(service_workers="block", reduced_motion="reduce")
    page.route("**/*", intercept)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script("localStorage.setItem('sb-qa-security-auth-token',JSON.stringify("+json.dumps(session())+"))")
    # Intercept before the first navigation, while the JS module is still cold.
    # A failed module fetch may surface as requestfailed instead of response.
    # Record completion of the actual route handler and assert the visible fallback.
    pattern = "**/assets/Leaderboard-*.js"
    failures = set()
    statuses = []

    def record_response(response):
        path = urlsplit(response.url).path
        if path.startswith("/assets/Leaderboard-") and path.endswith(".js"):
            statuses.append(response.status)
            print("Browser module response", engine, response.status, path)

    restored = set()
    recovering = False

    def serve_chunk(route):
        url = route.request.url
        assert url.startswith(origin + "/assets/Leaderboard-")
        if recovering:
            assert url in failures, "Reload requested a different module"
            response = route.fetch(max_redirects=0, timeout=10000)
            print("Preview module response", engine, response.status, urlsplit(url).path)
            assert response.status == 200, response.status
            assert "javascript" in response.headers.get("content-type", "").lower()
            assert response.body(), "Empty leaderboard module"
            route.fulfill(response=response)
            restored.add(url)
            return
        route.fulfill(status=404, content_type="application/javascript", body="// Missing test chunk",
                      headers={"Cache-Control": "no-store"})
        failures.add(url)
        print("Injected HTTP 404", engine, urlsplit(url).path)

    page.on("response", record_response)
    page.route(pattern, serve_chunk)
    page.goto(origin+"/leaderboard")
    reload_button = page.get_by_role("button", name="Reload page", exact=True)
    expect(reload_button).to_be_visible()
    assert len(failures) == 1, "Expected a single unavailable module URL"
    assert all(status == 404 for status in statuses), statuses
    assert not queries, "Standings requested before module recovery"
    expect(page.get_by_role("alert")).to_contain_text("This page could not load")
    expect(page.get_by_role("alert")).not_to_contain_text("TypeError")
    expect(page.get_by_role("table")).to_have_count(0)
    # Keep routing installed across reload. Check the preview's real response
    # and the new document independently of browser response event ordering.
    page.evaluate("window.__qaBeforeReload = true")
    recovering = True
    reload_button.click()
    page.wait_for_function("window.__qaBeforeReload === undefined && document.readyState !== 'loading'",
                           timeout=10000)
    expect(page).to_have_url(origin+"/leaderboard")
    table = page.get_by_role("table")
    expect(table.locator("tbody tr")).to_have_count(10, timeout=10000)
    expect(page.get_by_role("alert")).to_have_count(0)
    assert restored == failures, "Original failed module was not served on reload"
    assert all(status in (404, 200) for status in statuses), statuses
    assert queries and queries[-1] == dict(p_period="all", p_page=1, p_search="")
    print("PASS", engine, "reload fetched restored leaderboard chunk")
    page.get_by_role("button", name="Next", exact=True).click()
    expect(table.locator("tbody tr")).to_have_count(3)
    search = page.get_by_role("searchbox")
    search.fill("Player_1")
    search.fill("Player_13")
    expect(table.locator("tbody tr")).to_have_count(1)
    expect(table).to_contain_text("#13")
    assert queries[-1] == dict(p_period="all", p_page=1, p_search="Player_13")
    search.fill("absent")
    expect(page.get_by_text("No matching aliases.")).to_be_visible()
    page.get_by_role("button", name="Clear search").click()
    expect(table.locator("tbody tr")).to_have_count(10)
    page.get_by_role("button", name="This week").click()
    expect(table).to_be_visible()
    assert queries[-1]["p_period"] == "week"
    # Simulate a fetch adapter that receives abort but resolves late.
    page.evaluate("""() => {
      const send = window.fetch.bind(window)
      window.fetch = (input, options) => {
        if (String(input.url || input).endsWith('/rpc/qa_board_page') && !window.releaseBoard) {
          const signal = options?.signal || input.signal
          signal.addEventListener('abort', () => { window.boardAborted = true })
          return new Promise(resolve => {
            window.releaseBoard = () => resolve(new Response(JSON.stringify({
              alias:null, mine:null, total:0, top:[], topCount:0,
              current:1, matched:0, pages:1, rows:[]
            }), {headers:{'Content-Type':'application/json'}}))
          })
        }
        return send(input, options)
      }
    }""")
    refresh = page.get_by_role("button", name="Refresh", exact=True)
    refresh.click()
    page.wait_for_function("window.boardAborted === true", timeout=18000)
    expect(page.get_by_role("alert")).to_contain_text("Could not load scores")
    refresh.click()
    expect(table.locator("tbody tr")).to_have_count(10)
    page.evaluate("async () => { window.releaseBoard(); await new Promise(r=>setTimeout(r, 0)) }")
    expect(table.locator("tbody tr")).to_have_count(10)
    expect(page.get_by_role("alert")).to_have_count(0)
    print("PASS", engine, "timeout, refresh and late response isolation")
    before = len(queries)
    page.get_by_role("button", name="Next", exact=True).click()
    expect(table.locator("tbody tr")).to_have_count(3)
    search.fill("   ")
    expect(page.get_by_role("button", name="Next", exact=True)).to_be_disabled()
    expect(table.locator("tbody tr")).to_have_count(3)
    assert queries[before:] == [dict(p_period="week", p_search="", p_page=2)]
    print("PASS", engine, "whitespace preserved pagination without redundant search")
    assert not errors, errors
    browser.close()
    print("PASS",engine,"pagination, search, period reset, missing chunk recovery")
