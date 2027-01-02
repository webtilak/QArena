"""Cross-browser preview exercise with the real Supabase client and intercepted, synthetic API responses."""
import base64
import csv
import json
import os
import time
from urllib.parse import urlparse, parse_qs
from playwright.sync_api import sync_playwright, expect

origin = "http://127.0.0.1:5185"
host = "https://qa-security.invalid"
user = {"id": "00000000-0000-4000-8000-000000000001", "email": "tester@example.invalid",
        "app_metadata": {"provider":"email"}, "user_metadata": {}, "factors":[]}
calls = []
errors = []
registered = False
dashboard_reads = []
history_case = "normal"
history_reads = []
paged_reports = False
paged_progress = False
break_progress = False
progress_reads = []
offsets = {key: [] for key in ("bug_reports","challenges","xp_transactions")}

def session(level):
    def enc(data):
        return base64.urlsafe_b64encode(json.dumps(data).encode()).decode().rstrip("=")
    # Nonfunctional test payloads for the client's local assurance-level decoder.
    token = enc({"alg":"HS256"})+"."+enc({"aal":level,"exp":int(time.time())+3600,"sub":user["id"]})+".dGVzdA"
    return dict(access_token=token, refresh_token="fixture", user=user, expires_in=3600, token_type="bearer")

def progress_page(route, table):
    # Model a server that returns at most one row, even for a larger requested range.
    request = route.request
    query = parse_qs(urlparse(request.url).query)
    if table not in ("achievements", "challenges"):
        assert query["user_id"] == ["eq."+user["id"]]
    if table == "bug_reports":
        assert query["verified_at"] == ["not.is.null"]
    start = int(query.get("offset", ["0"])[0])
    progress_reads.append((table, start, query.get("order"), request.headers.get("prefer")))
    rows = {
        "xp_transactions": [dict(report_id=key, challenge_id=lab, xp=20, verified_at=f"2026-12-3{i}T01:00:00Z")
                            for i, (key, lab) in enumerate([("a","login"), ("b","registration")])],
        "bug_reports": [dict(id="a",title="Login finding"), dict(id="b",title="Registration finding")],
        "challenges": [dict(id=lab,title=lab.title(),difficulty="Easy",bug_count=5,max_xp=100)
                       for lab in ("login", "registration")],
        "achievements": [dict(id="first",title="First verified report"),dict(id="all_round",title="Try every lab")],
        "user_achievements": [dict(achievement_id="first",awarded_at="2026-12-30T01:00:00Z")],
        "user_streaks": [dict(starts_on="2026-12-30",days_active=2)]
    }[table]
    total = len(rows)
    part = rows[start:start+1]
    if break_progress and table == "xp_transactions" and start == 1:
        part = []
    return route.fulfill(json=part, status=206 if len(part)<total else 200, headers={
        "Access-Control-Allow-Origin":origin, "Access-Control-Expose-Headers":"Content-Range",
        "Content-Range":f"{start}-{start}/{total}" if part else f"*/{total}"})

def history_page(route, args):
    assert args["order"] == ["ticket.desc"]
    start = int(args["offset"][0])
    limit = int(args["limit"][0])
    exact = "count=exact" in route.request.headers.get("prefer","")
    outcome = args.get("outcome", [""])[0]
    history_reads.append((start,limit,exact,outcome))
    attempts = [dict(ticket=t, challenge_id="login", report_id=None, created_at="2026-12-30T01:00:00Z",
                     details=dict(title=f"Attempt {t}"), feedback="Fixture", has_image=False,
                     outcome="Accepted" if t%2 else "Rejected") for t in range(1023,1000,-1)]
    if outcome:
        attempts = [a for a in attempts if "eq."+a["outcome"] == outcome]
    rows = attempts[start:start+min(limit,4)]
    if history_case == "missing" and start == 14:
        rows = []
    bounds = f"{start}-{start+len(rows)-1}" if rows else "*"
    total = str(len(attempts)) if exact else "*"
    return route.fulfill(json=rows, status=206 if rows else 200, headers={
        "Access-Control-Allow-Origin":origin, "Access-Control-Expose-Headers":"Content-Range",
        "Content-Range":bounds+"/"+total})

def mock(route):
    global registered
    req = route.request
    if req.url.startswith(origin+"/"):
        return route.continue_()
    if not req.url.startswith(host+"/"):
        errors.append("Unexpected external request")
        return route.abort()
    path = urlparse(req.url).path
    calls.append((req.method,path))
    def send(body,status=200):
        headers = {"Access-Control-Allow-Origin":origin}
        if isinstance(body,list) and "count=exact" in req.headers.get("prefer",""):
            headers["Access-Control-Expose-Headers"] = "Content-Range"
            headers["Content-Range"] = f"0-{len(body)-1}/{len(body)}" if body else "*/0"
        route.fulfill(json=body,status=status,headers=headers)
    if path.endswith("/recover"):
        assert parse_qs(urlparse(req.url).query)["redirect_to"] == [origin+"/reset-password"]
        return send({})
    if path.endswith("/token"): return send(session("aal1"))
    if path.endswith("/user"): return send(user)
    if path.endswith("/logout"): return send({})
    if path.endswith("/factors"):
        return send(dict(id="primary",type="totp",totp={"qr_code":'<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128"></svg>'}))
    if path.endswith("/challenge"): return send({"id":"test"})
    if path.endswith("/verify"):
        if req.post_data_json["code"]!="123456": return send({"message":"Invalid code"},422)
        if not user["factors"]:
            user["factors"].append(dict(id="primary",status="verified",factor_type="totp"))
        return send(session("aal2"))
    if path.endswith("/qa_registered"): return send(registered)
    if path.endswith("/qa_register_birth_date"):
        assert req.post_data_json == {"p_birth_date":"2000-02-29"}
        registered = True
        return send({})
    if registered and path == "/rest/v1/rpc/qa_sync_badges":
        return send(True)
    if registered and req.method == "GET":
        table = path.rsplit("/",1)[1]
        if paged_progress and table in ("xp_transactions","bug_reports","challenges","achievements",
                                        "user_achievements","user_streaks"):
            return progress_page(route,table)
        if path == "/rest/v1/achievements":
            return send([dict(id="first",title="First verified report")])
        if path in ("/rest/v1/user_streaks","/rest/v1/user_achievements"):
            return send([])
        if path in ("/rest/v1/profiles", "/rest/v1/bug_reports"):
            query = parse_qs(urlparse(req.url).query)
            assert query["user_id"] == ["eq."+user["id"]]
            dashboard_reads.append((path,query["select"][0]))
        if path == "/rest/v1/profiles":
            name = "Tester" if calls.count(("GET",path)) == 1 else "Updated"
            return send([{"display_name":name,"avatar":""}])
        if paged_reports and path in ("/rest/v1/bug_reports","/rest/v1/xp_transactions","/rest/v1/challenges"):
            args = parse_qs(urlparse(req.url).query)
            table = path.rsplit("/",1)[1]
            if table != "challenges":
                assert args["user_id"] == ["eq."+user["id"]]
            start = int(args.get("offset", ["0"])[0])
            total = 1 if table == "challenges" else 1001
            stop = min(total, start + min(400, int(args.get("limit", ["400"])[0])))
            offsets[table].append(start)
            rows = []
            for i in range(start,stop):
                key = "example" if i == 1000 else f"entry-{i:04}"
                if table == "bug_reports":
                    rows.append(dict(id=key,title="Original login issue" if i == 1000 else f"Report {i}",
                                     challenge_id="login",severity="High",priority="High",steps="Open",
                                     actual="Error",rule="test",created_at="2026-12-30T01:00:00Z",
                                     verified_at="2026-12-30T02:00:00Z"))
                elif table == "xp_transactions":
                    rows.append(dict(report_id=key,xp=37 if i == 1000 else 20))
                else:
                    rows.append(dict(id="login",title="Login"))
            return route.fulfill(json=rows,status=206 if len(rows)<total else 200,headers={
                "Access-Control-Allow-Origin":origin,"Access-Control-Expose-Headers":"Content-Range",
                "Content-Range":f"{start}-{stop-1}/{total}"})
        if path == "/rest/v1/qa_attempts":
            args = parse_qs(urlparse(req.url).query)
            assert args["user_id"] == ["eq."+user["id"]]
            if history_case != "normal":
                return history_page(route,args)
            if args.get("outcome") == ["eq.Rejected"]:
                return send([])
            return send([dict(ticket=912,challenge_id="login",report_id="example",
                              created_at="2026-12-30T01:00:00Z",details=dict(title="Login issue"),
                              feedback="Confirmed",has_image=True,outcome="Accepted")])
        if path == "/rest/v1/bug_reports":
            if "verified_at" not in query:
                return send([dict(id="example",title="Original login issue",challenge_id="login",
                                  severity="High",priority="High",steps="Open",actual="Error",rule="test",
                                  created_at="2026-12-30T01:00:00Z",verified_at=None)])
            assert query["verified_at"] == ["not.is.null"]
            return send([dict(id="example",title="Verified login issue")])
        if path == "/rest/v1/xp_transactions":
            return send([dict(report_id="example",challenge_id="login",verified_at="2026-12-30T01:00:00Z",xp=20)])
        if path == "/rest/v1/challenges":
            return send([dict(id="login",title="Login",difficulty="Easy",bug_count=5,max_xp=100)])
    if registered and req.method == "POST" and path == "/rest/v1/rpc/qa_daily":
        assert req.post_data_json == dict(p_account=user["id"],p_day=None,p_choice=None)
        return send(dict(day="2026-12-30",topic="Testing",prompt="Which check confirms a fix?",
                         choices=["Retesting","Load testing"],done=False,last=None,tries=0,
                         explanation=None,streak=0,best=0,recent=0,active=False))
    errors.append(path)
    route.abort()

with sync_playwright() as pw:
    engine = os.environ.get("QA_BROWSER", "chromium")
    if engine not in ("chromium", "firefox", "webkit"):
        raise ValueError("Unknown QA_BROWSER")
    print("QA55 engine", engine)
    executable = os.environ.get("CHROMIUM") if engine == "chromium" else None
    browser = getattr(pw, engine).launch(executable_path=executable)
    p = browser.new_page(reduced_motion="reduce",viewport={"width":375,"height":800})
    p.route("**/*",mock)
    p.on("pageerror",lambda e: errors.append(str(e)))
    p.on("requestfailed", lambda r: print("Request failed", r.method, urlparse(r.url).path))
    p.set_default_timeout(6000)
    def click(label): p.get_by_text(label,exact=True).last.click()
    def fill(name,value): p.locator(f'input[name="{name}"]').fill(value)
    def heading(label): expect(p.locator("h1")).to_have_text(label)
    p.goto(origin+"/login")
    heading("Welcome back")
    p.get_by_role("link", name="Forgot password?", exact=True).click()
    expect(p).to_have_url(origin+"/forgot-password")
    heading("Forgot password?")
    # The login and recovery screens both have input[name=email].
    address = p.get_by_label("Registered email", exact=True)
    expect(address).to_be_visible()
    address.fill(user["email"])
    address.blur()
    expect(address).to_have_value(user["email"])
    assert address.evaluate("el => el.validity.valid"), "Invalid recovery email before submit"
    # Hold only this page's synthetic reset-link requests, without sending email.
    p.evaluate("""() => {
      const send = window.fetch.bind(window)
      const held = window.linkRequests = []
      window.fetch = (input, options) => {
        const url = new URL(input.url || input, location.href)
        if (url.origin !== 'https://qa-security.invalid' || url.pathname !== '/auth/v1/recover')
          return send(input, options)
        return new Promise(resolve => held.push({
          method:options.method, email:JSON.parse(options.body).email,
          release: status => resolve(new Response(status===200 ? '{}' : '{"message":"Fixture error"}',
            {status, headers:{'Content-Type':'application/json'}}))
        }))
      }
    }""")
    send_link = p.get_by_role("button", name="Send reset link", exact=True)
    address.evaluate("el => { el.form.requestSubmit(); el.form.requestSubmit() }")
    p.wait_for_function("linkRequests.length > 0")
    expect(address).to_be_disabled()
    expect(p.get_by_role("status")).to_contain_text("Check your inbox and spam folder",timeout=18000)
    expect(send_link).to_be_enabled()
    expect(address).to_have_value(user["email"])
    assert p.evaluate("linkRequests.map(r => [r.method,r.email])") == [["POST",user["email"]]]
    print("PASS",engine,"reset link deadline, duplicate prevention and no automatic resend")

    address.fill("second@example.invalid")
    expect(p.get_by_role("status")).to_be_empty()
    send_link.click()
    p.wait_for_function("linkRequests.length === 2")
    p.evaluate("""async () => {
      linkRequests[0].release(200)
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))
    }""")
    heading("Forgot password?")
    expect(address).to_be_disabled()
    expect(address).to_have_value("second@example.invalid")
    expect(p.get_by_role("button",name="Please wait…",exact=True)).to_be_disabled()
    p.evaluate("linkRequests[1].release(429)")
    expect(p.get_by_role("status")).to_contain_text("Wait a few minutes")
    expect(send_link).to_be_enabled()
    expect(address).to_have_value("second@example.invalid")
    assert p.evaluate("linkRequests.map(r => r.email)") == [user["email"],"second@example.invalid"]
    print("PASS",engine,"late reset email reply cannot clear a newer address or unlock an active request")
    # Keep the same generic confirmation for a non-transient rejection and a success.
    send_link.click()
    p.wait_for_function("linkRequests.length === 3")
    p.evaluate("linkRequests[2].release(422)")
    heading("Check your email")
    generic = p.locator("main").inner_text()
    assert "Fixture error" not in generic and "second@example.invalid" not in generic
    p.reload()
    heading("Forgot password?")
    address.fill(user["email"])
    send_link.click()
    heading("Check your email")
    assert p.locator("main").inner_text() == generic
    assert ("POST","/auth/v1/recover") in calls
    assert not errors,errors
    print("PASS",engine,"reset link confirmation keeps account status private")
    click("Return to login")
    heading("Welcome back")
    fill("email",user["email"])
    fill("password","test-input")
    click("Log in")
    heading("Protect your account")
    click("Set up Google Authenticator")
    expect(p.locator("img[alt^=Scan]")).to_be_visible()
    assert p.locator("img[alt^=Scan]").evaluate("img=>img.naturalWidth")>0
    fill("code","000000")
    click("Verify code")
    expect(p.get_by_text("Verification failed.",exact=False)).to_be_visible()
    assert not any("/rest/" in path for _,path in calls)
    fill("code","123456")
    click("Verify code")
    heading("Complete registration")
    dob = p.locator('input[name="birthday"]')
    expect(dob).to_have_attribute("type", "date")
    expect(dob).to_be_visible()
    assert dob.evaluate("el => el.required && el.validity.valueMissing")
    # Check capability independently so accidentally changing the app to text still fails.
    native = p.evaluate("""() => {
        const input = document.createElement('input')
        input.type = 'date'
        return input.type === 'date'
    }""")
    assert dob.evaluate("el => el.type") == ("date" if native else "text")
    today = p.evaluate("() => new Date(Date.now() + 19800000).toISOString().slice(0, 10)")
    expect(dob).to_have_attribute("max", today)
    registration = ("POST", "/rest/v1/rpc/qa_register_birth_date")
    finish = p.get_by_role("button", name="Finish registration", exact=True)
    dob.fill("2099-01-01")
    dob.blur()
    expect(dob).to_have_value("2099-01-01")
    if native:
        assert dob.evaluate("el => el.validity.rangeOverflow && !el.checkValidity()")
    finish.click()
    if native:
        expect(dob).to_have_js_property("willValidate", True)
        assert dob.evaluate("el => el.matches(':invalid')")
    else:
        expect(p.get_by_role("status").filter(has_text="Enter a valid date of birth.")).to_be_visible()
    heading("Complete registration")
    assert registration not in calls, "Future birthday reached the registration API"
    print("PASS future birthday blocked before API:", "native" if native else "text fallback")
    expect(p.locator("#birthday-hint")).to_contain_text("YYYY-MM-DD")
    invalid_date = p.get_by_role("status").filter(has_text="Enter a valid date of birth.")
    for index, value in enumerate(("1900-02-29", "2025-02-29", "2025-02-30", "2025-04-31", "2025-13-01", "0000-01-01")):
        if native:
            # Native pickers discard impossible dates. Supply one fallback value
            # to the submit handler without replacing the real date control.
            dob.fill(f"2000-01-{index+1:02d}")
            dob.evaluate("""(el, value) => el.form.addEventListener('formdata',
                event => event.formData.set('birthday', value), {once: true})""", value)
        else:
            dob.fill(value)
            expect(dob).to_have_value(value)
        dob.blur()
        expect(invalid_date).to_have_count(0)
        finish.click()
        expect(invalid_date).to_be_visible()
        assert registration not in calls, "Impossible date reached the registration API"
    print("PASS impossible calendar dates blocked before API")
    dob.fill("2000-02-29")
    expect(dob).to_have_value("2000-02-29")
    assert dob.evaluate("el => el.checkValidity()")
    finish.click()
    p.wait_for_url(origin+"/dashboard")
    # A URL change precedes session validation. Finish dashboard reads before recovery.
    heading("Welcome back, Tester")
    expect(p.locator("#daily-practice")).to_contain_text("Which check confirms a fix?")
    assert ("GET","/auth/v1/user") in calls[calls.index(registration)+1:]
    assert not errors, errors
    expected_reads = [("/rest/v1/bug_reports","id,title"), ("/rest/v1/profiles","display_name,avatar")]
    expect(p.get_by_text("Verified login issue",exact=True)).to_be_visible()
    assert sorted(dashboard_reads) == expected_reads, dashboard_reads
    dashboard_reads.clear()
    p.get_by_role("button",name="Refresh dashboard").click()
    heading("Welcome back, Updated")
    expect(p.get_by_text("Verified login issue",exact=True)).to_be_visible()
    expect(p.locator("#daily-practice")).to_contain_text("Which check confirms a fix?")
    assert sorted(dashboard_reads) == expected_reads, dashboard_reads
    print("PASS single profile read and trimmed report columns on load and refresh")
    # Hold the real SDK's fetch at the browser boundary. This keeps focus and
    # refresh races deterministic without sending any live answers.
    p.evaluate("""() => {
      const original = window.fetch.bind(window)
      // Simulate a past year boundary so the test session stays valid.
      // Keep real timers for network deadlines.
      const now = Date.now
      window.setPracticeTime = iso => { Date.now = iso ? () => Date.parse(iso) : now }
      setPracticeTime('2024-12-30T18:29:59.900Z')
      window.dailyCalls = []
      window.fetch = (url, init) => {
        if (!String(url).endsWith('/rest/v1/rpc/qa_daily')) return original(url, init)
        return new Promise((resolve, reject) => {
          const call = {args: JSON.parse(init.body), aborted: false, release: (changes={}) => {
            resolve(new Response(JSON.stringify({
              day:'2024-12-30', topic:'Testing', prompt:'Which check confirms a fix?',
              choices:['Retesting','Load testing'], done:call.args.p_choice===1,
              last:call.args.p_choice, tries:0, explanation:'Retest the fix.',
              streak:1, best:1, recent:1, active:true, ...changes
            }), {headers:{'Content-Type':'application/json'}}))
          }}
          window.dailyCalls.push(call)
          init.signal?.addEventListener('abort', () => {
            call.aborted = true
            reject(new DOMException('Cancelled','AbortError'))
          })
        })
      }
      window.focusBurst = () => {
        for (let i=0; i<5; i++) window.dispatchEvent(new Event('focus'))
      }
      window.focusBurst()
    }""")
    practice = p.locator("#daily-practice")
    expect(practice).to_have_attribute("aria-busy","true")
    p.wait_for_function("dailyCalls.length > 0")
    p.evaluate("dailyCalls.at(-1).release()")
    expect(practice).to_have_attribute("aria-busy","false")
    assert p.evaluate("dailyCalls.length") == 1, p.evaluate("dailyCalls.length")
    print("PASS five focus events shared one daily read")
    practice.locator("input").first.check()
    practice.get_by_role("button",name="Check answer").click()
    p.wait_for_function("dailyCalls.some(c=>c.args.p_choice===1)")
    p.evaluate("focusBurst()")
    p.get_by_role("button",name="Refresh dashboard").click()
    expect(practice).to_be_visible()
    p.evaluate("dailyCalls[1].release()")
    expect(practice).to_contain_text("Practice complete")
    assert p.evaluate("dailyCalls.map(c=>c.args.p_choice)") == [None, 1]
    print("PASS refresh preserves a pending answer without resubmission")
    p.evaluate("focusBurst()")
    p.wait_for_function("dailyCalls.length >= 3")
    expect(practice.get_by_role("alert")).to_contain_text("Daily practice is unavailable", timeout=18000)
    assert p.evaluate("dailyCalls[2].aborted")
    practice.get_by_role("button",name="Reload practice").click()
    p.wait_for_function("dailyCalls.length >= 4")
    p.evaluate("dailyCalls[3].release()")
    expect(practice).to_have_attribute("aria-busy","false")
    expect(practice.get_by_role("alert")).to_have_count(0)
    assert p.evaluate("dailyCalls.map(c=>c.args.p_choice)") == [None,1,None,None]
    print("PASS stalled read cancelled and manual reload recovered")
    # One answer straddles midnight IST. A focus burst must not replay it.
    practice.locator("input").first.check()
    practice.get_by_role("button",name="Check answer").click()
    p.wait_for_function("dailyCalls.length === 5")
    p.evaluate("""() => {
      setPracticeTime('2024-12-30T18:30:00.100Z')
      focusBurst()
      dailyCalls[4].release()
    }""")
    expect(practice).not_to_contain_text("Practice complete")
    p.wait_for_function("dailyCalls.length >= 6")
    assert p.evaluate("dailyCalls[4].args.p_day === '2024-12-30' && !dailyCalls[4].aborted")
    expect(practice.locator("time")).to_have_count(0)
    expect(practice.locator("input")).to_have_count(0)
    p.evaluate("""dailyCalls[5].release({day:'2024-12-31', prompt:'Which cases cover a boundary?',
      choices:['Only valid inputs','Below, at and above'], active:false, streak:2})""")
    expect(practice).to_contain_text("Which cases cover a boundary?")
    expect(practice.locator("time")).to_have_attribute("datetime","2024-12-31")
    expect(practice.locator("input:checked")).to_have_count(0)
    expect(practice.get_by_role("button",name="Check answer")).to_be_disabled()
    stats = p.locator(".qd-stats strong")
    expect(stats.last).to_have_text("2")
    expect(stats.first).to_have_text("20")
    assert p.evaluate("dailyCalls.slice(4).map(c=>[c.args.p_day,c.args.p_choice])") == [
        ["2024-12-30",1],[None,None]]
    print("PASS",engine,"midnight IST answer refreshes the new question once without replay or extra XP")

    # Restoring a hidden tab need not cause a focus event. Supersede an old read.
    p.evaluate("focusBurst()")
    p.wait_for_function("dailyCalls.length === 7")
    p.evaluate("""() => {
      setPracticeTime('2024-12-31T18:30:01Z')
      document.dispatchEvent(new Event('visibilitychange'))
    }""")
    p.wait_for_function("dailyCalls.length >= 8")
    assert p.evaluate("dailyCalls[6].aborted")
    expect(practice.locator("time")).to_have_count(0)
    p.evaluate("""dailyCalls[7].release({day:'2025-01-01',prompt:'What is a smoke test?',active:false})""")
    expect(practice).to_contain_text("What is a smoke test?")
    expect(practice.locator("time")).to_have_attribute("datetime","2025-01-01")
    assert p.evaluate("dailyCalls.slice(6).map(c=>[c.args.p_day,c.args.p_choice])") == [[None,None]]*2
    print("PASS",engine,"visible dashboard replaces an outdated daily read at the IST year boundary")

    # If the click beats the scheduled refresh, discard its stale selection.
    practice.locator("input").last.check()
    p.evaluate("setPracticeTime('2025-01-01T18:30:00.100Z')")
    practice.get_by_role("button",name="Check answer").click()
    p.wait_for_function("dailyCalls.length >= 9")
    assert p.evaluate("dailyCalls.slice(8).map(c=>[c.args.p_day,c.args.p_choice])") == [[None,None]]
    p.evaluate("""dailyCalls[8].release({day:'2025-01-02',prompt:'What is regression testing?',active:false})""")
    expect(practice).to_contain_text("What is regression testing?")
    expect(practice.locator("input:checked")).to_have_count(0)
    expect(stats.first).to_have_text("20")
    p.evaluate("setPracticeTime(null)")
    print("PASS",engine,"stale answer click triggers a read without submitting the old choice")
    print("PASS registered dashboard and session recheck")
    start = len(calls)
    p.goto(origin+"/reports?attempts=1")
    history = p.get_by_role("region",name="Submission history")
    expect(history.locator("summary")).to_contain_text("QA-912")
    reads = [path.split("/")[-1] for method,path in calls[start:]
             if method == "GET" and path.startswith("/rest/v1/")]
    print("Direct history reads", reads)
    assert reads == ["qa_attempts"], reads
    expect(p.get_by_role("button", name="Export CSV")).to_have_count(0)
    history.get_by_label("Submission outcome").select_option("Rejected")
    expect(history).to_contain_text("No submissions for this filter.")
    # Check the ten-row UI against a server returning at most four attempts per request.
    history_case = "capped"
    outcome = history.get_by_label("Submission outcome")
    tickets = history.locator("summary b")
    newer = history.get_by_role("button",name="Previous",exact=True)
    older = history.get_by_role("button",name="Next",exact=True)
    def check_history(first, numbers, result=""):
        expected = [f"QA-{t}" for t in numbers]
        expect(tickets).to_have_text(expected)
        reads = [(first+i,10-i,i==0,result) for i in range(0,len(expected),4)]
        assert history_reads == reads, history_reads
        history_reads.clear()
    outcome.select_option("All")
    check_history(0,range(1023,1013,-1))
    expect(newer).to_be_disabled()
    history_case = "missing"
    older.click()
    retry_history = history.get_by_role("button",name="History unavailable · Retry")
    expect(retry_history).to_be_visible()
    expect(tickets).to_have_count(0)
    assert history_reads == [(10,10,True,""),(14,6,False,"")], history_reads
    history_reads.clear()
    history_case = "capped"
    retry_history.click()
    check_history(10,range(1013,1003,-1))
    older.click()
    check_history(20,[1003,1002,1001])
    expect(older).to_be_disabled()
    newer.click()
    check_history(10,range(1013,1003,-1))
    outcome.select_option("Rejected")
    check_history(0,range(1022,1002,-2),"eq.Rejected")
    expect(newer).to_be_disabled()
    older.click()
    check_history(10,[1002],"eq.Rejected")
    expect(older).to_be_disabled()
    history_case = "normal"
    print("PASS 23 attempts under a four-row cap, navigation, filter reset and retry")
    history.get_by_label("Submission outcome").select_option("All")
    history.locator("summary").click()
    # Mock only image operations. Leave all other SDK requests on the normal fixture.
    p.evaluate("""() => {
      const send = window.fetch.bind(window)
      const state = window.images = {reads:[], writes:[], aborted:[]}
      const reply = data => new Response(JSON.stringify(data),{headers:{'Content-Type':'application/json'}})
      window.fetch = (input, options) => {
        const url = new URL(input.url || input,location.href)
        const signal = options?.signal || input.signal
        if (url.pathname === '/rest/v1/qa_images') {
          const n = state.reads.push(url.searchParams.get('ticket'))
          if (n === 1 || n === 4) {
            signal?.addEventListener('abort',()=>state.aborted.push(n))
            return new Promise(resolve=>{state.release=()=>resolve(reply({jpeg:'broken'}))})
          }
          const jpeg = document.createElement('canvas').toDataURL('image/jpeg').split(',')[1]
          return Promise.resolve(reply({jpeg:n===2?'broken':jpeg}))
        }
        if (url.pathname === '/rest/v1/rpc/qa_remove_image') {
          state.writes.push(JSON.parse(options.body))
          if (state.writes.length === 1) return new Promise(()=>{})
          return Promise.resolve(reply(true))
        }
        return send(input,options)
      }
    }""")
    def evidence(label):
        return history.get_by_role("button",name=label,exact=True)
    evidence("View screenshot").click()
    expect(evidence("Delete screenshot")).to_be_disabled()
    expect(evidence("Retry screenshot")).to_be_enabled(timeout=18000)
    assert p.evaluate("images.aborted") == [1]
    evidence("Retry screenshot").click()
    p.wait_for_function("images.reads.length === 2")
    expect(evidence("Retry screenshot")).to_be_enabled()
    evidence("Retry screenshot").click()
    p.wait_for_function("document.querySelector('.log48 img')?.naturalWidth > 0")
    p.evaluate("async () => { images.release(); await new Promise(r=>setTimeout(r,0)) }")
    expect(history.get_by_role("img")).to_be_visible()
    p.once("dialog",lambda dialog:dialog.dismiss())
    evidence("Delete screenshot").click()
    assert p.evaluate("images.writes") == []
    p.once("dialog",lambda dialog:dialog.accept())
    evidence("Delete screenshot").click()
    expect(history.get_by_role("alert")).to_contain_text("confirm",timeout=18000)
    assert p.evaluate("images.writes") == [{"p_ticket":912}]
    evidence("Refresh history").click()
    history.locator("summary").click()
    evidence("View screenshot").click()
    p.wait_for_function("images.reads.length === 4")
    history.get_by_label("Submission outcome").select_option("Rejected")
    p.wait_for_function("images.aborted.includes(4)")
    history.get_by_label("Submission outcome").select_option("All")
    history.locator("summary").click()
    assert p.evaluate("images.writes") == [{"p_ticket":912}]
    p.once("dialog",lambda dialog:dialog.accept())
    evidence("Delete screenshot").click()
    expect(history.get_by_text("Screenshot removed.")).to_be_visible()
    assert p.evaluate("images.writes") == [{"p_ticket":912}]*2
    assert p.evaluate("images.reads") == ["eq.912"]*4
    print("PASS screenshot timeout, invalid image, retry, cancellation and confirmed removal")
    paged_reports = True
    history.get_by_role("link", name="View original report").click()
    expect(p.get_by_role("dialog")).to_contain_text("Original login issue")
    p.get_by_role("button",name="Close report").click()
    export = p.get_by_role("button",name="Export CSV (1001)",exact=True)
    expect(export).to_be_enabled()
    assert offsets == {"bug_reports":[0,400,800],"xp_transactions":[0,400,800],"challenges":[0]}, offsets
    with p.expect_download() as download:
        export.click()
    with download.value.path().open(encoding="utf-8-sig",newline="") as stream:
        exported = list(csv.reader(stream))
    assert len(exported) == 1002 and len({row[1] for row in exported[1:]}) == 1001
    assert exported[-1][1] == "example" and exported[-1][-1] == "37"
    p.get_by_role("searchbox").fill("Original login issue")
    expect(p.get_by_role("table",name="Submitted reports")).to_contain_text("37")
    paged_reports = False
    print("PASS 1001 reports under a 400-row cap, deep link, XP, search and CSV")
    expect(p.get_by_role("button",name="Export CSV (1)")).to_be_enabled()
    print("PASS history isolation, filters, original report link and export control")
    paged_progress = True
    p.goto(origin+"/dashboard")
    total_xp = p.locator(".qd-stats section").filter(has_text="Total XP").locator("strong")
    expect(total_xp).to_have_text("40")
    expect(p.get_by_text("Registration finding",exact=True)).to_be_visible()
    expect(p.locator(".qd-stats")).to_contain_text("of 2 challenges")
    p.goto(origin+"/challenges")
    expect(p.locator(".qc-heading")).to_contain_text("40 /")
    expect(p.locator("article[data-lab=registration]")).to_contain_text("20/100 XP")
    p.goto(origin+"/milestones")
    expect(p.get_by_test_id("milestone-xp")).to_have_text("40 XP earned")
    expect(p.get_by_role("progressbar",name="Try every lab")).to_have_attribute("value","2")
    for table, visits in {"xp_transactions":3,"challenges":2,"bug_reports":1,"achievements":1}.items():
        reads = [r for r in progress_reads if r[0] == table]
        assert [r[1] for r in reads] == [0,1]*visits, reads
        for _, start, order, prefer in reads:
            assert order and ("count=exact" in (prefer or "")) == (start == 0), reads
    break_progress = True
    p.goto(origin+"/dashboard")
    expect(p.get_by_role("alert")).to_contain_text("Couldn’t load practice data")
    expect(total_xp).to_have_count(0)
    break_progress = False
    p.get_by_role("button",name="Try again",exact=True).click()
    expect(total_xp).to_have_text("40")
    paged_progress = False
    print("PASS 40 XP across dashboard, challenges and milestones under a one-row cap, partial failure and retry")
    # Hold the first progress read, even after abort. Retry must still work.
    p.add_init_script("""(() => {
      if (location.pathname !== '/challenges') return
      const send = window.fetch.bind(window)
      window.fetch = (input, options) => {
        if (String(input.url || input).includes('/rest/v1/xp_transactions?') && !window.heldProgress) {
          window.heldProgress = true
          const signal = options?.signal || input.signal
          signal?.addEventListener('abort', () => { window.progressAborted = true })
          return new Promise(() => {})
        }
        return send(input, options)
      }
    })()""")
    p.goto(origin+"/challenges")
    p.wait_for_function("window.heldProgress === true", timeout=10000)
    expect(p.get_by_role("alert")).to_contain_text("Your progress",timeout=18000)
    assert p.evaluate("window.progressAborted === true")
    p.get_by_role("button",name="Retry",exact=True).click()
    login_card = p.locator("article[data-lab=login]")
    expect(login_card).to_contain_text("20/100 XP")
    before = calls.count(("GET","/rest/v1/xp_transactions"))
    p.get_by_role("searchbox",name="Search challenges").fill("login")
    expect(p.locator("article[data-lab]")).to_have_count(1)
    expect(login_card).to_have_attribute("data-status","In progress")
    assert calls.count(("GET","/rest/v1/xp_transactions")) == before
    print("PASS challenge timeout, retry and filtered progress")
    p.goto(origin+"/milestones")
    expect(p.get_by_test_id("milestone-xp")).to_have_text("20 XP earned")
    expect(p.get_by_role("progressbar",name="First verified report")).to_have_attribute("value","1")
    print("PASS milestone XP and badge progress")
    assert calls.count(registration) == 1
    print("PASS email request, enrollment, invalid code, required birthday")
    user["factors"].append(dict(id="backup",status="verified",factor_type="totp",friendly_name="Backup"))
    # Simulate a server returning the backup first. Selection must use factor IDs.
    user["factors"][0]["friendly_name"] = "Primary device"
    user["factors"][1]["friendly_name"] = "Backup device"
    user["factors"].reverse()
    p.goto(origin+"/reset-password#error=access_denied")
    heading("Reset link unavailable")
    assert not p.locator("input[type=password]").count()
    p.goto("about:blank")
    p.goto(origin+"/reset-password#type=recovery&expires_in=3600&token_type=bearer&refresh_token=fixture&access_token="+session("aal1")["access_token"])
    heading("Verify your sign-in")
    expect(p.locator("select option")).to_have_text(["Primary device", "Backup device"])
    expect(p.locator("select")).to_have_value("primary")
    p.locator("select").select_option("backup")
    expect(p.locator("select")).to_have_value("backup")
    fill("code","123456")
    click("Verify code")
    heading("Choose a new password")
    assert ("POST","/auth/v1/factors/backup/verify") in calls
    fill("password","new-test-input")
    fill("confirm","different")
    click("Reset password")
    expect(p.get_by_text("The passwords do not match.")).to_be_visible()
    assert ("PUT","/auth/v1/user") not in calls
    fill("confirm","new-test-input")
    click("Reset password")
    p.wait_for_function("document.querySelector('h1')?.textContent==='Password updated'")
    expect(p.get_by_text("Sign in again with your new password",exact=False)).to_be_visible()
    assert ("PUT","/auth/v1/user") in calls
    assert not errors, errors
    print("PASS expired link, recovery isolation, backup MFA and password confirmation")

    # A fresh page with a verified synthetic session but no completed registration.
    p.close()
    registered = False
    p = browser.new_page(service_workers="block", reduced_motion="reduce", viewport={"width":320,"height":720})
    p.route("**/*", mock)
    p.on("pageerror",lambda e:errors.append(str(e)))
    p.set_default_timeout(10000)
    auth = dict(session("aal2"), expires_at=int(time.time())+3600)
    p.add_init_script("localStorage.setItem('sb-qa-security-auth-token',JSON.stringify("+json.dumps(auth)+"))")
    p.goto(origin+"/profile")
    expect(p.locator("h1")).to_have_text("Complete registration", timeout=10000)
    dob = p.locator('input[name="birthday"]')
    dob.fill("2000-02-29")
    p.evaluate("""() => {
      const send = window.fetch.bind(window)
      const state = window.registrationTest = {writes:0, checks:0}
      window.fetch = (input, options) => {
        const url = new URL(input.url || input, location.href)
        if (url.href === 'https://qa-security.invalid/rest/v1/rpc/qa_register_birth_date') {
          if (++state.writes === 1) return new Promise(resolve => {
            const signal = options?.signal || input.signal
            state.aborted = () => Boolean(signal?.aborted)
            state.release = () => resolve(new Response(null, {status:204}))
          })
          return Promise.resolve(new Response('{"message":"Unavailable"}', {status:503}))
        }
        if (url.href === 'https://qa-security.invalid/rest/v1/rpc/qa_registered') {
          if (++state.checks === 1) return Promise.resolve(new Response('"unknown"'))
        }
        return send(input, options)
      }
    }""")
    dob.evaluate("el => {el.form.requestSubmit(); el.form.requestSubmit()}")
    p.wait_for_function("!!registrationTest.release")
    check = p.get_by_role("button",name="Check registration",exact=True)
    expect(check).to_be_enabled(timeout=18000)
    expect(dob).to_be_disabled()
    expect(dob).to_have_value("2000-02-29")
    assert p.evaluate("registrationTest.aborted()")
    assert p.evaluate("[registrationTest.writes, registrationTest.checks]") == [1,0]
    check.click()
    expect(p.get_by_role("status")).to_contain_text("Try checking again")
    expect(check).to_be_enabled()
    assert p.evaluate("[registrationTest.writes, registrationTest.checks]") == [1,1]
    check.click()
    expect(p.get_by_role("status")).to_contain_text("still incomplete")
    expect(dob).to_be_enabled()
    expect(dob).to_have_value("2000-02-29")
    assert p.evaluate("[registrationTest.writes, registrationTest.checks]") == [1,2]
    print("PASS",engine,"registration deadline, single save, malformed status and read-only retry")

    dob.fill("2001-01-01")
    p.evaluate("""async () => {
      registrationTest.release()
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))
    }""")
    expect(p).to_have_url(origin+"/profile")
    expect(dob).to_have_value("2001-01-01")
    assert p.evaluate("document.documentElement.scrollWidth <= innerWidth")
    p.get_by_role("button",name="Finish registration",exact=True).click()
    expect(check).to_be_enabled()
    assert p.evaluate("[registrationTest.writes, registrationTest.checks]") == [2,2]
    # The second save was accepted, but its reply was lost. Check status and
    # require a fresh session read on the dashboard without a third write.
    registered = True
    before = len(calls)
    check.click()
    p.wait_for_url(origin+"/dashboard")
    expect(p.locator("h1")).to_contain_text("Welcome back",timeout=10000)
    assert calls[before:].count(("POST","/rest/v1/rpc/qa_registered")) == 2, calls[before:]
    assert ("GET","/auth/v1/user") in calls[before:]
    assert ("POST","/rest/v1/rpc/qa_register_birth_date") not in calls[before:]
    assert not errors, errors
    print("PASS",engine,"late registration success ignored, explicit resubmit and confirmed dashboard recheck")
    browser.close()
