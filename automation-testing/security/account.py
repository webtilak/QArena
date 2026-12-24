"""Chromium exercise with the real Supabase client and intercepted, synthetic API responses."""
import base64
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

def session(level):
    def enc(data):
        return base64.urlsafe_b64encode(json.dumps(data).encode()).decode().rstrip("=")
    # Nonfunctional test payloads for the client's local assurance-level decoder.
    token = enc({"alg":"HS256"})+"."+enc({"aal":level,"exp":int(time.time())+3600,"sub":user["id"]})+".dGVzdA"
    return dict(access_token=token, refresh_token="fixture", user=user, expires_in=3600, token_type="bearer")

def mock(route):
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
    if path.endswith("/qa_registered"): return send(False)
    if path.endswith("/qa_register_birth_date"):
        assert req.post_data_json == {"p_birth_date":"2000-02-29"}
        return send({})
    errors.append(path)
    route.abort()

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM"))
    p = browser.new_page(reduced_motion="reduce",viewport={"width":375,"height":800})
    p.route("**/*",mock)
    p.on("pageerror",lambda e: errors.append(str(e)))
    p.set_default_timeout(6000)
    def click(label): p.get_by_text(label,exact=True).last.click()
    def fill(name,value): p.locator(f'input[name="{name}"]').fill(value)
    def heading(label): expect(p.locator("h1")).to_have_text(label)
    p.goto(origin+"/login")
    click("Forgot password?")
    fill("email",user["email"])
    click("Send reset link")
    heading("Check your email")
    assert ("POST","/auth/v1/recover") in calls
    click("Return to login")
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
    fill("birthday","2099-01-01")
    assert not p.locator("input[name=birthday]").evaluate("x=>x.checkValidity()")
    fill("birthday","2000-02-29")
    click("Finish registration")
    p.wait_for_url(origin+"/dashboard")
    assert ("POST","/rest/v1/rpc/qa_register_birth_date") in calls
    print("PASS email request, enrollment, invalid code, required birthday")
    user["factors"].append(dict(id="backup",status="verified",factor_type="totp",friendly_name="Backup"))
    p.goto(origin+"/reset-password#error=access_denied")
    heading("Reset link unavailable")
    assert not p.locator("input[type=password]").count()
    p.goto("about:blank")
    p.goto(origin+"/reset-password#type=recovery&expires_in=3600&token_type=bearer&refresh_token=fixture&access_token="+session("aal1")["access_token"])
    heading("Verify your sign-in")
    p.locator("select").select_option("backup")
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
