package qarena;

import com.microsoft.playwright.*;
import static com.microsoft.playwright.assertions.PlaywrightAssertions.assertThat;
import org.testng.annotations.Test;

public class ChallengesTest {
    @Test public void progressAndCombinedFilters() {
        try (Playwright pw=Playwright.create()) {
            BrowserType type=switch(System.getProperty("browser","chromium")) {
                case "chromium" -> pw.chromium();
                case "firefox" -> pw.firefox();
                case "webkit" -> pw.webkit();
                default -> throw new IllegalArgumentException("Unknown browser");
            };
            try (Browser browser=type.launch(); BrowserContext ctx=browser.newContext()) {
                Page page=ctx.newPage();
                String base="http://localhost:5173";
                MemberFixture.install(page,true);
                page.addInitScript("""
                    sessionStorage.setItem('test.reports',JSON.stringify(Array.from({length:7},(_,i)=>({
                      id:'challenge-'+i,challenge_id:i<5?'login':'calculator',title:'Report '+i,
                      verified_at:new Date(Date.UTC(2026,10,1+i)).toISOString()
                    }))));
                    """);
                page.navigate(base+"/challenges");
                assertThat(page.locator(".qc-feature a")).hasAttribute("href","/challenges/calculator");
                Locator cards=page.locator(".qc-grid article");
                assertThat(cards).hasCount(5);
                assertThat(page.locator("[data-lab=login] a")).hasText("Review Challenge");
                assertThat(page.locator("[data-lab=exam] a")).hasText("Start Challenge");
                Locator calc=page.locator("[data-lab=calculator]");
                assertThat(calc).containsText("40/100 XP");
                assertThat(calc).containsText("60 XP remaining");
                assertThat(calc.locator("progress")).hasAttribute("value","2");
                page.locator("select[aria-label='Progress status']").selectOption("In progress");
                page.locator("select[aria-label='Category']").selectOption("Logic Testing");
                page.locator(".difficulty-filters button:text-is('Easy')").click();
                page.locator("input[type=search]").fill(" CALC ");
                assertThat(cards).hasCount(1);
                assertThat(calc.locator("a")).hasText("Resume Challenge");
                page.locator(".difficulty-filters button:text-is('Hard')").click();
                assertThat(cards).hasCount(0);
                page.locator("button:text-is('Clear Filters')").click();
                assertThat(cards).hasCount(5);
                for(int width:new int[]{320,375,768,1024,1280}){
                    page.setViewportSize(width,720);
                    if(Boolean.TRUE.equals(page.evaluate("() => document.documentElement.scrollWidth > innerWidth")))
                        throw new AssertionError("Challenge list overflow at "+width);
                }
                calc.locator("a").click();
                assertThat(page).hasURL(base+"/challenges/calculator");
            }
        }
    }
}
