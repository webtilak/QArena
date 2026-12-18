package qarena;

import com.microsoft.playwright.*;
import static com.microsoft.playwright.assertions.PlaywrightAssertions.assertThat;
import io.qameta.allure.Allure;
import org.testng.annotations.*;
import java.io.ByteArrayInputStream;
import java.nio.file.*;
import java.util.function.Consumer;
import java.util.regex.Pattern;

public class ArenaTest {
    private Playwright engine;
    private Browser browser;
    private final String name = System.getProperty("browser", "chromium");

    @BeforeClass
    public void launch() {
        engine = Playwright.create();
        BrowserType type = switch (name) {
            case "chromium" -> engine.chromium();
            case "firefox" -> engine.firefox();
            case "webkit" -> engine.webkit();
            default -> throw new IllegalArgumentException("Use chromium, firefox or webkit");
        };
        browser = type.launch(new BrowserType.LaunchOptions()
                .setHeadless(Boolean.parseBoolean(System.getProperty("headless", "true"))));
    }

    @AfterClass(alwaysRun = true)
    public void close() {
        try {
            if (browser != null)
                browser.close();
        } finally {
            if (engine != null)
                engine.close();
        }
    }

    // Capture evidence while the test is active, before discarding its guest
    // session.
    private void guest(Consumer<Page> test) {
        try (BrowserContext context = browser.newContext(new Browser.NewContextOptions()
                .setBaseURL("http://localhost:5173"))) {
            Page page = context.newPage();
            MemberFixture.install(page, false);
            page.setDefaultTimeout(10000);
            try {
                test.accept(page);
            } catch (AssertionError | RuntimeException failure) {
                try {
                    Path dir = Files.createDirectories(Path.of("target", "screenshots"));
                    Path file = Files.createTempFile(dir, name + "-", ".png");
                    byte[] png = page.screenshot(new Page.ScreenshotOptions().setPath(file).setFullPage(true));
                    Allure.addAttachment("Failure in " + name, "image/png", new ByteArrayInputStream(png), ".png");
                } catch (Exception captureError) {
                    failure.addSuppressed(captureError);
                }
                throw failure;
            }
        }
    }

    @Test
    public void guestProfileRedirect() {
        guest(page -> {
            page.navigate("/profile");
            assertThat(page).hasURL(Pattern.compile("/login([?#].*)?$"));
        });
    }

    @Test
    public void demoLoginAndReset() {
        guest(page -> {
            LabPage lab = new LabPage(page);
            lab.open("login");
            lab.field("email").fill("tester@example.com");
            lab.field("password").fill("Demo1234");
            lab.click("Test Login");
            assertThat(lab.result()).hasText("Login successful");
            lab.click("Reset");
            assertThat(lab.field("email")).hasValue("");
            assertThat(lab.field("password")).hasValue("");
            assertThat(lab.result()).hasText("");
        });
    }

    @Test
    public void registrationLengthBoundary() {
        guest(page -> {
            LabPage lab = new LabPage(page);
            lab.open("registration");
            lab.field("password").fill("Demo123");
            lab.field("confirm").fill("Demo123");
            lab.click("Test Registration");
            assertThat(lab.result()).hasText("Use at least 8 characters");
            lab.click("Reset");
            lab.click("Test Registration");
            assertThat(lab.result()).hasText("Registration successful (simulation)");
        });
    }

    @Test
    public void calculatorRejectsDecimal() {
        guest(page -> {
            LabPage lab = new LabPage(page);
            lab.open("calculator");
            lab.field("left").fill("1.5");
            lab.click("Calculate");
            assertThat(lab.result()).hasText("Enter two whole numbers from −999 to 999.");
            lab.click("Reset");
            lab.click("Calculate");
            assertThat(lab.result()).hasText("12 + 3 = 15");
        });
    }

    @Test
    public void seededSubtractionDefectAwardsOnce() {
        guest(page -> {
            LabPage lab = new LabPage(page);
            lab.open("calculator");
            assertThat(lab.count()).hasAttribute("value", "0");
            lab.subtract();
            // QArena deliberately simulates this bug. Correct arithmetic would produce -5.
            assertThat(lab.result()).hasText("5 − 10 = 5");
            lab.reportDifference();
            assertThat(lab.feedback()).hasText("Saved to your account · 20 XP in this challenge.");
            lab.reportDifference();
            assertThat(lab.feedback()).hasText("Already reported. No extra XP.");
            page.reload();
            assertThat(lab.count()).hasAttribute("value", "1");
            assertThat(page.getByText("20 / 100 XP")).isVisible();
        });
    }

    @Test
    public void notebookBill() {
        guest(page -> {
            LabPage lab = new LabPage(page);
            lab.open("cart");
            lab.click("Add Notebook");
            lab.click("Test checkout");
            assertThat(lab.result()).containsText("GST ₹5.00 · Delivery ₹50.00 · Total ₹155.00");
        });
    }

    @Test
    public void seededExamNavigationDefect() {
        guest(page -> {
            LabPage lab = new LabPage(page);
            lab.open("exam");
            lab.click("Start exam");
            lab.click("Next");
            assertThat(page.locator("button[aria-pressed=true]")).hasText("Q2");
            lab.click("Next");
            // The practice app deliberately skips Q3.
            assertThat(page.locator("button[aria-pressed=true]")).hasText("Q4");
            lab.click("Capture observation");
            assertThat(lab.result()).containsText("Next moved from Q2 to Q4.");
        });
    }
}
