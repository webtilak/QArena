package qarena;

import com.microsoft.playwright.*;
import static com.microsoft.playwright.assertions.PlaywrightAssertions.assertThat;
import org.testng.annotations.Test;

public class LeaderboardTest {
    @Test public void rankingPeriodsTiesAndVisibility(){
        try (Playwright pw=Playwright.create()) {
            BrowserType type=switch(System.getProperty("browser","chromium")) {
                case "chromium" -> pw.chromium();
                case "firefox" -> pw.firefox();
                case "webkit" -> pw.webkit();
                default -> throw new IllegalArgumentException("Unknown browser");
            };
            try (Browser browser=type.launch(); BrowserContext ctx=browser.newContext()){
                Page page=ctx.newPage();
                MemberFixture.install(page,true);
                page.addInitScript("""
                    const rows=Array.from({length:12},(_,i)=>({
                      handle:i===11?'Tester':'Scout_'+i,place:i===1?1:i+1,
                      points:i===1?260:260-i*20,bugs:i===1?13:13-i
                    }));
                    sessionStorage.setItem('test.board',JSON.stringify({
                      alias:'Tester',all:rows,month:[{...rows[11],place:1}],week:[]
                    }));
                    """);
                page.navigate("http://localhost:5173/leaderboard");
                assertThat(page.locator(".qb-personal dd").first()).hasText("#12");
                assertThat(page.locator(".qb-podium [data-place='1'] li")).hasCount(2);
                assertThat(page.locator(".qb-podium [data-place='2']")).hasCount(0);
                assertThat(page.locator(".qb-podium [data-place='3']")).isVisible();
                page.locator(".qb-pages button:text-is('Next')").click();
                assertThat(page.locator(".qb-list tr[data-me=true]")).containsText("Tester (you)");
                Locator search=page.locator("input[aria-label='Search aliases']");
                search.fill(" TESTER ");
                assertThat(page.locator(".qb-list tbody tr")).hasCount(1);
                assertThat(page.locator(".qb-list tbody td").first()).hasText("#12");
                search.fill("absent");
                page.locator(".qb-empty button").click();
                assertThat(page.locator(".qb-list tbody tr")).hasCount(10);
                page.locator(".qb-period button:text-is('This week')").click();
                assertThat(page.locator(".qb-empty h2")).containsText("No ranked members");
                page.locator(".qb-period button:text-is('This month')").click();
                assertThat(page.locator(".qb-podium article")).hasCount(1);
                page.setViewportSize(320,667);
                page.locator(".qb-personal summary").click();
                if(Boolean.TRUE.equals(page.evaluate("() => document.documentElement.scrollWidth > innerWidth")))
                    throw new AssertionError("Leaderboard wider than mobile screen");
                page.locator(".qb-leave").click();
                assertThat(page.locator(".qb-personal h2")).hasText("Join with an alias");
                page.locator("input[aria-label='Leaderboard alias']").fill("ab");
                page.locator(".qb-primary").click();
                assertThat(page.locator(".qb-notice")).containsText("3–20");
                page.locator("input[aria-label='Leaderboard alias']").fill("Tester");
                page.locator(".qb-primary").click();
                assertThat(page.locator(".qb-personal h2")).hasText("Tester");
                assertThat(page.locator("#qa-screen")).isHidden();
            }
        }
    }
}
