const fs=require('node:fs'), path=require('node:path')
const files=['frontend/src/App.tsx','frontend/src/features/useAccount.ts','frontend/src/pages/AccountPages.tsx','automation-testing/src/test/java/qarena/AccessTest.java']
const raw=files.map(f=>fs.readFileSync(f,'utf8'))
let [app,auth,account,test]=raw.map(t=>t.replaceAll('\r\n','\n'))
function update(src,from,to){
  if(src.includes(to))return src
  if(!src.includes(from))throw Error('Unexpected Step 37 version near '+from.slice(0,55)+'. Nothing changed.')
  return src.replace(from,()=>to)
}
if(!app.includes('PublicHome'))throw Error('Apply Step 37 first.')
auth=update(auth,'export const AccountContext',`// Distinguish the member's Log out action from a session expiring in the background.
export const LogoutIntent = createContext<(pending: boolean) => void>(() => {})
export const AccountContext`)
app=update(app,'lazy, Suspense, useEffect, useLayoutEffect','lazy, Suspense, useEffect, useLayoutEffect, useState')
app=update(app,'AccountContext, useVerifiedAccount','AccountContext, LogoutIntent, useVerifiedAccount')
app=update(app,'  const redirect = destination(pathname, !!user)',`  const [loggingOut, setLoggingOut] = useState(false)
  useLayoutEffect(() => {
    if (pathname === "/") setLoggingOut(false)
  }, [pathname])
  const redirect = user === null && loggingOut && pathname !== "/"
    ? "/" : destination(pathname, !!user)`)
app=update(app,'<Members key={user.id}/>', '<LogoutIntent.Provider value={setLoggingOut}><Members key={user.id}/></LogoutIntent.Provider>')
account=update(account,'import { useEffect, useState,','import { useContext, useEffect, useState,')
account=update(account,'import { useAccount }','import { LogoutIntent, useAccount }')
if(!account.includes('const markLogout = useContext(LogoutIntent)')){
 const start=account.indexOf('  async function logout() {')
 const end=account.indexOf('  return <Analytics',start)
 if(start<0||end<start||!account.slice(start,end).includes('window.location.replace("/")'))throw Error('Unexpected logout handler. No changes made.')
 account=account.slice(0,start)+`  const markLogout = useContext(LogoutIntent)
  async function logout() {
    if (!supabase) return
    setLogoutError(false)
    markLogout(true)
    try {
      const result = await supabase.auth.signOut({ scope: "local" })
      if (result.error) throw result.error
      // The shared auth event clears the member. App handles the only redirect.
    } catch {
      markLogout(false)
      setLogoutError(true)
    }
  }
`+account.slice(end)
}
if(!test.includes("sessionStorage.getItem('test.session') === 'yes'")){
 const lines=fs.readFileSync(path.join(__dirname,'login.patch'),'utf8').split(/\r?\n/).slice(3)
 const block=prefix=>lines.filter(l=>l.startsWith(prefix)).map(l=>l.slice(1)).join('\n')
 test=update(test,block('-'),block('+'))
}
test=update(test,'                page.getByText("Log out").click();',`                // Wait for the dashboard to be ready before clicking its logout button.
                Locator logout = page.locator("#qa-screen[hidden] ~ #root:not([inert]) main button:text-is('Log out')");
                assertThat(logout).isEnabled();
                logout.click();
                page.waitForFunction("() => sessionStorage.getItem('test.session') === 'no'",
                    null, new Page.WaitForFunctionOptions().setTimeout(5000));`)
if(!test.includes('page.goBack();')||!test.includes('hasURL(base+"/")'))throw Error('Missing post-logout coverage.')
;[app,auth,account,test].forEach((s,i)=>{
 const output=raw[i].includes('\r\n')?s.replaceAll('\n','\r\n'):s
 if(output!==raw[i])fs.writeFileSync(files[i],output)
})
console.log('Step 37.2 ready. The login test fix is also included.')
