package qarena;

import com.microsoft.playwright.*;
import org.testng.annotations.Test;
import static com.microsoft.playwright.assertions.PlaywrightAssertions.assertThat;

public class DailyPracticeTest {
    @Test public void dailyPracticeRetriesAndPersistsWithoutXp() {
        try (Playwright pw=Playwright.create()) {
            BrowserType type=switch(System.getProperty("browser","chromium")) {
                case "chromium" -> pw.chromium();
                case "firefox" -> pw.firefox();
                case "webkit" -> pw.webkit();
                default -> throw new IllegalArgumentException("Unknown browser");
            };
            try (Browser browser=type.launch(); BrowserContext ctx=browser.newContext()) {
                String base="http://localhost:5173";
                Page page=ctx.newPage();
                MemberFixture.install(page,true);
                page.setViewportSize(320,667);
                page.navigate(base+"/dashboard");
                Locator card=page.locator("#daily-practice");
                Locator check=card.locator("button");
                Locator stats=page.locator(".qd-stats strong");
                assertThat(card).containsText("Which test checks a specific fix?");
                assertThat(check).isDisabled();
                assertThat(stats.nth(3)).hasText("2");
                card.locator("input").first().check();
                check.click();
                assertThat(card).containsText("Try again");
                assertThat(stats.nth(3)).hasText("2");
                card.locator("input").nth(1).check();
                check.click();
                Locator review=card.locator("summary");
                assertThat(review).isFocused();
                assertThat(card.locator(".q50-review")).isHidden();
                review.press("Enter");
                assertThat(card.locator(".q50-review")).isVisible();
                assertThat(card).containsText("Retest the fix.");
                assertThat(stats.nth(3)).hasText("3");
                assertThat(stats.first()).hasText("0");
                page.reload();
                assertThat(card).containsText("Practice complete");
                assertThat(card.locator("input")).hasCount(0);
                assertThat(card.locator(".q50-review")).isHidden();
                review.click();
                assertThat(card.locator(".q50-review")).containsText("Retest the fix.");
                assertThat(check).hasCount(0);
                assertThat(stats.first()).hasText("0");
                if (Boolean.TRUE.equals(page.evaluate("() => document.documentElement.scrollWidth > innerWidth")))
                    throw new AssertionError("Daily practice overflows");
            }
        }
    }
}
