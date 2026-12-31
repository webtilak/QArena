package qarena;

import com.microsoft.playwright.*;
import static com.microsoft.playwright.assertions.PlaywrightAssertions.assertThat;
import org.testng.annotations.Test;

public class AccessTest {
    // A URL change can precede the lazy dashboard render and the end of the loader.
    private static void expectMemberDashboard(Page page, String base, String visit) {
        try {
            if (!Boolean.TRUE.equals(page.evaluate("() => sessionStorage.getItem('test.session') === 'yes'"))) {
                throw new AssertionError("Mock login did not persist in this tab");
            }
            page.waitForURL(base + "/dashboard", new Page.WaitForURLOptions().setTimeout(15000));
            assertThat(page).hasURL(base + "/dashboard");
            Locator heading = page.locator("#qa-screen[hidden] ~ #root:not([inert]) main h1");
            heading.waitFor(new Locator.WaitForOptions().setTimeout(15000));
            assertThat(heading).hasText("Welcome back, Tester");
            assertThat(page).hasURL(base + "/dashboard");
        } catch (RuntimeException | AssertionError cause) {
            String details;
            try {
                details = String.valueOf(page.evaluate("() => JSON.stringify({path:location.pathname,member:sessionStorage.getItem('test.session')==='yes',loader:!!document.querySelector('#qa-screen:not([hidden])'),loginForm:!!document.querySelector('input[autocomplete=current-password]'),alert:!!document.querySelector('[role=alert]')})"));
            } catch (RuntimeException ignored) {
                details = "Page state unavailable";
            }
            throw new AssertionError("Signed-in dashboard check failed after " + visit + " | " + details, cause);
        }
    }

    private static void followAccountLink(Page page, String base, String path) {
        // The heading may be in the DOM while the opening screen still blocks input.
        Locator link = page.locator("#qa-screen[hidden] ~ #root:not([inert]) main a[href='" + path + "']");
        link.click(new Locator.ClickOptions().setTimeout(15000));
        page.waitForURL(base + path, new Page.WaitForURLOptions().setTimeout(15000));
        assertThat(page).hasURL(base + path);
    }

    @Test public void loginDashboardAndLogout() {
        try (Playwright engine = Playwright.create()) {
            BrowserType type = switch (System.getProperty("browser","chromium")) {
                case "chromium" -> engine.chromium();
                case "firefox" -> engine.firefox();
                case "webkit" -> engine.webkit();
                default -> throw new IllegalArgumentException("Unknown browser");
            };
            String base = "http://localhost:5173";
            try (Browser browser=type.launch(); BrowserContext ctx=browser.newContext()) {
                Page page=ctx.newPage();
                MemberFixture.install(page,false);
                page.navigate(base+"/");
                assertThat(page.locator("nav[aria-label='Public navigation']")).isVisible();
                assertThat(page.locator("#previews")).isVisible();
                assertThat(page.locator("#support")).isVisible();
                String supportLink = "#support .qa-email-action[href^='mailto:qarenatest@gmail.com']";
                assertThat(page.locator(supportLink)).isVisible();
                page.setViewportSize(320, 667);
                page.locator("#public-toggle").click();
                assertThat(page.locator("#public-links a[href='#support']")).isVisible();
                page.locator("#public-toggle").press("Escape");
                assertThat(page.locator("#public-links")).isHidden();
                page.setViewportSize(1280, 800);
                page.locator(".qa-actions a[href='/challenges']").click();
                assertThat(page).hasURL(base+"/login");
                for (String path : new String[]{"/dashboard","/leaderboard","/profile","/support","/challenges",
                        "/challenges/login","/challenges/registration","/challenges/calculator","/challenges/cart","/challenges/exam"}) {
                    page.navigate(base+path);
                    assertThat(page).hasURL(base+"/login");
                    assertThat(page.locator("h1")).hasText("Welcome back");
                    assertThat(page.locator("nav, input[name=title]")).hasCount(0);
                }
                followAccountLink(page, base, "/register");
                assertThat(page.locator("h1")).hasText("Create your account");
                assertThat(page.locator("input[name=confirm]")).isVisible();
                followAccountLink(page, base, "/login");
                // Both forms have email and password fields. Wait for React to replace registration.
                assertThat(page).hasURL(base+"/login");
                assertThat(page.locator("h1")).hasText("Welcome back");
                assertThat(page.locator("input[name=confirm]")).hasCount(0);
                Locator login = page.locator("#qa-screen[hidden] ~ #root:not([inert]) form:has(input[autocomplete='current-password'])");
                Locator email = login.locator("input[name=email]");
                Locator password = login.locator("input[name=password]");
                email.fill("qa@example.invalid");
                password.fill("test-input");
                assertThat(email).hasValue("qa@example.invalid");
                assertThat(password).hasValue("test-input");
                Locator submit = login.locator("button:not([type=button])");
                assertThat(submit).hasText("Log in");
                submit.click();
                // Confirm the test double accepted login independently of the router.
                page.waitForFunction("() => sessionStorage.getItem('test.session') === 'yes'",
                    null, new Page.WaitForFunctionOptions().setTimeout(5000));
                expectMemberDashboard(page, base, "submitting login");
                for (String path : new String[]{"/","/login","/register"}) {
                    page.navigate(base + path);
                    expectMemberDashboard(page, base, "opening " + path);
                }
                page.navigate(base+"/challenges/calculator");
                assertThat(page.locator("input[name=left]")).isVisible();
                page.navigate(base+"/dashboard");
                expectMemberDashboard(page, base, "returning from calculator");
                Locator rail = page.locator("#qm-collapse");
                rail.click();
                assertThat(rail).hasAttribute("aria-expanded", "false");
                rail.click();
                assertThat(rail).hasAttribute("aria-expanded", "true");
                assertThat(page.locator(".qm-top .qm-menu, .qm-top [aria-label='Account menu'], .qm-top a[href='/profile']")).hasCount(0);
                assertThat(page.locator(".qm-side a[href='/support']")).isVisible();
                page.locator("[data-days='14']").click();
                assertThat(page.locator(".qd-chart > div")).hasCount(14);
                page.locator("[data-days='7']").click();
                assertThat(page.locator(".qd-chart > div")).hasCount(7);
                assertThat(page.locator(".qd-next a")).hasAttribute("href","/challenges/calculator");
                page.setViewportSize(320,667);
                assertThat(page.locator("main")).isVisible();
                if (Boolean.TRUE.equals(page.evaluate("() => document.documentElement.scrollWidth > innerWidth")))
                    throw new AssertionError("Dashboard overflows the mobile viewport");
                page.locator("#qm-open").click();
                assertThat(page.locator("dialog[open] a[href='/profile']")).isVisible();
                assertThat(page.locator("dialog[open] a[href='/support']")).isVisible();
                page.keyboard().press("Escape");
                assertThat(page.locator("dialog[open]")).hasCount(0);
                page.setViewportSize(1280,800);
                Locator accountLink = page.locator(".qm-side a[href='/profile']");
                assertThat(page.locator("main h1")).hasText("Welcome back, Tester");
                assertThat(page.locator("main").getByText("Edit profile")).hasCount(0);
                assertThat(page.locator("main").getByText("Log out")).hasCount(0);
                page.locator(".qm-side a[href='/support']").click();
                assertThat(page).hasURL(base+"/support");
                assertThat(page.locator("main h1")).hasText("Support");
                assertThat(page.locator(supportLink)).isVisible();
                assertThat(page.locator("#support button[aria-label='Copy support email address']")).isVisible();
                assertThat(page.locator("main").getByText("Log out")).hasCount(0);
                page.navigate(base+"/profile#support");
                assertThat(page).hasURL(base+"/support");
                assertThat(page.locator(supportLink)).isVisible();
                page.navigate(base+"/leaderboard");
                assertThat(page.locator("main h1")).hasText("Leaderboard");
                assertThat(page.locator("input[aria-label='Leaderboard alias']")).isVisible();
                assertThat(page.locator("#qa-screen")).isHidden();
                assertThat(page.locator(".qa-loading-wheel")).hasCount(0);
                accountLink.click();
                assertThat(page).hasURL(base+"/profile");
                assertThat(page.locator("main h1")).hasText("My account");
                assertThat(page.locator("main form")).hasCount(0);
                assertThat(page.locator("#qa-account-help, main #support")).hasCount(0);
                assertThat(page.locator("#qa-screen")).isHidden();
                assertThat(page.locator(".qa-loading-wheel")).hasCount(0);
                page.setViewportSize(375, 667);
                page.locator("#qa-screen[hidden] ~ #root:not([inert]) main button:text-is('Edit profile')").click();
                Locator displayName = page.locator("main form").getByLabel("Display name");
                assertThat(displayName).isVisible();
                assertThat(displayName).hasValue("Tester");
                displayName.fill("Unsaved");
                assertThat(displayName).hasValue("Unsaved");
                page.getByText("Discard edits").click();
                page.locator("#qa-screen[hidden] ~ #root:not([inert]) main button:text-is('Edit profile')").click();
                assertThat(displayName).hasValue("Tester");
                page.getByText("Discard edits").click();
                Locator logout = page.locator("#qa-screen[hidden] ~ #root:not([inert]) main button:text-is('Log out')");
                assertThat(logout).isEnabled();
                logout.click();
                page.waitForFunction("() => sessionStorage.getItem('test.session') === 'no'",
                    null, new Page.WaitForFunctionOptions().setTimeout(5000));
                assertThat(page).hasURL(base+"/login");
                assertThat(page.locator("input[autocomplete=current-password]")).isVisible();
                page.reload();
                assertThat(page).hasURL(base+"/login");
                assertThat(page.locator("input[autocomplete=current-password]")).isVisible();
                page.goBack();
                assertThat(page).hasURL(base+"/login");
                assertThat(page.locator("input[name=left]")).hasCount(0);
            }
        }
    }
}
