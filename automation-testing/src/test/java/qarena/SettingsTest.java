package qarena;

import com.microsoft.playwright.*;
import static com.microsoft.playwright.assertions.PlaywrightAssertions.assertThat;
import org.testng.annotations.Test;

public class SettingsTest {
    @Test public void profileSecurityAndPreferences(){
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
                page.navigate("http://localhost:5173/profile");
                page.locator("button:text-is('Edit profile')").click();
                Locator name=page.locator("input[name=display_name]");
                name.fill("Keep these edits");
                page.locator(".qm-side a[href='/dashboard'][aria-label='Dashboard']").click();
                page.locator(".qs-dialog button:text-is('Stay on page')").click();
                assertThat(name).hasValue("Keep these edits");
                page.locator("button:text-is('Discard edits')").click();
                Locator security=page.locator(".qs-sections button").nth(1);
                security.click();
                page.locator("button:text-is('Change password')").click();
                page.locator("input[name=current]").fill("Demo-Wrong-00");
                page.locator("input[name=next]").fill("Demo-New-02");
                page.locator("input[name=confirm]").fill("Demo-Other-03");
                Locator save=page.locator("button:text-is('Update password')");
                Locator note=page.locator(".qs-security form [role=status]");
                save.click();
                assertThat(note).containsText("do not match");
                page.locator("input[name=confirm]").fill("Demo-New-02");
                save.click();
                assertThat(note).containsText("current password");
                page.locator("input[name=current]").fill("Demo-Old-01");
                save.click();
                Locator code=page.locator("input[name=nonce]");
                assertThat(code).isVisible();
                page.setViewportSize(320,667);
                code.fill("111111");
                save.click();
                assertThat(note).containsText("invalid or expired");
                code.fill("123456");
                save.click();
                assertThat(page.locator(".qs-security > [role=status]")).hasText("Password updated.");
                assertThat(page.locator("input[type=password]")).hasCount(0);
                page.locator(".qs-sections button").last().click();
                assertThat(page.locator(".qs-content")).containsText("scores are hidden");
                if(Boolean.TRUE.equals(page.evaluate("() => document.documentElement.scrollWidth > innerWidth")))
                    throw new AssertionError("Mobile settings overflow");
                page.evaluate("() => sessionStorage.setItem('test.provider','google')");
                page.reload();
                security.click();
                assertThat(page.locator(".qs-security")).containsText("Google Account security");
                assertThat(page.locator("button:text-is('Change password')")).hasCount(0);
            }
        }
    }
}
