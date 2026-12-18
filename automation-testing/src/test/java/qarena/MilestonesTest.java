package qarena;

import com.microsoft.playwright.*;
import org.testng.annotations.Test;
import static com.microsoft.playwright.assertions.PlaywrightAssertions.assertThat;

public class MilestonesTest {
    @Test public void milestonesHaveTheirOwnRoute() {
        try (Playwright pw=Playwright.create()) {
            BrowserType type=switch(System.getProperty("browser","chromium")) {
                case "chromium" -> pw.chromium();
                case "firefox" -> pw.firefox();
                case "webkit" -> pw.webkit();
                default -> throw new IllegalArgumentException("Unknown browser");
            };
            try (Browser browser=type.launch(); BrowserContext ctx=browser.newContext()) {
                String base="http://localhost:5173";
                Page guest=ctx.newPage();
                MemberFixture.install(guest,false);
                guest.navigate(base+"/milestones");
                guest.waitForURL(base+"/login");
                guest.close();
                Page page=ctx.newPage();
                MemberFixture.install(page,true);
                page.addInitScript("""
                    sessionStorage.setItem('test.badges','yes');
                    sessionStorage.setItem('test.reports',JSON.stringify([1,2].map(n=>({
                      id:'calc-'+n,challenge_id:'calculator',title:'Calculator '+n,
                      verified_at:'2026-11-15T10:00:00Z'
                    }))));
                    """);
                page.navigate(base+"/dashboard");
                assertThat(page.locator("main a[href='/milestones']")).isVisible();
                assertThat(page.locator(".qd-stats strong").first()).hasText("40");
                assertThat(page.locator(".qms-grid")).hasCount(0);
                page.locator(".qm-side a[href='/milestones']").click();
                assertThat(page).hasURL(base+"/milestones");
                assertThat(page.locator("main h1")).hasText("Milestones");
                assertThat(page.locator(".qd-stats")).hasCount(0);
                assertThat(page.locator(".qms-path li")).hasCount(5);
                assertThat(page.getByTestId("milestone-xp")).hasText("40 XP earned");
                assertThat(page.locator(".qms-path [aria-current=step] small")).hasText("Current · 40 XP");
                assertThat(page.locator(".qms-path p")).hasText("60 XP to Bug Hunter");
                assertThat(page.locator(".qms-grid article")).hasCount(2);
                page.locator(".qms-head button").nth(1).click();
                assertThat(page.locator(".qms-grid article")).hasCount(1);
                assertThat(page.locator(".qms-grid time")).isVisible();
                page.locator(".qms-head button").nth(2).click();
                assertThat(page.locator(".qms-grid progress")).hasAttribute("value","2");
                page.setViewportSize(320,667);
                page.navigate(base+"/dashboard#milestones");
                page.waitForURL(base+"/milestones");
                assertThat(page.locator(".qms-grid article")).hasCount(2);
                if(Boolean.TRUE.equals(page.evaluate("() => document.documentElement.scrollWidth > innerWidth")))
                    throw new AssertionError("Mobile milestones page overflows");
            }
        }
    }
}
