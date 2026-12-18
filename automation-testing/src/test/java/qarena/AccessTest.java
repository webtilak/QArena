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
            assertThat(heading).hasText("Tester");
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
                for (String path : new String[]{"/dashboard","/leaderboard","/profile","/challenges",
                        "/challenges/login","/challenges/registration","/challenges/calculator","/challenges/cart","/challenges/exam"}) {
                    page.navigate(base+path);
                    assertThat(page).hasURL(base+"/login");
                    assertThat(page.locator("h1")).hasText("Welcome back");
                    assertThat(page.locator("nav, input[name=title]")).hasCount(0);
                }
                page.locator("a[href='/register']").click();
                assertThat(page.locator("h1")).hasText("Create your account");
                page.locator("a[href='/login']").click();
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
                Locator accountLink = page.locator("nav a[href='/profile']:visible");
                assertThat(page.locator("main h1")).hasText("Tester");
                assertThat(page.locator("main").getByText("Edit profile")).hasCount(0);
                assertThat(page.locator("main").getByText("Log out")).hasCount(0);
                accountLink.click();
                assertThat(page).hasURL(base+"/profile");
                assertThat(page.locator("main h1")).hasText("My account");
                assertThat(page.locator("main form")).hasCount(0);
                assertThat(page.locator("#qa-account-help")).isVisible();
                page.setViewportSize(375, 667);
                page.locator("#qa-screen[hidden] ~ #root:not([inert]) main button:text-is('Edit profile')").click();
                Locator displayName = page.locator("main form").getByLabel("Display name");
                assertThat(displayName).isVisible();
                assertThat(displayName).hasValue("Tester");
                displayName.fill("Unsaved");
                page.locator("#qa-account-help").click();
                assertThat(page.locator("#support")).isFocused();
                assertThat(page.locator(supportLink)).isVisible();
                assertThat(page.locator("#support button[aria-label='Copy support email address']")).isVisible();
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
                assertThat(page).hasURL(base+"/");
                assertThat(page.locator("nav[aria-label='Public navigation']")).isVisible();
                page.goBack();
                assertThat(page).hasURL(base+"/login");
                assertThat(page.locator("input[name=left]")).hasCount(0);
            }
        }
    }
}
