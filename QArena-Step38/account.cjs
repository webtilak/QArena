const fs=require('node:fs')
const paths=['frontend/src/features/Analytics.tsx','frontend/src/pages/AccountPages.tsx','frontend/src/pages/Profile.tsx','automation-testing/src/test/java/qarena/AccessTest.java','automation-testing/src/test/java/qarena/MemberFixture.java']
const raw=paths.map(f=>fs.readFileSync(f,'utf8'))
let [dash,account,profile,test,fixture]=raw.map(s=>s.replaceAll('\r\n','\n'))
function check(ok,msg){ if(!ok)throw Error(msg+'. No changes written.') }
check(fs.readFileSync('frontend/src/features/useAccount.ts','utf8').includes('LogoutIntent'),'Step 37.2 is required')
if(!profile.includes('function AccountLogout(')){
 dash=dash.replace('Flame, LogOut, RefreshCw','Flame, RefreshCw').replace('logout: () => void; ','').replace('email,logout,children','email,children').replace(/^.*(?:>Edit profile<|onClick=\{logout\}).*\n/gm,'')
 account=account.replace('useContext, useEffect','useEffect').replace('LogoutIntent, useAccount','useAccount')
 .replace(/^.*(?:const \[logoutError|\{logoutError &&).*\n/gm,'')
 .replace(/  const markLogout = useContext\(LogoutIntent\)[\s\S]*?  return <Analytics/,'  return <Analytics').replace(' logout={logout}','')
 profile=profile.replace('import { useEffect, useState','import { useContext, useEffect, useRef, useState')
 .replace('ArrowLeft, Camera','ArrowLeft, Camera, LogOut, Pencil')
 .replace('import { useAccount }','import { LogoutIntent, useAccount }')
 .replace('export default function Profile()',`function AccountLogout({disabled = false}: {disabled?:boolean}) {
  const markLogout = useContext(LogoutIntent)
  const [pending,setPending] = useState(false)
  const [failed,setFailed] = useState(false)
  async function logout() {
    if (!supabase || pending || disabled) return
    setPending(true)
    setFailed(false)
    markLogout(true)
    try {
      const {error} = await supabase.auth.signOut({scope:"local"})
      if (error) throw error
    } catch {
      markLogout(false)
      setPending(false)
      setFailed(true)
    }
  }
  return <div>
    <button type="button" disabled={disabled || pending} onClick={logout}
      className={button+" inline-flex min-h-11 items-center gap-2 text-rose-300 hover:bg-rose-400/10"}>
      <LogOut size={16} aria-hidden="true"/>{pending ? "Logging out…" : "Log out"}
    </button>
    {failed && <p role="alert" className="mt-2 text-sm text-rose-300">Could not log out. Please retry.</p>}
  </div>
}

export default function Profile()`)
 .replace('>Retry</button>','>Retry</button>\n    <AccountLogout />')
 .replace('  const level = levelFor(data.xp)',`  const [editing,setEditing] = useState(false)
  const nameField = useRef<HTMLInputElement>(null)
  const editButton = useRef<HTMLButtonElement>(null)
  useEffect(()=>{
    if (editing) nameField.current?.focus()
  },[editing])
  function finishEdit() {
    setEditing(false)
    window.requestAnimationFrame(()=>editButton.current?.focus())
  }
  const level = levelFor(data.xp)`)
 .replace('setSaved(info);setDraft(info);notify("Profile saved.")','setSaved(info);setDraft(info);finishEdit();notify("Profile saved.")')
 .replace('    <h1 className="font-heading text-4xl font-bold">My profile</h1>',`    <div className="flex flex-wrap items-center justify-between gap-4">
      <h1 className="font-heading text-4xl font-bold">My account</h1>
      <div className="flex flex-wrap items-start gap-3">
        {!editing && <button ref={editButton} type="button" onClick={()=>{notify("");setEditing(true)}}
          className={button+" inline-flex min-h-11 items-center gap-2 bg-violet-600 font-semibold hover:bg-violet-500"}>
          <Pencil size={16} aria-hidden="true"/>Edit profile
        </button>}
        <AccountLogout disabled={busy}/>
      </div>
    </div>
    {!editing && message && <p role="status" className="text-sm text-violet-200">{message}</p>}`)
 .replace('      <form className={panel+" min-w-0"} onSubmit={save}>','      {editing ? <form className={panel+" min-w-0 max-lg:order-first"} onSubmit={save}>')
 .replace('>Account settings</h2>','>Edit profile</h2>')
 .replace('Display name<input required','Display name<input ref={nameField} required')
 .replace('setDraft(saved);notify("")','setDraft(saved);notify("");finishEdit()')
 .replace('      </form>',`      </form> : <section className={panel+" self-start"}>
        <h2 className="text-lg font-semibold">Account details</h2>
        <dl className="mt-5 space-y-5 text-sm">
          <div><dt className="text-zinc-400">Display name</dt><dd className="mt-1 wrap-anywhere">{saved.display_name}</dd></div>
          {(["github","linkedin"] as const).map(k=><div key={k}>
            <dt className="text-zinc-400">{k==="github" ? "GitHub" : "LinkedIn"}</dt>
            <dd className="mt-1 wrap-anywhere">{saved[k] || "Not added"}</dd>
          </div>)}
        </dl>
        <Link className="mt-6 inline-block text-sm text-violet-300" to="/leaderboard">Manage leaderboard visibility →</Link>
      </section>}`)
}
if(!fixture.includes('Profile editor fixture')){
 fixture=fixture
 .replace("                const data = table==='challenges'",`                // Profile editor fixture
                const data = table==='challenges'`)
 .replace('async maybeSingle(){',`async single(){return {data:{display_name:'Tester',bio:'',avatar:'',github:'',linkedin:''}}},
                  async maybeSingle(){`)
 .replace("if(name!=='qa_submit'", "if(name==='qa_sync_badges' && active())return {error:null};\n                if(name!=='qa_submit'")
}
if(!test.includes('Locator accountLink =')){
 test=test.replace('                // Wait for the dashboard to be ready before clicking its logout button.',`                Locator accountLink = page.locator("nav a[href='/profile']:visible");
                assertThat(page.locator("main h1")).hasText("Tester");
                assertThat(page.locator("main").getByText("Edit profile")).hasCount(0);
                assertThat(page.locator("main").getByText("Log out")).hasCount(0);
                accountLink.click();
                assertThat(page).hasURL(base+"/profile");
                assertThat(page.locator("main h1")).hasText("My account");
                assertThat(page.locator("main form")).hasCount(0);
                page.setViewportSize(375, 667);
                page.locator("main button:text-is('Edit profile')").click();
                Locator displayName = page.locator("input[autocomplete=nickname]");
                assertThat(displayName).hasValue("Tester");
                displayName.fill("Unsaved");
                page.getByText("Discard edits").click();
                page.locator("main button:text-is('Edit profile')").click();
                assertThat(displayName).hasValue("Tester");
                page.getByText("Discard edits").click();`)
}
check(!/logout|LogOut|Edit profile/.test(dash)&&!/(logoutError|LogoutIntent|auth.signOut|logout=|useContext)/.test(account),'Dashboard version mismatch')
check(['function AccountLogout(','<AccountLogout disabled={busy}','ref={nameField}','{editing ? <form','finishEdit();notify("Profile saved.")','notify("");finishEdit()','Account details','useContext, useEffect, useRef','LogoutIntent, useAccount'].every(x=>profile.includes(x)),'Unexpected profile version')
check(test.includes('Locator accountLink =')&&fixture.includes('Profile editor fixture')&&fixture.includes('async single()')&&fixture.includes("name==='qa_sync_badges'"),'Unexpected Playwright version')
const outputs=[dash,account,profile,test,fixture]
for(const [i,s] of outputs.entries()){
 const result=raw[i].includes('\r\n')?s.replaceAll('\n','\r\n'):s
 if(result!==raw[i])fs.writeFileSync(paths[i],result)
}
console.log('Step 38 ready. My account now owns profile editing and logout.')
