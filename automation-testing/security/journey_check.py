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


# Mirror database/tests/82-journey.sql. The server contract is tested separately
# there, while this preview carries one member's state through the real UI.
title = "Subtraction loses the sign"
stamp = "2026-12-30T01:00:00Z"
report_id = "00000000-0000-4000-8000-000000000082"
reports, attempts, errors, logouts = [], [], [], []


def submit(body):
    assert body["p_account"] == user["id"] and body["p_lab"] == "calculator"
    assert body["p_evidence"] == dict(a=5, b=10, op="−") and body["p_image"] is None
    details = body["p_details"]
    assert details["actual"] == "5 − 10 = 5" and details["title"] == title
    ticket = 1001 + len(attempts)
    original = report_id
    if details["expected"] != "difference":
        outcome, feedback, original = "Rejected", "Check the selected requirement.", None
    elif reports:
        outcome, feedback = "Duplicate", "Already reported. No extra XP."
    else:
        outcome, feedback = "Accepted", "Defect verified. Progress saved."
        reports.append(dict(details, id=report_id, rule="difference", challenge_id="calculator",
                            created_at=stamp, verified_at=stamp))
    receipt = dict(ticket=ticket, outcome=outcome, feedback=feedback)
    attempts.insert(0, dict(receipt, report_id=original, challenge_id="calculator",
                            details=details, created_at=stamp, has_image=False))
    return receipt


def intercept(route):
    req = route.request
    if req.url.startswith(origin + "/"):
        return route.continue_()
    url = urlsplit(req.url)
    path = url.path

    def reply(data):
        headers = {"Access-Control-Allow-Origin": origin}
        if isinstance(data, list):
            headers["Access-Control-Expose-Headers"] = "Content-Range"
            headers["Content-Range"] = f"0-{len(data)-1}/{len(data)}" if data else "*/0"
        return route.fulfill(json=data, headers=headers)

    if req.url.startswith(host + "/") and not logouts:
        if req.method == "GET" and path == "/auth/v1/user":
            return reply(user)
        if req.method == "POST" and path == "/auth/v1/logout":
            assert parse_qs(url.query) == {"scope":["local"]}
            logouts.append(path)
            return reply({})
        if req.method == "POST" and path.startswith("/rest/v1/rpc/"):
            rpc = path.split("/")[-1]
            if rpc == "qa_registered":
                return reply(True)
            if rpc == "qa_file_report":
                return reply(submit(req.post_data_json))
            if rpc == "qa_sync_badges":
                return reply(1)
            if rpc == "qa_daily":
                assert req.post_data_json["p_choice"] is None
                return reply(dict(day="2026-12-30", topic="Testing", prompt="Confirm the fix?",
                                  choices=["Retest","Ignore"], done=False, last=None, tries=0,
                                  explanation=None, streak=0, best=0, recent=0, active=False))
            if rpc == "qa_board_page":
                mine = dict(handle="Tester", bugs=len(reports), points=20*len(reports), place=1)
                return reply(dict(alias="Tester", mine=mine, rows=[mine], current=1, pages=1,
                                  matched=1, total=1, top=[mine], topCount=1))
        if req.method == "GET" and path.startswith("/rest/v1/"):
            table = path.split("/")[-1]
            args = parse_qs(url.query)
            if table not in ("challenges", "achievements"):
                assert args["user_id"] == ["eq." + user["id"]]
            if table == "profiles":
                profile = dict(display_name="Tester", bio="", github="", linkedin="", avatar="")
                return reply(profile if "bio" in args["select"][0] else [profile])
            if table == "qa_attempts":
                return reply([a for a in attempts if "outcome" not in args or
                              args["outcome"] == ["eq." + a["outcome"]]])
            tables = {
                "challenges": [dict(id="calculator", title="Calculator", difficulty="Easy",
                                    bug_count=5, max_xp=100)],
                "bug_reports": reports,
                "xp_transactions": [dict(report_id=r["id"], challenge_id="calculator",
                                         xp=20, verified_at=stamp) for r in reports],
                "user_progress": [dict(challenge_id="calculator", xp=20)] if reports else [],
                "user_streaks": [],
                "achievements": [dict(id="first", title="First confirmed defect")],
                "user_achievements": [dict(achievement_id="first", awarded_at=stamp)] if reports else [],
            }
            if table in tables:
                return reply(tables[table])
    errors.append((req.method, path))
    print("Unexpected request", req.method, path)
    return route.abort()


def run(page, engine):
    def navigate(path):
        page.locator(f".qm-side a[title][href='/{path}']").click()
        expect(page).to_have_url(origin + "/" + path)
        expect(page.locator(".qm-side a[aria-current=page]")).to_have_attribute("href", "/" + path)

    def expect_login():
        expect(page).to_have_url(origin + "/login")
        expect(page.locator("input[autocomplete=current-password]")).to_be_visible()
        expect(page.locator(".qm-app")).to_have_count(0)

    page.goto(origin + "/reports")
    expect_login()
    # Seed only once so a reload or Back after logout cannot recreate a session.
    page.evaluate("value => localStorage.setItem('sb-qa-security-auth-token', JSON.stringify(value))", session())
    page.reload()
    expect(page).to_have_url(origin + "/dashboard")
    total = page.locator(".qd-stats section").filter(has_text="Total XP").locator("strong")
    expect(total).to_have_text("0")
    navigate("challenges")
    lab = page.locator("article[data-lab=calculator]")
    expect(lab).to_contain_text("0/100 XP")
    lab.get_by_role("link").click()
    count = page.get_by_role("progressbar", name="Defects found", exact=True)
    expect(count).to_have_attribute("value", "0")
    page.locator("input[name=left]").fill("5")
    page.locator("input[name=right]").fill("10")
    page.locator("input[aria-label=Subtract] + span").click()
    page.get_by_role("button", name="Calculate", exact=True).click()
    expect(page.locator(".qw-practice form [role=status]")).to_have_text("5 − 10 = 5")
    form = page.locator(".qw-report")
    for i, outcome in enumerate(("Accepted", "Duplicate", "Rejected")):
        for name, value in dict(title=title, description="Negative result displayed as positive",
                                conditions="Calculator reset", steps="Enter 5 minus 10 and calculate. Expected -5.").items():
            form.locator(f"[name={name}]").fill(value)
        rule = "zero" if outcome == "Rejected" else "difference"
        for name, value in dict(module="Calculation", environment="Desktop", severity="High",
                                priority="P2 · High", expected=rule).items():
            form.locator(f"select[name={name}]").select_option(value)
        form.get_by_role("button", name="Submit report", exact=True).click()
        expect(form.locator("[data-result]")).to_have_text(outcome)
        expect(form).to_contain_text(f"QA-{1001+i}")
        expect(form).to_contain_text("+20 XP for this report" if not i else "0 XP for this attempt")
        expect(count).to_have_attribute("value", "1")
        assert len(attempts) == i+1
    print("PASS", engine, "calculator from zero XP to three receipts and one verified defect")

    form.locator("a[href='/reports?attempts=1']").click()
    history = page.get_by_role("region", name="Submission history")
    expect(history.locator("summary b")).to_have_text(["QA-1003","QA-1002","QA-1001"])
    expect(history.locator("summary span")).to_have_text(["Rejected","Duplicate","Accepted"])
    history.locator("summary").nth(1).click()
    history.get_by_role("link", name="View original report").click()
    dialog = page.locator("dialog.qr-detail")
    for value in (title, report_id, "20 XP", "5 − 10 = 5"):
        expect(dialog).to_contain_text(value)
    dialog.get_by_role("button", name="Close report").click()
    expect(page.locator("td[data-label=XP]")).to_have_text("20")
    page.reload()
    expect(page.locator("td[data-label=XP]")).to_have_text("20")
    print("PASS", engine, "three history tickets, duplicate links to the original and reload keeps one report")

    navigate("dashboard")
    expect(total).to_have_text("20")
    expect(page.get_by_text(title, exact=True)).to_be_visible()
    navigate("challenges")
    expect(lab).to_contain_text("20/100 XP")
    expect(lab).to_contain_text("1/5 bugs found")
    navigate("milestones")
    expect(page.get_by_test_id("milestone-xp")).to_have_text("20 XP earned")
    first_badge = page.locator("article").filter(has_text="First confirmed defect")
    expect(first_badge).to_have_attribute("data-earned", "true")
    expect(first_badge.locator("time")).to_be_visible()
    navigate("leaderboard")
    expect(page.locator(".qb-personal dd")).to_have_text(["#1","1","20"])
    navigate("support")
    expect(page.locator("main h1")).to_have_text("Support")
    expect(page.locator("#support a[href^='mailto:']").first).to_be_visible()
    navigate("profile")
    expect(page.locator(".qs-summary")).to_contain_text("20 XP earned")
    print("PASS", engine, "20 XP on dashboard, challenges, milestones, leaderboard and account")

    page.get_by_role("button", name="Log out", exact=True).click()
    expect_login()
    page.go_back()
    expect_login()
    page.reload()
    expect_login()
    page.goto(origin + "/reports?report=" + report_id)
    expect_login()
    assert len(logouts) == 1 and len(attempts) == 3 and len(reports) == 1
    print("PASS", engine, "logout, Back, reload and saved report link return to login without replay")


with sync_playwright() as pw:
    engine = os.environ.get("QA_BROWSER","chromium")
    if engine not in ("chromium", "firefox", "webkit"):
        raise ValueError("Unknown browser")
    browser = getattr(pw, engine).launch(executable_path=os.getenv("CHROMIUM") if engine=="chromium" else None)
    page = browser.new_page(service_workers="block", reduced_motion="reduce", viewport={"width":1280,"height":840})
    page.set_default_timeout(10000)
    page.route("**/*", intercept)
    page.on("pageerror", lambda e: errors.append(str(e)))
    try:
        run(page, engine)
    except Exception:
        print("Last page", page.url, page.locator("body").inner_text()[-850:])
        raise
    finally:
        page.unroute_all(behavior="wait")
        browser.close()
    assert not errors, errors
