package qarena;

import com.microsoft.playwright.*;
import static com.microsoft.playwright.assertions.PlaywrightAssertions.assertThat;
import org.testng.annotations.Test;

public class ReportRefinementTest {
    @Test public void inlineValidationAndCompletionLayout() {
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
                page.evaluate("""
                    () => sessionStorage.setItem("test.reports",JSON.stringify(
                      ["sum","product","fraction","zero"].map(rule=>({
                        rule,title:rule,actual:"Demo",steps:"Demo",priority:"P2",severity:"High"
                      }))))
                    """);
                page.reload();
                assertThat(lab.count()).hasAttribute("value","4");
                lab.subtract();
                lab.click("Submit report");
                assertThat(lab.field("title")).isFocused();
                assertThat(page.locator(".qw-fields [aria-invalid=true]")).hasCount(9);
                lab.field("title").fill("     ");
                assertThat(page.locator("#qw-hint-title")).containsText("Enter a defect title.");
                lab.field("title").fill("Test");
                assertThat(page.locator("#qw-hint-title")).containsText("at least 5");
                lab.field("title").fill("Error");
                assertThat(lab.field("title")).hasAttribute("aria-invalid","false");
                Locator description=page.locator(".qw-report textarea[name=description]");
                description.fill("123456789");
                assertThat(page.locator("#qw-hint-description")).containsText("at least 10");
                description.fill("a".repeat(800));
                assertThat(page.locator("#qw-hint-description")).containsText("800 / 800");
                lab.field("steps").fill("Enter value");
                assertThat(page.locator("#qw-hint-steps")).containsText("at least 12");
                if (page.evaluate("() => sessionStorage.getItem('test.attempts')")!=null)
                    throw new AssertionError("Invalid draft created a submission");
                lab.reportDifference();
                Locator card=page.locator("#qw-complete");
                assertThat(card).containsText("100 XP earned");
                assertThat(card.locator(".qw-ticket")).containsText("Accepted");
                assertThat(card.locator(".qw-next")).hasAttribute("href","/challenges/cart");
                for(int width:new int[]{1280,941,920,919,768,390,320}){
                    page.setViewportSize(width,800);
                    try {
                        page.waitForFunction("""
                            w => window.innerWidth === w &&
                              !!document.querySelector('.qw-drawer') ===
                                window.matchMedia('(max-width: 919px)').matches
                            """, width);
                    } catch (com.microsoft.playwright.TimeoutError timeout) {
                        throw new AssertionError("Report drawer did not match media query at requested width "+width, timeout);
                    }
                    if (width <= 919) assertThat(page.locator(".qw-drawer")).hasCount(1);
                    if (width >= 941) assertThat(page.locator(".qw-drawer")).hasCount(0);
                    if (width == 320) {
                        if (Boolean.TRUE.equals(page.evaluate(
                            "() => document.documentElement.scrollWidth > document.documentElement.clientWidth")))
                            throw new AssertionError("Horizontal overflow at 320px");
                    }
                    Boolean valid=(Boolean)card.evaluate("""
                        root => {
                          const box=root.getBoundingClientRect();
                          const parts=[...root.querySelectorAll('h2,p,a')].map(el=>el.getBoundingClientRect());
                          return parts.length===4 && parts.every((a,i)=>
                            a.width>0 && a.height>0 && a.left>=box.left && a.right<=box.right &&
                            a.top>=box.top && a.bottom<=box.bottom &&
                            parts.slice(i+1).every(b=>a.right<=b.left || b.right<=a.left ||
                              a.bottom<=b.top || b.bottom<=a.top));
                        }
                        """);
                    if(!valid) throw new AssertionError("Clipped or overlapping completion card at "+width);
                }
                card.locator(".qw-next").click();
                assertThat(page).hasURL("http://localhost:5173/challenges/cart");
            }
        }
    }
}
