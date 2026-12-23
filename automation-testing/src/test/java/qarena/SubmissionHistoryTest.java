package qarena;

import com.microsoft.playwright.*;
import static com.microsoft.playwright.assertions.PlaywrightAssertions.assertThat;
import org.testng.annotations.Test;

public class SubmissionHistoryTest {
    @Test public void submissionHistoryKeepsRejectedAttemptsSeparate() {
        try (Playwright pw=Playwright.create()) {
            BrowserType type=switch(System.getProperty("browser","chromium")) {
                case "chromium" -> pw.chromium();
                case "firefox" -> pw.firefox();
                case "webkit" -> pw.webkit();
                default -> throw new IllegalArgumentException("Unknown browser");
            };
            try (Browser browser=type.launch(); BrowserContext ctx=browser.newContext(
                    new Browser.NewContextOptions().setBaseURL("http://localhost:5173").setViewportSize(1280,800))) {
                Page page=ctx.newPage();
                LabPage lab = new LabPage(page);
                lab.open("calculator");
                lab.subtract();
                lab.reportDifference();
                assertThat(page.locator(".qw-report [data-result]")).hasText("Accepted");
                lab.reportDifference();
                assertThat(page.locator(".qw-report [data-result]")).hasText("Duplicate");
                lab.field("expected").selectOption("zero");
                lab.click("Submit report");
                assertThat(page.locator(".qw-report [data-result]")).hasText("Rejected");
                assertThat(lab.count()).hasAttribute("value","1");
                assertThat(lab.field("conditions")).hasValue("Calculator reset");
                page.locator(".qw-report a[href='/reports?attempts=1']").click();
                assertThat(page.locator(".log48 details")).hasCount(3);
                page.locator(".log48 select").selectOption("Rejected");
                assertThat(page.locator(".log48 details")).hasCount(1);
                page.locator(".log48 summary").click();
                assertThat(page.locator(".log48 details")).containsText("QA-1003");
                assertThat(page.locator(".log48 details")).containsText("Calculator reset");
            }
        }
    }
}
