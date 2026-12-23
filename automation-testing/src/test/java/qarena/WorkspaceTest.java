package qarena;

import com.microsoft.playwright.*;
import static com.microsoft.playwright.assertions.PlaywrightAssertions.assertThat;
import org.testng.annotations.Test;

public class WorkspaceTest {
    @Test public void draftAndCompletion() {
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
                page.locator(".qw-rules summary").click();
                assertThat(page.locator(".qw-rules ul")).isHidden();
                lab.subtract();
                lab.field("title").fill("Draft in calculator");
                lab.field("steps").fill("Subtract 10 from 5");
                page.navigate("/challenges/login");
                assertThat(lab.field("title")).hasValue("");
                page.navigate("/challenges/calculator");
                assertThat(lab.field("title")).hasValue("Draft in calculator");
                assertThat(lab.field("title")).isDisabled();
                page.evaluate("""
                    () => sessionStorage.setItem("test.reports", JSON.stringify(
                      ["sum","product","fraction","zero"].map(rule=>({
                        rule,title:rule,actual:"Demo",steps:"Demo",priority:"P2",severity:"High"
                      }))))
                    """);
                page.reload();
                page.locator("#qa-screen[hidden] ~ #root:not([inert]) .qw-practice form").waitFor();
                assertThat(lab.count()).hasAttribute("value","4");
                lab.subtract();
                lab.reportDifference();
                assertThat(page.locator("#qw-complete")).containsText("100 XP earned");
                assertThat(page.locator("#qw-complete a:has-text('Next')")).hasAttribute("href","/challenges/cart");
                assertThat(lab.field("title")).hasValue("");
                page.reload();
                assertThat(lab.count()).hasAttribute("value","5");
                assertThat(lab.field("steps")).hasValue("");
            }
        }
    }
}
