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
pending = dict(id="q", friendly_name="Pending setup", factor_type="totp", status="unverified")

def exercise(browser, backup):
    baseline = [primary] if backup else []
    user = dict(id="00000000-0000-4000-8000-000000000001", email="fixture@example.invalid",
                app_metadata={"provider":"email","providers":["email"]}, user_metadata={}, factors=baseline)
    def encode(value):
        return base64.urlsafe_b64encode(json.dumps(value).encode()).decode().rstrip("=")
    exp = int(time.time())+3600
    claims = dict(aal="aal2" if backup else "aal1", sub=user["id"], exp=exp)
    token = encode({"alg":"HS256"})+"."+encode(claims)+".dGVzdA"
    session = dict(access_token=token, refresh_token="fixture", token_type="bearer",
                   user=user, expires_at=exp, expires_in=3600)
    writes, errors, reads = [], [], []
    unavailable = False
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
                    reads.append(path)
                    if unavailable:
                        return reply({"message":"Unavailable"}, 500)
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
                    user["factors"] = baseline+[pending]
                    return reply(dict(id="q",type="totp",totp={"qr_code":'<svg xmlns="http://www.w3.org/2000/svg"/>'}))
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
    one=open_form()
    two=open_form()
    # Model an in-flight setup in the first tab while the second tab tries to start.
    if one.evaluate("!!navigator.locks"):
        one.evaluate("""id => new Promise(resolve => {
          navigator.locks.request("qarena-enrollment-"+id, () =>
            new Promise(release => { window.releaseSetup = release; resolve(true) }))
        })""", user["id"])
        start(two)
        expect(two.get_by_text("Setup is already in progress",exact=False)).to_be_visible()
        assert not writes, writes
        one.evaluate("""async id => {
          window.releaseSetup()
          await navigator.locks.request("qarena-enrollment-"+id, () => {})
        }""", user["id"])
        print("PASS",engine,"backup" if backup else "primary","busy setup lock")
    start(one)
    expect(one.locator("img[alt^=Scan]")).to_be_visible()
    expected=[("POST","/auth/v1/factors")]
    assert writes == expected, writes
    start(two)
    check = two.get_by_role("button", name="Check setup status", exact=True)
    expect(check).to_be_enabled()
    assert writes == expected, ("Pending setup was modified",writes)
    expect(two.get_by_text("Finish it in the original tab",exact=False)).to_be_visible()
    expect(two.locator("img[alt^=Scan]")).to_have_count(0)
    expect(one.locator("img[alt^=Scan]")).to_be_visible()
    one.close()
    two.reload()
    if backup:
        two.get_by_role("button",name="Account & security",exact=True).click()
    start(two)
    expect(two.get_by_text("Setup is already in progress",exact=False)).to_be_visible()
    assert writes == expected and not errors, (writes,errors)
    def recheck(message):
        previous = len(reads)
        check.click()
        expect(two.get_by_text(message,exact=False)).to_be_visible()
        assert len(reads) > previous and writes == expected and not errors, (reads,writes,errors)
        expect(two.locator("img[alt^=Scan]")).to_have_count(0)
    two.set_viewport_size({"width":375,"height":740})
    recheck("Setup is still pending")
    unavailable = True
    recheck("Couldn’t check setup status")
    unavailable = False
    original_id = user["id"]
    user["id"] = "00000000-0000-4000-8000-000000000002"
    recheck("Your account or device list changed")
    user["id"] = original_id
    recheck("Setup is still pending")
    user["factors"] = baseline+[dict(pending,status="verified")]
    recheck("Refresh before continuing")
    user["factors"] = baseline+[pending]
    recheck("Setup is still pending")
    # Simulate server-side resolution. No API deletes or cleanup in the UI.
    user["factors"] = baseline
    recheck("No pending setup found")
    expect(check).to_have_count(0)
    start(two)
    expect(two.locator("img[alt^=Scan]")).to_be_visible()
    assert writes == expected*2 and not errors, (writes,errors)
    context.close()
    print("PASS",engine,"backup" if backup else "primary","two tabs, interrupted setup, retry, no deletion")

with sync_playwright() as pw:
    browser=getattr(pw,engine).launch(executable_path=os.getenv("CHROMIUM") if engine=="chromium" else None)
    for backup in (False,True):
        exercise(browser,backup)
    browser.close()
