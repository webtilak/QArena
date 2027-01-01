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
        mine = rows[-1] if len(rows) == 13 else None
        return send(dict(alias=mine["handle"] if mine else None, mine=mine, total=len(rows), top=rows[:3],
                         topCount=3, current=n, matched=len(matches), pages=2 if len(matches)>10 else 1,
                         rows=matches[(n-1)*10:n*10]))
    errors.append(urlsplit(req.url).path)
    route.abort()


def link_navigation_key(p, engine):
    if engine != "webkit":
        return "Tab"
    # Measure native link navigation outside QArena, before any app scripts run.
    p.set_content('<input id="start"><a href="#end" id="plain">Plain link</a><input id="end">')
    for key in ("Tab", "Alt+Tab"):
        p.locator("#start").focus()
        p.keyboard.press(key)
        target = p.evaluate("document.activeElement.id")
        print("WebKit plain link probe", key, "reached", target or "document", flush=True)
        if target == "plain":
            return key
        if key == "Tab":
            assert target == "end", "Tab did not advance to either the link or the following input"
    # Only used if Tab skipped an ordinary link and the alternate key did not reach it.
    return None


def check_skip_link(p, skip, key):
    expect(skip).to_have_attribute("href", "#qm-content")
    # Verify sequence independently, including on ports that tab only to form fields.
    assert skip.evaluate("""link => {
        const stops = Array.from(document.querySelectorAll('*')).filter(el =>
            el.tabIndex >= 0 && !el.matches(':disabled') && !el.closest('[inert]') &&
            el.getClientRects().length && getComputedStyle(el).visibility === 'visible')
        return link.tabIndex === 0 && stops[0] === link && !stops.some(el => el.tabIndex > 0)
    }"""), "Skip to content must be the first eligible control"
    if key:
        p.keyboard.press(key)
    else:
        print("LIMIT WebKit omitted plain links. Checking DOM order, focus and Enter separately.", flush=True)
        skip.focus()
    print("Skip navigation", key or "direct focus", "reached", p.evaluate(
        "document.activeElement.tagName + ' ' + (document.activeElement.id || document.activeElement.className)"),
        flush=True)
    expect(skip).to_be_focused()
    expect(skip).to_be_in_viewport()
    p.keyboard.press("Enter")
    expect(p.locator("#qm-content")).to_be_focused()
    expect(p).to_have_url(origin + "/support")


def check_navigation(browser, engine):
    # Use a fresh session so the leaderboard's delayed replies stay isolated.
    p = browser.new_page(service_workers="block", reduced_motion="reduce",
                         viewport={"width":320, "height":568}, has_touch=True)
    p.set_default_timeout(10000)
    p.bring_to_front()
    key = link_navigation_key(p, engine)
    p.route("**/*", intercept)
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.add_init_script("localStorage.setItem('sb-qa-security-auth-token',JSON.stringify("+json.dumps(session())+"))")
    p.goto(origin + "/support")
    p.locator("#qa-screen[hidden] ~ #root:not([inert]) main h1").wait_for()
    menu = p.locator("#qm-open")
    dialog = p.locator(".qm-drawer")
    close = dialog.get_by_role("button", name="Close navigation", exact=True)
    support = dialog.get_by_role("link", name="Support", exact=True)
    skip = p.get_by_role("link", name="Skip to content", exact=True)
    p.bring_to_front()
    check_skip_link(p, skip, key)
    expect(menu).to_have_attribute("aria-controls", "qm-navigation")
    expect(menu).to_have_attribute("aria-haspopup", "dialog")
    expect(menu).to_have_attribute("aria-expanded", "false")
    menu.focus()
    p.keyboard.press("Enter")
    expect(close).to_be_focused()
    expect(menu).to_have_attribute("aria-expanded", "true")
    expect(support).to_have_attribute("aria-current", "page")
    p.keyboard.press("Escape")
    expect(dialog).to_be_hidden()
    expect(menu).to_be_focused()
    expect(menu).to_have_attribute("aria-expanded", "false")
    print("PASS", engine, "member skip link, keyboard open, Escape and focus return")

    menu.tap()
    expect(close).to_be_focused()
    for target in (menu, close, support):
        box = target.bounding_box()
        assert box and min(box["width"], box["height"]) >= 44, box
    p.set_viewport_size({"width":568, "height":320})
    links = dialog.locator(".qm-drawer-links a")
    expect(links).to_have_count(7)
    for link in links.all():
        link.focus()
        expect(link).to_be_in_viewport(ratio=0.99)
        expect(close).to_be_in_viewport(ratio=0.99)
    expect(support).to_be_focused()
    assert p.evaluate("document.documentElement.scrollWidth <= innerWidth")
    close.tap()
    expect(menu).to_be_focused()
    expect(menu).to_have_attribute("aria-expanded", "false")
    print("PASS", engine, "44px menu targets and reachable landscape close control")

    menu.tap()
    expect(close).to_be_focused()
    desktop = {"width":1280, "height":720}
    mobile = {"width":320, "height":568}
    p.set_viewport_size(desktop)
    expect(dialog).to_be_hidden()
    expect(p.locator(".qm-side a[href='/support']")).to_be_focused()
    collapse = p.locator("#qm-collapse")
    collapse.click()
    expect(collapse).to_have_attribute("aria-expanded", "false")
    p.locator(".qm-side a[href='/profile']").focus()
    p.set_viewport_size(mobile)
    expect(menu).to_be_focused()
    expect(menu).to_have_attribute("aria-expanded", "false")
    copy = p.locator("#support button")
    copy.focus()
    for size in (desktop, mobile):
        p.set_viewport_size(size)
        expect(collapse if size == desktop else menu).to_be_visible()
        expect(copy).to_be_focused()
    menu.tap()
    dialog.get_by_role("link", name="Leaderboard", exact=True).tap()
    expect(p).to_have_url(origin + "/leaderboard")
    expect(dialog).to_be_hidden()
    expect(menu).to_have_attribute("aria-expanded", "false")
    expect(p.locator(".qm-top strong")).to_have_text("Leaderboard")
    expect(p.locator("#qa-screen[hidden] ~ #root:not([inert]) main h1")).to_be_visible()
    assert p.evaluate("document.documentElement.scrollWidth <= innerWidth")
    p.unroute_all(behavior="wait")
    p.close()
    assert not errors, errors
    print("PASS", engine, "member resize focus, content focus and touch route change")


with sync_playwright() as pw:
    engine = os.getenv("QA_BROWSER", "chromium")
    browser = getattr(pw, engine).launch(executable_path=os.getenv("CHROMIUM") if engine=="chromium" else None)
    check_navigation(browser, engine)
    queries.clear()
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
    # Hold a real client RPC at the fetch boundary. It may resolve after abort.
    page.evaluate("""() => {
      const send = window.fetch.bind(window)
      window.aliasCalls = []
      window.fetch = (input, options) => {
        const url = String(input.url || input)
        if (url.endsWith('/auth/v1/user') && window.holdUser) {
          window.holdUser = false
          return new Promise(resolve => {
            window.resumeUser = () => resolve(send(input, options))
          })
        }
        if (!url.endsWith('/rpc/qa_board_alias')) return send(input, options)
        return new Promise(resolve => {
          const signal = options?.signal || input.signal
          aliasCalls.push({
            handle: JSON.parse(options.body).p_handle,
            get aborted() { return signal?.aborted === true },
            reply(status = 204, body = null) {
              resolve(new Response(body && JSON.stringify(body), {
                status, headers:{'Content-Type':'application/json'}
              }))
            }
          })
        })
      }
    }""")
    manage = page.get_by_text("Manage alias and visibility", exact=True)
    manage.click()
    alias = page.get_by_role("textbox", name="Leaderboard alias")
    save = page.get_by_role("button", name="Save alias", exact=True)
    leave = page.get_by_role("button", name="Leave leaderboard", exact=True)
    alias.fill("NextPlayer")
    before = len(queries)
    save.click()
    page.wait_for_function("aliasCalls.length === 1")
    expect(refresh).to_be_disabled()
    expect(refresh).to_be_enabled(timeout=18000)
    alert = page.get_by_role("alert")
    profile = page.locator(".qb-personal h2")
    expect(alert).to_contain_text("Could not confirm the change")
    expect(profile).to_have_count(0)
    assert page.evaluate("aliasCalls[0].aborted")
    assert len(queries) == before
    # The server accepted the change, but the response got lost.
    rows[-1]["handle"] = "NextPlayer"
    refresh.click()
    expect(profile).to_have_text("NextPlayer")
    assert queries[before:] == [dict(p_period="week", p_search="", p_page=2)]
    assert page.evaluate("aliasCalls.map(c=>c.handle)") == ["NextPlayer"]
    print("PASS", engine, "alias timeout and read-only refresh without replay")

    manage.click()
    alias.fill("Taken_17")
    save.click()
    page.wait_for_function("aliasCalls.length === 2")
    page.evaluate("aliasCalls[0].reply()")
    page.evaluate("aliasCalls[1].reply(409, {code:'23505', message:'Conflict'})")
    expect(page.locator(".qb-notice")).to_have_text("That alias is taken. Try another.")
    expect(alias).to_have_value("Taken_17")
    expect(profile).to_have_text("NextPlayer")
    expect(leave).to_be_enabled()
    assert len(queries) == before + 1
    print("PASS", engine, "late alias success cannot replace a newer conflict")

    # A delayed user lookup may finish after the deadline. No write may follow.
    page.evaluate("window.holdUser = true")
    leave.click()
    page.wait_for_function("typeof window.resumeUser === 'function'")
    expect(page.locator(".qb-notice")).to_contain_text("No change was sent", timeout=18000)
    expect(leave).to_be_enabled()
    page.evaluate("resumeUser()")
    expect(profile).to_have_text("NextPlayer")
    # The next deliberate action must be the only leave request.
    leave.click()
    page.wait_for_function("aliasCalls.length >= 3")
    page.evaluate("aliasCalls[2].reply(503, {message:'Unavailable'})")
    expect(alert).to_contain_text("Could not confirm the change")
    expect(profile).to_have_count(0)
    rows.pop()
    refresh.click()
    expect(profile).to_have_text("Join with an alias")
    assert page.evaluate("aliasCalls.map(c=>c.handle)") == ["NextPlayer","Taken_17",""]
    assert len(queries) == before + 2
    print("PASS", engine, "expired session check sends nothing and unconfirmed leave recovers by refresh")

    alias.fill("Fresh_17")
    page.get_by_role("button", name="Join leaderboard").click()
    page.wait_for_function("aliasCalls.length === 4")
    rows.append(dict(handle="Fresh_17", place=13, bugs=1, points=187))
    page.evaluate("aliasCalls[3].reply()")
    expect(profile).to_have_text("Fresh_17")
    expect(page.locator(".qb-notice")).to_have_text("Alias saved.")
    assert queries[-1] == dict(p_period="week", p_search="", p_page=1)
    assert page.evaluate("aliasCalls.map(c=>c.handle)") == ["NextPlayer","Taken_17","","Fresh_17"]
    print("PASS", engine, "confirmed rejoin refreshes standings and preserves period")
    assert not errors, errors
    page.close()
    browser.close()
    print("PASS",engine,"pagination, search, period reset, missing chunk recovery")
