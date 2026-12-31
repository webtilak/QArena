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
paged_reports = False
offsets = {key: [] for key in ("bug_reports","challenges","xp_transactions")}

def session(level):
    def enc(data):
        return base64.urlsafe_b64encode(json.dumps(data).encode()).decode().rstrip("=")
    # Nonfunctional test payloads for the client's local assurance-level decoder.
    token = enc({"alg":"HS256"})+"."+enc({"aal":level,"exp":int(time.time())+3600,"sub":user["id"]})+".dGVzdA"
    return dict(access_token=token, refresh_token="fixture", user=user, expires_in=3600, token_type="bearer")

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
        route.fulfill(json=body,status=status,headers={"Access-Control-Allow-Origin":origin})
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
    p.get_by_role("button", name="Send reset link", exact=True).click()
    heading("Check your email")
    assert ("POST","/auth/v1/recover") in calls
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
      window.dailyCalls = []
      window.fetch = (url, init) => {
        if (!String(url).endsWith('/rest/v1/rpc/qa_daily')) return original(url, init)
        return new Promise((resolve, reject) => {
          const call = {args: JSON.parse(init.body), aborted: false, release: () => {
            resolve(new Response(JSON.stringify({
              day:'2026-12-30', topic:'Testing', prompt:'Which check confirms a fix?',
              choices:['Retesting','Load testing'], done:call.args.p_choice===1,
              last:call.args.p_choice, tries:0, explanation:'Retest the fix.',
              streak:1, best:1, recent:1, active:true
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
    browser.close()
