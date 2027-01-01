"""Offline fixtures for the QArena mock production preview only. No live credentials."""
import base64
import json
import os
import time
from urllib.parse import parse_qs, urlsplit
from playwright.sync_api import sync_playwright, expect

origin = "http://127.0.0.1:5185"
host = "https://qa-security.invalid"
factors = [dict(id=name.lower(), friendly_name=name+" device", factor_type="totp",
                created_at="2026-12-25T12:00:00Z", status="verified") for name in ("Backup", "Primary")]
user = dict(id="00000000-0000-4000-8000-000000000001", email="fixture@example.invalid",
            app_metadata={"provider":"email","providers":["email"]}, user_metadata={}, factors=factors)
events, errors, lookups = [], [], []
mode = "normal"

# One aggregate per challenge, in ascending challenge_id order.
progress = [dict(challenge_id=key, xp=xp) for key, xp in (
    ("calculator",100), ("cart",250), ("exam",400), ("login",100), ("registration",100))]
progress_case = "normal"
progress_reads = []

def profile_progress(route):
    req = route.request
    query = parse_qs(urlsplit(req.url).query)
    assert query["user_id"] == ["eq."+user["id"]]
    start = int(query.get("offset", ["0"])[0])
    progress_reads.append((start, query.get("order"), "count=exact" in req.headers.get("prefer","")))
    rows = [] if progress_case == "empty" else progress
    cap = len(progress) if progress_case == "normal" else 2
    limit = min(cap, int(query.get("limit", [str(cap)])[0]))
    part = rows[start:start+limit]
    if progress_case == "missing" and start == 2:
        part = []
    total = str(len(rows)) if "count=exact" in req.headers.get("prefer","") else "*"
    bounds = f"{start}-{start+len(part)-1}" if part else "*"
    return route.fulfill(json=part, status=206 if part and len(part)<len(rows) else 200,
        headers={"Access-Control-Allow-Origin":origin, "Access-Control-Expose-Headers":"Content-Range",
                 "Content-Range":bounds+"/"+total})

def session():
    def encode(obj):
        return base64.urlsafe_b64encode(json.dumps(obj).encode()).decode().rstrip("=")
    expires = int(time.time())+3600
    token = encode({"alg":"HS256"})+"."+encode({"aal":"aal2","sub":user["id"],"exp":expires})+".dGVzdA"
    return dict(access_token=token, refresh_token="fixture", user=user, expires_at=expires,
                expires_in=3600, token_type="bearer")

def route_request(route):
    req = route.request
    if req.url.startswith(origin+"/"):
        return route.continue_()
    def reply(body, status=200):
        route.fulfill(json=body, status=status, headers={"Access-Control-Allow-Origin":origin})
    path = urlsplit(req.url).path
    if req.url.startswith(host+"/"):
        if req.method == "GET":
            if path == "/functions/v1/hyper-responder":
                assert not urlsplit(req.url).query and req.post_data is None
                lookups.append(mode)
                if mode == "offline":
                    return route.abort()
                if mode == "denied":
                    return reply({"state":"session"},403)
                if mode == "outage":
                    return reply({"state":"unavailable"},503)
                return reply({"state":"pair" if mode == "normal" else mode})
            if path == "/auth/v1/user":
                return reply(dict(user, factors=factors[:1]) if mode=="changed" else user)
            if path == "/rest/v1/profiles":
                return reply(dict(display_name="Fixture",bio="",github="",linkedin="",avatar=""))
            if path == "/rest/v1/user_progress":
                return profile_progress(route)
        if req.method == "POST":
            if path == "/rest/v1/rpc/qa_registered":
                return reply(True)
            for factor in ("primary","backup"):
                prefix = "/auth/v1/factors/"+factor+"/"
                if path == prefix+"challenge":
                    events.append((factor,"challenge"))
                    return reply({"id":"fixture-"+factor})
                if path == prefix+"verify":
                    events.append((factor,"verify"))
                    assert req.post_data_json["challenge_id"]=="fixture-"+factor
                    if req.post_data_json["code"] != "123456":
                        return reply({"message":"Rejected fixture"},422)
                    if width == 320:
                        time.sleep(0.45)
                    return reply(session())
    errors.append("Unexpected request "+req.method+" "+path)
    route.abort()

with sync_playwright() as pw:
    engine = os.environ.get("QA_BROWSER","chromium")
    if engine not in ("chromium","firefox","webkit"):
        raise ValueError("Unknown engine")
    browser = getattr(pw,engine).launch(executable_path=os.environ.get("CHROMIUM") if engine=="chromium" else None)
    page = browser.new_page(service_workers="block", reduced_motion="reduce")
    page.route("**/*",route_request)
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.add_init_script("localStorage.setItem('sb-qa-security-auth-token',JSON.stringify("+json.dumps(session())+"))")
    page.set_default_timeout(6000)
    def click(label):
        page.get_by_role("button",name=label, exact=True).click()
    # One document only. Stall both reads, then fail XP while profile is pending.
    page.add_init_script("""(() => {
      if (location.pathname !== '/profile' || sessionStorage.profileProbe) return
      sessionStorage.profileProbe = 'done'
      const send = window.fetch.bind(window)
      const state = window.profileProbe = {profiles:0,user_progress:0,aborts:[],late:[]}
      window.fetch = (input, options) => {
        const path = new URL(input.url || input, location.href).pathname
        const table = path.split('/').pop()
        if (path !== '/rest/v1/profiles' && path !== '/rest/v1/user_progress') return send(input, options)
        const attempt = ++state[table]
        if (attempt > 2) return send(input, options)
        if (attempt === 2 && table === 'user_progress') {
          return Promise.resolve(new Response(JSON.stringify({message:'Fixture unavailable'}),
            {status:403,headers:{'Content-Type':'application/json'}}))
        }
        const signal = options?.signal || input.signal
        signal?.addEventListener('abort', () => state.aborts.push(table+attempt))
        return new Promise(resolve => state.late.push(() => {
          const body = table === 'profiles' ? {display_name:'Stale',avatar:'',bio:'',github:'',linkedin:''} : [{xp:1}]
          resolve(new Response(JSON.stringify(body),{headers:{'Content-Type':'application/json'}}))
        }))
      }
    })()""")
    page.goto(origin+"/profile")
    page.wait_for_function("window.profileProbe?.late.length === 2", timeout=12000)
    alert = page.get_by_role("alert")
    expect(alert).to_contain_text("load your profile",timeout=18000)
    expect(page.get_by_role("button",name="Log out",exact=True)).to_be_enabled()
    assert sorted(page.evaluate("profileProbe.aborts")) == ["profiles1","user_progress1"]
    click("Retry")
    page.wait_for_function("profileProbe.aborts.includes('profiles2')",timeout=5000)
    expect(alert).to_contain_text("load your profile")
    click("Retry")
    expect(page.get_by_role("heading",name="Fixture",exact=True)).to_be_visible()
    expect(page.get_by_text("950 XP earned",exact=True)).to_be_visible()
    page.evaluate("async () => { profileProbe.late.forEach(fn=>fn()); await new Promise(r=>setTimeout(r, 0)) }")
    expect(page.get_by_role("heading",name="Fixture",exact=True)).to_be_visible()
    expect(page.get_by_text("950 XP earned",exact=True)).to_be_visible()
    assert page.evaluate("[profileProbe.profiles,profileProbe.user_progress]") == [3,3]
    assert not errors, errors
    print("PASS",engine,"profile deadline, sibling cancellation, retry and late response isolation")
    progress_case = "capped"
    progress_reads.clear()
    page.goto(origin+"/profile")
    earned = page.locator(".qs-summary p").filter(has_text="XP earned")
    expect(earned).to_have_text("950 XP earned")
    expect(page.locator(".qs-level")).to_have_text("Level 5 · Arena Master")
    expect(page.get_by_role("progressbar",name="Level progress")).to_have_attribute("value","100")
    expected = [(start, ["challenge_id.asc"], start == 0) for start in (0,2,4)]
    assert progress_reads == expected, progress_reads
    progress_case = "missing"
    progress_reads.clear()
    page.reload()
    expect(alert).to_contain_text("load your profile")
    expect(earned).to_have_count(0)
    assert progress_reads == expected[:2], progress_reads
    progress_case = "capped"
    progress_reads.clear()
    click("Retry")
    expect(earned).to_have_text("950 XP earned")
    assert progress_reads == expected, progress_reads
    progress_case = "empty"
    page.reload()
    expect(earned).to_have_text("0 XP earned")
    expect(page.locator(".qs-level")).to_have_text("Level 1 · QA Explorer")
    expect(page.get_by_role("progressbar",name="Level progress")).to_have_attribute("value","0")
    assert not errors, errors
    progress_case = "normal"
    print("PASS",engine,"profile 950 XP under a two-row cap, level, partial failure, retry and zero XP")
    panel = page.locator(".qs-device-help")
    field = panel.locator("input")
    for width, target, other in [(1280,"Primary","Backup"),(320,"Backup","Primary")]:
        events.clear()
        page.set_viewport_size({"width":width,"height":850})
        page.goto(origin+"/profile")
        click("Account & security")
        panel.locator("summary").click()
        lookups.clear()
        for mode, message in [
            ("denied","current account"), ("outage","unavailable"), ("pending","pending"),
            ("review","ambiguous"), ("unknown","unavailable"), ("offline","unavailable")
        ]:
            click(target+" device")
            expect(panel.locator("[role=status]")).to_contain_text(message)
            expect(field).to_have_count(0)
            assert lookups[-1] == mode and not events
        mode = "normal"
        click(target+" device")
        field.fill("123456")
        mode = "single"
        click("Verify other device")
        expect(panel).to_contain_text("list changed")
        expect(field).to_have_count(0)
        assert lookups[-2:] == ["normal","single"] and not events
        print("PASS", engine, width, "server errors, recovery and inventory change before challenge")
        mode = "normal"
        lookups.clear()
        click(target+" device")
        expect(field).to_be_visible()
        expect(panel.locator("label")).to_contain_text(other+" device")
        # Keep invalid input local and make the reason available to screen readers.
        problem = panel.get_by_role("alert")
        opener = panel.get_by_role("button", name=target+" device", exact=True)
        for value in ("", "12a456", "123"):
            field.fill(value)
            expect(problem).to_have_count(0)
            if value == "12a456":
                field.press("Enter")
            else:
                click("Verify other device")
            expect(problem).to_contain_text("Enter all six digits")
            expect(field).to_have_value(value)
            expect(field).to_be_focused()
            expect(field).to_have_attribute("aria-invalid", "true")
            error_id = problem.get_attribute("id")
            assert error_id and field.get_attribute("aria-describedby") == error_id
            assert lookups == ["normal"] and not events
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        click("Cancel")
        expect(field).to_have_count(0)
        expect(problem).to_have_count(0)
        expect(opener).to_be_focused()
        assert lookups == ["normal"] and not events
        print("PASS", engine, width, "inline code feedback, no verification and Cancel restores device focus")
        click(target+" device")
        expect(field).to_have_value("")
        expect(problem).to_have_count(0)
        field.fill("12")
        field.press("Enter")
        expect(problem).to_be_visible()
        field.fill("123456")
        expect(problem).to_have_count(0)
        assert field.get_attribute("aria-invalid") is None
        assert field.get_attribute("aria-describedby") is None
        assert lookups == ["normal"]*2 and not events
        print("PASS", engine, width, "reopened device form is empty and corrected input clears the error")
        mode = "changed"
        click("Verify other device")
        expect(panel).to_contain_text("list changed")
        assert not events
        mode = "normal"
        click(target+" device")
        field.fill("000000")
        click("Verify other device")
        expect(panel.locator("[role=status]")).to_contain_text("fresh code")
        expect(field).to_have_value("")
        pair = [(other.lower(),"challenge"),(other.lower(),"verify")]
        assert events == pair, (events,errors)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        field.fill("123456")
        panel.locator("form").evaluate("form => { form.requestSubmit(); form.requestSubmit() }")
        expect(page.locator(".qs-device-result")).to_contain_text(other+" device code accepted")
        expect(page.locator(".qs-factors li")).to_have_count(2)
        assert events == pair*2 and not errors, (events,errors)
        assert lookups == ["normal"]*5, lookups
        page.reload()
        expect(page.locator(".qs-sections")).to_be_visible()
        expect(page.locator(".qs-device-result")).to_have_count(0)
        assert not errors, errors
        print("PASS", engine, width, "cancel, stale inventory, wrong code, single verification, refresh")
    browser.close()
