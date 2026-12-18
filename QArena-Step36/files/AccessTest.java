package qarena;

import com.microsoft.playwright.*;
import static com.microsoft.playwright.assertions.PlaywrightAssertions.assertThat;
import org.testng.annotations.Test;

public class AccessTest {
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
                for (String path : new String[]{"/","/dashboard","/leaderboard","/profile","/challenges",
                        "/challenges/login","/challenges/registration","/challenges/calculator","/challenges/cart","/challenges/exam"}) {
                    page.navigate(base+path);
                    assertThat(page).hasURL(base+"/login");
                    assertThat(page.locator("h1")).hasText("Welcome back");
                    assertThat(page.locator("nav, input[name=title]")).hasCount(0);
                }
                page.locator("a[href='/register']").click();
                assertThat(page.locator("h1")).hasText("Create your account");
                page.locator("a[href='/login']").click();
                page.locator("#qa-screen[hidden] ~ #root:not([inert]) input[name=email]").fill("qa@example.invalid");
                page.locator("input[name=password]").fill("test-input");
                page.locator("form button:not([type=button])").click();
                assertThat(page).hasURL(base+"/dashboard");
                for(String path : new String[]{"/","/login","/register"}) {
                    page.navigate(base+path);
                    assertThat(page).hasURL(base+"/dashboard");
                }
                page.navigate(base+"/challenges/calculator");
                assertThat(page.locator("input[name=left]")).isVisible();
                page.navigate(base+"/dashboard");
                page.getByText("Log out").click();
                assertThat(page).hasURL(base+"/login");
                page.goBack();
                assertThat(page).hasURL(base+"/login");
                assertThat(page.locator("input[name=left]")).hasCount(0);
            }
        }
    }
}
