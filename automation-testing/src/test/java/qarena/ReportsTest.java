package qarena;

import com.microsoft.playwright.*;
import org.testng.annotations.Test;
import static com.microsoft.playwright.assertions.PlaywrightAssertions.assertThat;

public class ReportsTest {
    @Test public void reportHistory() {
        try (Playwright pw=Playwright.create()) {
            BrowserType type=switch(System.getProperty("browser","chromium")) {
                case "chromium" -> pw.chromium();
                case "firefox" -> pw.firefox();
                case "webkit" -> pw.webkit();
                default -> throw new IllegalArgumentException("Unknown browser");
            };
            try (Browser browser=type.launch(); BrowserContext context=browser.newContext()) {
                String base="http://localhost:5173";
                Page guest=context.newPage();
                MemberFixture.install(guest,false);
                guest.navigate(base+"/reports");
                guest.waitForURL(base+"/login");
                assertThat(guest.locator(".qr")).hasCount(0);
                guest.close();

                Page page=context.newPage();
                MemberFixture.install(page,true);
                page.navigate(base+"/reports");
                assertThat(page.locator(".qr h2")).hasText("No reports yet");
                page.evaluate("""
                    () => sessionStorage.setItem('test.reports',JSON.stringify(Array.from({length:12},(_,i)=>({
                      id:String(10000000+i)+'-abcd-4000-8000-000000000000',title:'Case '+i,
                      challenge_id:'calculator',rule:'zero',actual:'Infinity',steps:'Divide by zero',
                      severity:i===0?'Critical':'High',priority:i===0?'P1':'P2',
                      verified_at:new Date(Date.UTC(2026,10,15-i)).toISOString(),
                      created_at:new Date(Date.UTC(2026,10,15-i)).toISOString()
                    }))))
                    """);
                page.navigate(base+"/dashboard");
                assertThat(page.locator(".qd-report")).hasCount(5);
                page.locator(".qd-report").first().click();
                assertThat(page.locator(".qr-detail[open] h2")).hasText("Case 0");
                assertThat(page.locator(".qr-detail")).containsText("Show an error for division by zero");
                page.keyboard().press("Escape");
                assertThat(page.locator(".qr-detail")).hasCount(0);
                page.navigate(base+"/dashboard");
                page.locator("main a[href='/reports']").click();
                assertThat(page).hasURL(base+"/reports");
                Locator rows=page.locator(".qr tbody tr");
                assertThat(rows).hasCount(10);
                page.locator(".qr button:text-is('Next')").click();
                assertThat(rows).hasCount(2);
                page.locator(".qr input[type=search]").fill("case 0");
                assertThat(rows).hasCount(1);
                page.locator(".qr select").nth(1).selectOption("High");
                assertThat(rows).hasCount(0);
                page.locator(".qr button:text-is('Clear filters')").click();
                assertThat(rows).hasCount(10);
                assertThat(page.locator(".qr-export")).containsText("(12)");
                page.setViewportSize(320,667);
                rows.first().locator("button").click();
                assertThat(page.locator(".qr-detail[open]")).isVisible();
                page.locator("button[aria-label='Close report']").click();
                if (Boolean.TRUE.equals(page.evaluate("() => document.documentElement.scrollWidth > innerWidth")))
                    throw new AssertionError("Report list wider than mobile viewport");
            }
        }
    }
}
