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
def session():
    def encode(obj):
        return base64.urlsafe_b64encode(json.dumps(obj).encode()).decode().rstrip("=")
    expires = int(time.time())+3600
    token = encode({"alg":"HS256"})+"."+encode({"aal":"aal2","sub":user["id"],"exp":expires})+".dGVzdA"
    return dict(access_token=token, refresh_token="fixture", user=user, expires_at=expires,
                expires_in=3600, token_type="bearer")

# The server caps responses at two rows even when the client requests more.
rules = ["sum", "product", "fraction", "zero", "difference"]
reads, writes, errors = [], [], []
case = "full"

def intercept(route):
    req = route.request
    if req.url.startswith((origin+"/","blob:"+origin+"/")):
        return route.continue_()
    path = urlsplit(req.url).path
    def reply(data):
        route.fulfill(json=data, headers={"Access-Control-Allow-Origin":origin})
    if req.url.startswith(host+"/"):
        if req.method == "GET" and path == "/auth/v1/user":
            return reply(user)
        if req.method == "POST" and path == "/rest/v1/rpc/qa_registered":
            return reply(True)
        if req.method == "POST" and path == "/rest/v1/rpc/qa_file_report":
            body = req.post_data_json
            assert body["p_account"] == user["id"] and body["p_lab"] == "calculator"
            assert body["p_details"]["expected"] == "difference"
            assert body["p_image"] == (None if writes else expected_image)
            writes.append(body["p_details"]["title"])
            if len(writes) == 2:
                return reply(dict(ticket=1102,outcome="Duplicate",feedback="Already reported. No extra XP."))
            return reply(dict(ticket=1101,outcome="Accepted",feedback="Defect verified."))
        if req.method == "GET" and path == "/rest/v1/bug_reports":
            query = parse_qs(urlsplit(req.url).query)
            assert query["user_id"] == ["eq."+user["id"]]
            assert query["challenge_id"] == ["eq.calculator"]
            assert query["verified_at"] == ["not.is.null"]
            start = int(query.get("offset",["0"])[0])
            exact = "count=exact" in req.headers.get("prefer","")
            reads.append((start,exact,query.get("order")))
            total = 5 if case == "full" or writes else 4
            end = min(total, start+2)
            rows = [dict(rule=r, title="Finding "+r, steps="Reproduce", actual="Demo",
                         severity="High",priority="P2") for r in rules[start:end]]
            if case == "missing" and writes and start == 2:
                rows = []
            bounds = f"{start}-{end-1}" if rows else "*"
            return route.fulfill(json=rows, status=206 if rows else 200, headers={
                "Access-Control-Allow-Origin":origin, "Access-Control-Expose-Headers":"Content-Range",
                "Content-Range":bounds+"/"+(str(total) if exact else "*")})
    errors.append((req.method,path))
    route.abort()

with sync_playwright() as pw:
    engine = os.environ.get("QA_BROWSER","chromium")
    if engine not in ("chromium","firefox","webkit"):
        raise ValueError("Unknown browser")
    browser = getattr(pw,engine).launch(executable_path=os.environ.get("CHROMIUM") if engine=="chromium" else None)
    page = browser.new_page(service_workers="block", reduced_motion="no-preference",viewport={"width":1280,"height":840})
    page.route("**/*",intercept)
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.add_init_script("localStorage.setItem('sb-qa-security-auth-token',JSON.stringify("+json.dumps(session())+"))")
    page.set_default_timeout(6000)
    def click(name):
        page.get_by_role("button",name=name,exact=True).click()
    def check_reads(offsets):
        assert reads == [(i,i==0,["created_at.asc,id.asc"]) for i in offsets], reads
        reads.clear()
    page.goto(origin+"/challenges/calculator")
    count = page.get_by_role("progressbar",name="Defects found")
    expect(count).to_have_attribute("value","5")
    expect(page.locator("#qw-complete")).to_contain_text("100 XP earned")
    expect(page.locator(".qw-history summary")).to_have_count(5)
    check_reads([0,2,4])
    print("PASS",engine,"five confirmed reports, 100 XP and completion under a two-row cap")

    # A saved ticket survives a failed progress refresh. Retry must never repeat the write.
    case = "missing"
    page.reload()
    expect(count).to_have_attribute("value","4")
    check_reads([0,2])
    page.locator("#qa-screen[hidden] ~ #root:not([inert]) .qw-practice form").wait_for()
    page.locator("input[name=left]").fill("5")
    page.locator("input[name=right]").fill("10")
    page.locator("input[aria-label=Subtract] + span").click()
    click("Calculate")
    form = page.locator(".qw-report")
    expect(page.locator(".qw-practice form [role=status]")).to_have_text("5 − 10 = 5")
    def submit():
        for name, value in {"title":"Subtraction loses the sign","description":"Wrong sign for a negative result",
                            "conditions":"Calculator reset","steps":"Enter 5 and 10, subtract. Expected 5 - 10 = -5."}.items():
            form.locator(f"[name={name}]").fill(value)
        for name, value in {"module":"Calculation","environment":"Desktop","severity":"High",
                            "priority":"P2 · High","expected":"difference"}.items():
            form.locator(f"select[name={name}]").select_option(value)
        click("Submit report")
    # Delay only the completion of a real, locally decoded PNG. No external uploads.
    page.evaluate("""() => {
      const decode = HTMLImageElement.prototype.decode
      const revoke = URL.revokeObjectURL.bind(URL)
      window.held = []
      window.revoked = []
      URL.revokeObjectURL = url => { revoked.push(url); revoke(url) }
      HTMLImageElement.prototype.decode = async function() {
        const url = this.src
        await decode.call(this)
        if (!url.startsWith('blob:') || !window.holdNext) return
        window.holdNext = false
        await new Promise(resolve => held.push({url,resolve}))
      }
    }""")
    picker = form.locator('input[type=file]')
    preview = form.get_by_alt_text("Screenshot preview")
    send = form.get_by_role("button",name="Submit report",exact=True)
    def select_image(color, hold=False):
        png = page.evaluate("""([color,hold]) => {
          window.holdNext = hold
          const canvas = document.createElement("canvas")
          canvas.width = canvas.height = 8
          const ctx = canvas.getContext("2d")
          ctx.fillStyle = color
          ctx.fillRect(0,0,8,8)
          return canvas.toDataURL().split(",")[1]
        }""",[color,hold])
        picker.set_input_files(dict(name="fixture.png",mimeType="image/png",buffer=base64.b64decode(png)))
    def release(index):
        assert page.evaluate("i => revoked.includes(held[i].url)", index)
        page.evaluate("async i => { held[i].resolve(); await new Promise(r=>setTimeout(r,0)) }", index)

    title = form.locator("input[name=title]")
    title.fill("Keep my draft")
    select_image("red",True)
    page.wait_for_function("held.length === 1")
    expect(send).to_be_disabled()
    expect(send).to_be_enabled(timeout=18000)
    expect(form.get_by_role("alert")).to_contain_text("took too long")
    expect(title).to_have_value("Keep my draft")
    expect(picker).to_be_enabled()
    expect(preview).to_have_count(0)
    assert not writes
    print("PASS",engine,"screenshot timeout restores submission and keeps the draft without writing")

    select_image("blue")
    expect(preview).to_be_visible()
    chosen = preview.get_attribute("src")
    assert chosen.startswith("data:image/jpeg;base64,")
    release(0)
    expect(preview).to_have_attribute("src",chosen)
    select_image("green",True)
    page.wait_for_function("held.length === 2")
    click("Cancel preparation")
    expect(send).to_be_enabled()
    expect(preview).to_have_attribute("src",chosen)
    click("Remove screenshot")
    release(1)
    expect(preview).to_have_count(0)
    expect(title).to_have_value("Keep my draft")
    assert not writes
    print("PASS",engine,"cancelled and late image loads cannot replace or restore evidence")
    select_image("blue")
    expect(preview).to_be_visible()
    expected_image = preview.get_attribute("src").split(",",1)[1]

    # Even a brief full-screen overlay after saving can swallow the next keystrokes.
    page.evaluate("""() => {
      window.blocked = false
      new MutationObserver(() => { window.blocked = true })
        .observe(document.getElementById('root'), {attributes:true,attributeFilter:['inert']})
    }""")
    submit()
    expect(page.get_by_role("alert")).to_contain_text("Ticket saved")
    expect(form).to_contain_text("QA-1101")
    expect(preview).to_have_count(0)
    expect(page.locator("#qw-complete")).to_have_count(0)
    expect(count).not_to_be_visible()
    check_reads([0,2])
    case = "full"
    click("Retry reports")
    expect(page.locator("#qw-complete")).to_contain_text("QA-1101")
    expect(count).to_have_attribute("value","5")
    check_reads([0,2,4])
    assert len(writes) == 1
    print("PASS",engine,"saved ticket survives a missing page and read-only retry")

    # Only the user's next deliberate submission may create another ticket.
    submit()
    expect(form.locator("[data-result]")).to_have_text("Duplicate")
    expect(form).to_contain_text("QA-1102")
    expect(count).to_have_attribute("value","5")
    expect(page.locator("#qw-complete")).to_contain_text("100 XP earned")
    check_reads([0,2,4])
    assert not page.evaluate("window.blocked"), "Progress refresh blocked the whole workspace"
    assert writes == ["Subtraction loses the sign"]*2
    print("PASS",engine,"interactive refresh and deliberate duplicate without extra XP")

    # Keep the actual app and RPC client. Only replace the response to the report write.
    page.evaluate("""() => {
      const send = window.fetch.bind(window)
      window.saveCalls = 0
      window.fetch = (input, options) => {
        if (!String(input.url || input).includes('/rest/v1/rpc/qa_file_report'))
          return send(input,options)
        window.saveCalls++
        const receipt = (ticket, outcome) => new Response(JSON.stringify({ticket,outcome,feedback:'Fixture'}),
          {headers:{'Content-Type':'application/json'}})
        if (window.saveCalls === 1) {
          const signal = options?.signal || input.signal
          signal?.addEventListener('abort',()=>{window.saveCancelled=true})
          return new Promise(resolve=>{window.releaseSave=()=>resolve(receipt(1201,'Accepted'))})
        }
        if (window.saveCalls === 2) return Promise.reject(new TypeError('Lost reply'))
        if (window.saveCalls === 3) return Promise.resolve(receipt(1203,'Unexpected'))
        if (window.saveCalls === 4 || window.saveCalls === 5)
          return Promise.resolve(new Response(JSON.stringify({code:window.saveCalls===4?'QA429':'QA413'}),
            {status:400,headers:{'Content-Type':'application/json'}}))
        return Promise.resolve(receipt(1206,'Rejected'))
      }
    }""")
    status = form.locator("p[role=status]")
    title = form.locator("input[name=title]")
    retry = form.get_by_role("button",name="Submit report",exact=True)
    history = form.locator("a[href='/reports?attempts=1']")
    submit()
    expect(form.get_by_role("button",name="Saving…")).to_be_disabled()
    expect(status).to_contain_text("Save unconfirmed",timeout=18000)
    expect(retry).to_be_enabled()
    expect(history).to_be_visible()
    expect(title).to_have_value("Subtraction loses the sign")
    assert page.evaluate("window.saveCancelled === true && window.saveCalls === 1")
    print("PASS",engine,"stalled submission unlocked with draft and history link, no automatic retry")

    for number in (2,3):
        title.fill("New report draft "+str(number))
        retry.click()
        expect(status).to_contain_text("Save unconfirmed")
        expect(form.locator("[data-result]")).to_have_count(0)
        expect(history).to_be_visible()
        expect(title).to_have_value("New report draft "+str(number))
        assert page.evaluate("window.saveCalls") == number
    for message in ("Please wait one minute","50 screenshots saved"):
        retry.click()
        expect(status).to_contain_text(message)
        expect(history).to_have_count(0)
    retry.click()
    expect(form.locator("[data-result]")).to_have_text("Rejected")
    await_late = """async () => { releaseSave(); await new Promise(r=>setTimeout(r,0)) }"""
    page.evaluate(await_late)
    expect(form).to_contain_text("QA-1206")
    expect(form.locator("[data-result]")).to_have_text("Rejected")
    expect(title).to_have_value("New report draft 3")
    expect(count).to_have_attribute("value","5")
    assert page.evaluate("window.saveCalls") == 6 and not reads
    print("PASS",engine,"lost and malformed replies, explicit limits and late ticket isolation")

    # A stalled response may still arrive after a retry succeeds.
    page.add_init_script("""(() => {
      const send = window.fetch.bind(window)
      window.fetch = (input, options) => {
        if (!String(input.url || input).includes('/rest/v1/bug_reports?') || window.releaseReports)
          return send(input,options)
        const signal = options?.signal || input.signal
        signal.addEventListener('abort',()=>{window.reportsCancelled=true})
        return new Promise(resolve=>{window.releaseReports=()=>resolve(new Response('[]',
          {headers:{'Content-Type':'application/json','Content-Range':'*/0'}}))})
      }
    })()""")
    page.reload()
    expect(page.get_by_role("button",name="Retry reports")).to_be_visible(timeout=18000)
    assert page.evaluate("window.reportsCancelled === true")
    click("Retry reports")
    expect(count).to_have_attribute("value","5")
    check_reads([0,2,4])
    page.evaluate("async () => { releaseReports(); await new Promise(r=>setTimeout(r,0)) }")
    expect(count).to_have_attribute("value","5")
    expect(page.locator("#qw-complete")).to_contain_text("100 XP earned")
    assert len(writes) == 2 and not errors, (writes,errors)
    print("PASS",engine,"workspace deadline, retry and late response isolation")
    browser.close()
