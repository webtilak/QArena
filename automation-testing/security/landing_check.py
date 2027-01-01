"""Exercise the local production preview without contacting external services."""
import os
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

origin = "http://127.0.0.1:5185"
engine = os.environ.get("QA_BROWSER", "chromium")
if engine not in ("chromium", "firefox", "webkit"):
    raise ValueError("Unknown browser")


def check_landing(browser, motion):
    page = browser.new_page(viewport={"width": 320, "height": 700}, reduced_motion=motion,
                            service_workers="block", has_touch=True)
    page.set_default_timeout(12000)
    errors, held, pictures = [], [], []
    hold_pictures = motion != 'reduce'
    page.on("pageerror", lambda exc: errors.append(str(exc)))

    def intercept(route):
        url = route.request.url
        if not url.startswith(origin + "/"):
            errors.append("Unexpected non-local request")
            return route.abort()
        path = urlsplit(url).path
        if path.startswith("/assets/PublicHome-") and path.endswith(".js"):
            held.append(route)
            return
        if hold_pictures and path.startswith(("/assets/inspect-", "/assets/report-", "/assets/award-")) and path.endswith(".webp"):
            pictures.append(route)
            return
        return route.continue_()

    def finish():
        # Let any intercepted image requests finish before closing the context.
        page.wait_for_load_state("load")
        page.unroute_all(behavior="wait")
        assert not errors, errors
        page.close()

    page.route("**/*", intercept)
    # Check the first timer turn after the menu mounts, independent of download speed.
    page.add_init_script("""(() => {
      const observer = new MutationObserver(() => {
        if (!document.querySelector('#public-toggle')) return
        observer.disconnect()
        setTimeout(() => {
          window.menuReady = document.querySelector('#qa-screen').hidden &&
            !document.querySelector('#root').inert
        }, 0)
      })
      observer.observe(document, {childList:true, subtree:true})
    })()""")
    with page.expect_request("**/assets/PublicHome-*.js"):
        page.goto(origin + "/", wait_until="commit")
    overlay = page.locator("#qa-screen")
    root = page.locator("#root")
    expect(overlay).to_be_visible()
    expect(root).to_have_attribute("inert", "")
    assert len(held) == 1
    if motion == "reduce":
        page.keyboard.press("Escape")
        expect(overlay).to_be_hidden()
        expect(root).to_contain_text("Opening QArena")
    held.pop().continue_()
    page.wait_for_function("typeof window.menuReady === 'boolean'")
    assert page.evaluate("window.menuReady"), "Ready page still blocked by the startup screen"
    expect(overlay).to_be_hidden()
    expect(root).to_have_js_property("inert", False)
    if motion == "reduce":
        print("PASS", engine, "pending page stays protected and Escape shows the reduced-motion fallback")
        finish()
        return
    print("PASS", engine, "landing controls available on the first timer turn after render")

    toggle = page.locator("#public-toggle")
    links = page.locator("#public-links")
    for width in (320, 359, 360, 390, 768, 1023):
        page.set_viewport_size({"width": width, "height": 700})
        page.evaluate("document.fonts.ready")
        boxes = page.locator("nav a, nav button").evaluate_all("""els => els.map(el => {
          const r = el.getBoundingClientRect()
          return [r.x, r.right, r.width, r.height]
        }).filter(b => b[2] > 0)""")
        assert len(boxes) == 4, (width, boxes)
        last = 0
        for left, right, w, h in boxes:
            assert last <= left and right <= width and min(w, h) >= 44, (width, boxes)
            last = right
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
    print("PASS", engine, "four non-overlapping 44px header targets at six mobile and tablet widths")

    page.set_viewport_size({"width": 320, "height": 568})
    toggle.tap()
    expect(links).to_be_visible()
    links.get_by_text("Support", exact=True).focus()
    page.keyboard.press("Escape")
    expect(toggle).to_be_focused()
    expect(links).to_be_hidden()
    toggle.tap()
    expect(links).to_be_visible()
    # Leave room for browsers that subtract the scrollbar from the layout width.
    page.set_viewport_size({"width": 1280, "height": 720})
    page.wait_for_function("matchMedia('(min-width: 64rem)').matches")
    expect(toggle).to_have_attribute("aria-expanded", "false")
    expect(page.locator('nav a[href="#support"]')).to_be_visible()
    page.set_viewport_size({"width": 320, "height": 568})
    expect(links).to_be_hidden()
    sizes = page.locator(".trail-step > img").evaluate_all(
        "images => images.map(img => [img.offsetWidth, img.offsetHeight, img.naturalWidth])")
    assert len(sizes) == 3 and all(w == h and w > 0 and natural == 0 for w, h, natural in sizes), sizes
    toggle.tap()
    links.get_by_text("Support", exact=True).tap()
    expect(links).to_be_hidden()
    expect(page).to_have_url(origin + "/#support")
    heading = page.locator("#support-heading")
    expect(heading).to_be_in_viewport()
    hold_pictures = False
    for picture in pictures:
        picture.continue_()
    # Force any off-screen lazy pictures to finish after the jump.
    page.locator(".trail-step > img").evaluate_all("""images => Promise.all(images.map(img => {
      img.loading = 'eager'
      return img.decode()
    }))""")
    expect(heading).to_be_in_viewport()
    assert page.locator(".trail-step > img").evaluate_all(
        "images => images.every(img => img.naturalWidth === 640 && img.offsetWidth === img.offsetHeight)")
    finish()
    print("PASS", engine, "menu focus, desktop resize, mobile return and support navigation")


with sync_playwright() as pw:
    browser = getattr(pw, engine).launch(executable_path=os.getenv("CHROMIUM") if engine == "chromium" else None)
    for preference in ("no-preference", "reduce"):
        check_landing(browser, preference)
    browser.close()
