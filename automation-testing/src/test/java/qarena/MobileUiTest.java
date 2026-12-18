package qarena;

import com.microsoft.playwright.*;
import static com.microsoft.playwright.assertions.PlaywrightAssertions.assertThat;
import org.testng.Assert;
import org.testng.annotations.Test;

public class MobileUiTest {
    @Test public void mobileFiltersAndReportForm() {
        try (Playwright engine = Playwright.create()) {
            BrowserType type = switch (System.getProperty("browser", "chromium")) {
                case "chromium" -> engine.chromium();
                case "webkit" -> engine.webkit();
                case "firefox" -> engine.firefox();
                default -> throw new IllegalArgumentException("Unknown browser");
            };
            try (Browser browser = type.launch();
                 BrowserContext context = browser.newContext(new Browser.NewContextOptions()
                     .setBaseURL("http://localhost:5173").setViewportSize(375, 667))) {
                Page page = context.newPage();
                MemberFixture.install(page, true);
                page.setDefaultTimeout(10000);
                page.navigate("/challenges");
                Locator filters = page.locator(".difficulty-filters button");
                assertThat(filters).hasCount(4);
                page.evaluate("() => document.fonts.ready.then(() => true)");
                for (int width : new int[]{320, 375, 390, 768}) {
                    page.setViewportSize(width, 667);
                    Object rows = filters.evaluateAll("buttons => new Set(buttons.map(b => b.offsetTop)).size");
                    Assert.assertEquals(((Number) rows).intValue(), width == 320 ? 2 : 1);
                    Assert.assertEquals(filters.evaluateAll("buttons => buttons.every(b => b.scrollWidth <= b.clientWidth && b.getBoundingClientRect().right <= innerWidth)"), true);
                }
                page.setViewportSize(375, 667);
                filters.last().click();
                assertThat(filters.last()).hasAttribute("aria-pressed", "true");
                page.navigate("/challenges/calculator");
                Locator title = page.locator("input[name=title]");
                Locator hint = page.getByText("to unlock this form");
                assertThat(title).isDisabled();
                assertThat(hint).isVisible();
                page.locator("main button:text-is('Calculate')").click();
                assertThat(title).isEnabled();
                assertThat(hint).hasCount(0);
                title.evaluate("el => el.scrollIntoView({behavior:'instant'})");
                Assert.assertEquals(title.evaluate("el => el.getBoundingClientRect().top >= document.querySelector('header').getBoundingClientRect().bottom"), true);
                assertThat(page.locator("header.glass-navbar")).hasCSS("background-color", "rgb(7, 7, 9)");
                page.locator("button[type=reset]").click();
                assertThat(title).isDisabled();
                assertThat(hint).isVisible();
            }
        }
    }
}
