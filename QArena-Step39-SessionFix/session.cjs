const fs = require('node:fs')
const file = 'automation-testing/src/test/java/qarena/AccessTest.java'
const raw = fs.readFileSync(file,'utf8')
const source = raw.replaceAll('\r\n','\n')
if(source.includes('private static void expectMemberDashboard(')){
  console.log('Session checks already installed.')
  process.exit(0)
}
const pattern = /                assertThat\(page\).hasURL\(base\+"\/dashboard"\);\s+for\s*\(String path : new String\[\]\{"\/","\/login","\/register"\}\)\s*\{\s*page.navigate\(base\+path\);\s*assertThat\(page\).hasURL\(base\+"\/dashboard"\);\s*\}/
if (!pattern.test(source) || !source.includes('public class AccessTest {') || !source.includes('test.session')) throw Error('Expected Step 39.1 AccessTest.java. No changes written.')
const helper = `
    // A URL change can precede the lazy dashboard render and the end of the loader.
    private static void expectMemberDashboard(Page page, String base, String visit) {
        try {
            if (!Boolean.TRUE.equals(page.evaluate("() => sessionStorage.getItem('test.session') === 'yes'"))) {
                throw new AssertionError("Mock login did not persist in this tab");
            }
            page.waitForURL(base + "/dashboard", new Page.WaitForURLOptions().setTimeout(15000));
            assertThat(page).hasURL(base + "/dashboard");
            Locator heading = page.locator("#qa-screen[hidden] ~ #root:not([inert]) main h1");
            heading.waitFor(new Locator.WaitForOptions().setTimeout(15000));
            assertThat(heading).hasText("Tester");
            assertThat(page).hasURL(base + "/dashboard");
        } catch (RuntimeException | AssertionError cause) {
            String details;
            try {
                details = String.valueOf(page.evaluate("() => JSON.stringify({path:location.pathname,member:sessionStorage.getItem('test.session')==='yes',loader:!!document.querySelector('#qa-screen:not([hidden])'),loginForm:!!document.querySelector('input[autocomplete=current-password]'),alert:!!document.querySelector('[role=alert]')})"));
            } catch (RuntimeException ignored) {
                details = "Page state unavailable";
            }
            throw new AssertionError("Signed-in dashboard check failed after " + visit + " | " + details, cause);
        }
    }
`
const result = source.replace(pattern,`                expectMemberDashboard(page, base, "submitting login");
                for (String path : new String[]{"/","/login","/register"}) {
                    page.navigate(base + path);
                    expectMemberDashboard(page, base, "opening " + path);
                }`).replace('public class AccessTest {','public class AccessTest {'+helper)
fs.writeFileSync(file, raw.includes('\r\n') ? result.replaceAll('\n','\r\n') : result)
console.log('Updated AccessTest.java only. All signed-in redirect checks remain active.')
