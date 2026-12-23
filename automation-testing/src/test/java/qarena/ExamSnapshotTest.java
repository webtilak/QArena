package qarena;

import com.microsoft.playwright.*;
import static com.microsoft.playwright.assertions.PlaywrightAssertions.assertThat;
import org.testng.annotations.Test;

public class ExamSnapshotTest {
    @Test public void earlierObservationAndFinalCounts() {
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
                LabPage lab=new LabPage(page);
                lab.open("exam");
                lab.click("Capture observation");
                assertThat(lab.result()).containsText("Start the exam");
                lab.click("Start exam");
                lab.click("Q4");
                lab.click("1. Regression");
                lab.click("Clear answer");
                Locator preview=page.getByTestId("exam-event");
                assertThat(preview).containsText("Q4 Regression");
                lab.click("Q3");
                lab.click("Mark for review");
                page.locator(".qw-practice select").selectOption("clear");
                assertThat(preview).containsText("Earlier observation");
                lab.click("Capture observation");
                assertThat(lab.result()).containsText("Clear answer left Q4 answered.");
                assertThat(page.locator(".qw-report .q50-event")).containsText("Q4 Regression");
                lab.click("Submit exam");
                assertThat(page.getByTestId("exam-counts")).hasText("1 correct · 0 incorrect · 4 skipped");
                lab.click("Reset");
                assertThat(preview).hasCount(0);
                assertThat(page.getByTestId("exam-counts")).hasCount(0);
            }
        }
    }

    @Test public void examCompletionBonus() {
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
                LabPage lab=new LabPage(page);
                lab.open("exam");
                page.evaluate("""
                    () => sessionStorage.setItem("test.reports",JSON.stringify(
                      ["next","save","clear","flag","restore","blank","marks"].map(rule=>({
                        rule,title:rule,actual:"Exam",steps:"Demo",priority:"P2",severity:"High"
                      }))))
                    """);
                page.reload();
                assertThat(page.locator("#qw-complete .q50-total")).containsText("7 × 50 XP + 50 XP completion bonus = 400 XP");
                lab.click("Practice again");
                assertThat(lab.count()).hasAttribute("value","7");
                lab.click("View reports");
                assertThat(page.locator(".qw-history")).isFocused();
            }
        }
    }

    @Test public void calculatorDuplicateReceipt() {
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
                LabPage lab=new LabPage(page);
                lab.open("calculator");
                assertThat(lab.count()).hasAttribute("value","0");
                lab.subtract();
                assertThat(lab.result()).hasText("5 − 10 = 5");
                lab.reportDifference();
                Locator reward=page.getByTestId("ticket-reward");
                Locator outcome=page.locator(".qw-report [data-result]");
                assertThat(outcome).hasText("Accepted");
                assertThat(lab.feedback()).hasText("Saved to your account · 20 XP in this challenge.");
                assertThat(reward).hasText("+20 XP for this report");
                assertThat(lab.count()).hasAttribute("value","1");

                lab.reportDifference();
                assertThat(outcome).hasText("Duplicate");
                assertThat(lab.feedback()).hasText("Already reported. No extra XP.");
                assertThat(reward).hasText("0 XP for this attempt");
                assertThat(lab.count()).hasAttribute("value","1");
                page.reload();
                assertThat(lab.count()).hasAttribute("value","1");
                assertThat(page.getByText("20 / 100 XP")).isVisible();
            }
        }
    }
}
