package qarena;

import com.microsoft.playwright.*;
import com.microsoft.playwright.options.AriaRole;

final class LabPage {
    private final Page page;
    LabPage(Page page) { this.page = page; }

    void open(String slug) {
        MemberFixture.install(page, true);
        page.navigate("/challenges/" + slug);
        waitForWorkspace();
    }
    private void waitForWorkspace() {
        // A reload can restore progress before the loading screen releases the inputs.
        page.locator("#qa-screen[hidden] ~ #root:not([inert]) main form").first().waitFor();
    }
    Locator field(String name) { return page.locator("[name='" + name + "']"); }
    Locator result() { return page.locator("form [role=status]"); }
    Locator count() { return page.locator("progress[aria-label='Defects found']"); }
    Locator feedback() { return page.locator("section:has([name=steps]) > p[role=status]"); }
    void click(String label) {
        page.getByRole(AriaRole.BUTTON, new Page.GetByRoleOptions().setName(label).setExact(true)).click();
    }
    void subtract() {
        waitForWorkspace();
        field("left").fill("5");
        field("right").fill("10");
        page.locator("input[aria-label='Subtract'] + span").click();
        click("Calculate");
    }
    void reportDifference() {
        field("title").fill("Subtraction drops the negative sign");
        page.locator(".qw-report textarea[name=description]").fill("Negative results are incorrectly displayed as positive.");
        field("conditions").fill("Calculator reset");
        field("module").selectOption("Calculation");
        field("environment").selectOption("Desktop");
        field("severity").selectOption("High");
        field("priority").selectOption("P2 · High");
        field("steps").fill("Enter 5 and 10, choose Subtract and click Calculate. Expected 5 - 10 = -5 but got 5.");
        field("expected").selectOption("difference");
        click("Submit report");
    }
}
