"""Run against the isolated QArena preview. All Auth requests use synthetic data."""
import base64
import json
import os
import time
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect

origin = "http://127.0.0.1:5185"
host = "https://qa-security.invalid"
engine = os.getenv("QA_BROWSER", "chromium")
assert engine in ("chromium", "firefox", "webkit")
primary = dict(id="p", friendly_name="Primary device", factor_type="totp", status="verified")
pending = dict(id="q", friendly_name="Primary device", factor_type="totp", status="unverified")

def exercise(browser, backup):
    baseline = [primary,pending] if backup else [pending]
    user = dict(is_anonymous=False,id="00000000-0000-4000-8000-000000000001", email="fixture@example.invalid",
                app_metadata={"provider":"email","providers":["email"]}, user_metadata={}, factors=baseline)
    def encode(value):
        return base64.urlsafe_b64encode(json.dumps(value).encode()).decode().rstrip("=")
    exp = int(time.time())+3600
    claims = dict(aal="aal2" if backup else "aal1", sub=user["id"], session_id="session-a", is_anonymous=False, aud="authenticated", role="authenticated", exp=exp)
    token = encode({"alg":"HS256"})+"."+encode(claims)+".dGVzdA"
    session = dict(access_token=token, refresh_token="fixture", token_type="bearer",
                   user=user, expires_at=exp, expires_in=3600)
    writes, errors = [], []
    mode = "conflict"
    context = browser.new_context(service_workers="block", reduced_motion="reduce")
    context.add_init_script("localStorage.setItem('sb-qa-security-auth-token',JSON.stringify("+json.dumps(session)+"))")
    def intercept(route):
        req = route.request
        if req.url.startswith(origin+"/"):
            return route.continue_()
        path = urlsplit(req.url).path
        def reply(data, status=200):
            route.fulfill(json=data, status=status, headers={"Access-Control-Allow-Origin":origin})
        if req.url.startswith(host+"/"):
            if req.method == "GET":
                if path == "/auth/v1/user":
                    return reply(user)
                if path == "/rest/v1/profiles":
                    return reply(dict(display_name="Fixture",bio="",github="",linkedin="",avatar=""))
                if path == "/rest/v1/user_progress":
                    return route.fulfill(json=[], headers={"Access-Control-Allow-Origin":origin,
                        "Access-Control-Expose-Headers":"Content-Range", "Content-Range":"*/0"})
            if req.method == "POST" and path == "/rest/v1/rpc/qa_registered":
                return reply(True)
            if path.startswith("/auth/v1/factors"):
                writes.append((req.method,path))
                if req.method=="POST" and path=="/auth/v1/factors":
                    assert req.headers["authorization"] == "Bearer "+token
                    assert req.post_data_json == dict(factor_type="totp",friendly_name="Primary device",issuer="QArena")
                    if mode == "conflict":
                        return reply({"code":"mfa_factor_name_conflict"},422)
                    if mode == "drop":
                        return route.abort()
                    user["factors"] = [dict(pending,id="other" if mode=="mismatch" else "new")]
                    return reply(dict(id="new",type="totp",totp={"qr_code":'<svg xmlns="http://www.w3.org/2000/svg"/>'}))
                return reply({"message":"Unexpected factor request"},409)
        errors.append((req.method,path))
        route.abort()
    context.route("**/*",intercept)
    def open_form():
        tab=context.new_page()
        tab.set_default_timeout(7000)
        tab.on("pageerror",lambda e:errors.append(str(e)))
        tab.goto(origin+("/profile" if backup else "/login"))
        if backup:
            tab.get_by_role("button",name="Account & security",exact=True).click()
        return tab
    def start(tab):
        tab.get_by_role("button",name="Add backup device" if backup else "Set up Google Authenticator",exact=True).click()
    tab=open_form()
    tab.set_viewport_size({"width":320,"height":720})
    def button(text):
        return tab.get_by_role("button",name=text,exact=True)
    def status(text):
        expect(tab.get_by_text(text,exact=False).first).to_be_visible()
    start(tab)
    status("Setup is already in progress")
    options=button("Review restart options")
    if backup:
        expect(options).to_have_count(0)
        assert not writes and not errors
        context.close()
        print("PASS",engine,"backup excluded")
        return
    confirm=button("Restart setup")
    check=button("Check setup status")
    def review():
        options.click()
        expect(confirm).to_be_disabled()
        tab.get_by_role("checkbox").check()
        expect(confirm).to_be_enabled()
    review()
    button("Keep existing setup").click()
    status("Existing setup kept")
    review()
    check.click()
    status("Setup is still pending")
    expect(confirm).to_have_count(0)
    review()
    user["factors"]=[dict(pending,id="changed")]
    confirm.click()
    status("Couldn’t confirm setup")
    assert not writes
    user["factors"]=[pending]
    check.click()
    review()
    tab.evaluate("""id => new Promise(resolve => {
        navigator.locks.request("qarena-enrollment-"+id, () =>
            new Promise(release => { window.releaseSetup = release; resolve(true) }))
    })""",user["id"])
    confirm.click()
    status("Another tab is setting up")
    tab.evaluate("() => window.releaseSetup()")
    check.click()
    review()
    switched = encode({"alg":"HS256"})+"."+encode(dict(claims,session_id="session-b"))+".dGVzdA"
    def use_token(value):
        tab.evaluate("""token => {
          const k="sb-qa-security-auth-token"
          const s=JSON.parse(localStorage.getItem(k))
          s.access_token=token
          localStorage.setItem(k, JSON.stringify(s))
        }""",value)
    use_token(switched)
    confirm.click()
    status("Couldn’t confirm setup")
    use_token(token)
    assert not writes and not errors
    print("PASS",engine,"busy lock and changed session")
    expected=[("POST","/auth/v1/factors")]
    for n,mode in enumerate(["conflict","drop","mismatch","success"],1):
        check.click()
        review()
        if mode=="success":
            tab.set_viewport_size({"width":1280,"height":800})
        confirm.evaluate("(b)=>{b.click();b.click()}")
        if mode=="success":
            expect(tab.get_by_alt_text("Scan with Google Authenticator")).to_be_visible()
            expect(button("Verify code")).to_be_visible()
        else:
            status("previous setup is still pending" if mode=="conflict" else "Couldn’t confirm setup")
            expect(tab.locator('img[alt="Scan with Google Authenticator"]')).to_have_count(0)
            expect(options).to_have_count(0)
        assert writes==expected*n and not errors,(writes,errors)
    context.close()
    print("PASS",engine,"explicit restart, cancellation, stale ID, conflict, lost reply, mismatch, duplicate click")

with sync_playwright() as pw:
    browser=getattr(pw,engine).launch(executable_path=os.getenv("CHROMIUM") if engine=="chromium" else None)
    for backup in (False,True):
        exercise(browser,backup)
    browser.close()
