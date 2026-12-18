const fs=require('node:fs')
const landing='frontend/src/components/landing/'
const files=['frontend/src/pages/Profile.tsx',landing+'WebsiteSupport.tsx',landing+'website-support.css','automation-testing/src/test/java/qarena/AccessTest.java']
const raw=files.map(file=>fs.readFileSync(file,'utf8'))
let [profile,support,css,test]=raw.map(s=>s.replaceAll('\r\n','\n'))
function check(ok,where){if(!ok)throw Error('Expected Step 38 in '+where+'. Nothing changed.')}
check(fs.readFileSync('frontend/src/pages/Home.tsx','utf8').includes('<WebsiteSupport'),'Home.tsx')
check(fs.readFileSync(landing+'publicSupport.ts','utf8').includes('qarenatest@gmail.com'),'publicSupport.ts')
if(!support.includes('account = false')){
 support=support.replace('const address = (import.meta.env.VITE_SUPPORT_EMAIL || publicSupportEmail).trim()',`const configured = import.meta.env.VITE_SUPPORT_EMAIL?.trim()
const address = configured && /^[a-z0-9._+-]+@[a-z0-9.-]+\\.[a-z]{2,}$/i.test(configured) ? configured : publicSupportEmail`)
 .replace('function WebsiteSupport()', 'function WebsiteSupport({account = false}: {account?: boolean})')
 .replace('encodeURIComponent(subject)', 'encodeURIComponent(account ? "QArena account support" : subject)')
 .replace('className="qa-support"', 'tabIndex={-1} className={account ? "qa-support qa-account-support" : "qa-support"}')
 .replace('>Found a problem with QArena?</h2>', '>{account ? "Need help with your account?" : "Found a problem with QArena?"}</h2>')
 .replace('<p>Tell us which page you were on and what went wrong. For bugs inside a practice challenge, use the report form in that lab.</p>',`<p>{account ? "Tell us what happened and which device you used. Leave out passwords, verification codes and personal details." : "Tell us which page you were on and what went wrong. For bugs inside a practice challenge, use the report form in that lab."}</p>`)
}
if(!profile.includes('qa-account-help')){
 profile='import WebsiteSupport from "@/components/landing/WebsiteSupport"\nimport { CircleHelp } from "lucide-react"\n'+profile
 profile=profile.replace('        <AccountLogout disabled={busy}/>',`        <button id="qa-account-help" type="button" aria-controls="support"
          onClick={()=>{
            const panel = document.getElementById("support")
            panel?.focus({preventScroll:true})
            panel?.scrollIntoView({block:"start",behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth"})
          }}
          className={button+" inline-flex min-h-11 items-center gap-2 text-violet-200 hover:bg-violet-400/10"}>
          <CircleHelp size={16} aria-hidden="true"/>Support
        </button>
        <AccountLogout disabled={busy}/>`)
 .replace('    </div>\n  </main>', '    </div>\n    <WebsiteSupport account />\n  </main>')
 .replace('if (failed) return <div role="alert" className="mx-auto max-w-xl space-y-5 p-10">','if (failed) return <main className="mx-auto max-w-5xl space-y-5 px-5 py-10 text-white">')
 .replace('<p>Could not load your profile. Check the Part 19 SQL and open your dashboard once to create your profile.</p>','<p role="alert">We couldn’t load your profile. Try again or contact support below.</p>')
 .replace('    <AccountLogout />\n  </div>', '    <AccountLogout />\n    <WebsiteSupport account />\n  </main>')
}
if(!css.includes('.qa-account-support')) css+=`
.qa-support.qa-account-support { background:transparent; padding:0; }
.qa-account-support .qa-support-panel { padding:clamp(1.25rem,3vw,2rem); border-radius:1rem; }
.qa-account-support .qa-support-panel > div { min-width:0; }
.qa-account-support h2 { font-size:1.35rem; }
.qa-account-support:focus-visible { outline:2px solid #a78bfa; outline-offset:4px; border-radius:1rem; }
@media (max-width: 480px) {
  .qa-account-support .qa-email-action { width:100%; }
}
`
if(!test.includes('String supportLink =')){
 test=test.replace('                assertThat(page.locator("#support")).isVisible();',`                assertThat(page.locator("#support")).isVisible();
                String supportLink = "#support .qa-email-action[href^='mailto:qarenatest@gmail.com']";
                assertThat(page.locator(supportLink)).isVisible();`)
 .replace('                displayName.fill("Unsaved");',`                displayName.fill("Unsaved");
                page.locator("#qa-account-help").click();
                assertThat(page.locator("#support")).isFocused();
                assertThat(page.locator(supportLink)).isVisible();
                assertThat(page.locator("#support button[aria-label='Copy support email address']")).isVisible();
                assertThat(displayName).hasValue("Unsaved");`)
 .replace('                assertThat(page.locator("main form")).hasCount(0);','                assertThat(page.locator("main form")).hasCount(0);\n                assertThat(page.locator("#qa-account-help")).isVisible();')
}
check(profile.split('<WebsiteSupport account />').length===3&&profile.includes('qa-account-help')&&profile.includes('function AccountLogout('),'Profile.tsx')
check(support.includes('account = false')&&support.includes('qa-account-support')&&support.includes('QArena account support'),'WebsiteSupport.tsx')
check(test.includes('String supportLink =')&&test.includes('#qa-account-help')&&test.includes('hasValue("Unsaved")'),'AccessTest.java')
// Locate the control through its label, independently of browser autofill hints.
profile=profile.replace(/Display name<input ref=\{nameField\}([^>]*)>/, (tag,attrs)=>{
 const name=/\bname=/.test(attrs)?'':' name="display_name"'
 const hint=/\bautoComplete=/.test(attrs)?'':' autoComplete="nickname"'
 return tag.replace('ref={nameField}', 'ref={nameField}'+name+hint)
})
test=test.replace('Locator displayName = page.locator("input[autocomplete=nickname]");',
  'Locator displayName = page.locator("main form").getByLabel("Display name");\n                assertThat(displayName).isVisible();')
test=test.replaceAll('page.locator("main button:text-is(\'Edit profile\')").click();',
  'page.locator("#qa-screen[hidden] ~ #root:not([inert]) main button:text-is(\'Edit profile\')").click();')
check(profile.includes('Display name<input ref={nameField}') && profile.includes('autoComplete="nickname"'),'profile input')
check(test.includes('getByLabel("Display name")') && test.includes('assertThat(displayName).isVisible()') && !test.includes('input[autocomplete=nickname]'),'display name test')
;[profile,support,css,test].forEach((s,i)=>{
 const out=raw[i].includes('\r\n')?s.replaceAll('\n','\r\n'):s
 if(out!==raw[i])fs.writeFileSync(files[i],out)
})
console.log('Step 39.1 ready. Support and the Display name test fix are installed.')
