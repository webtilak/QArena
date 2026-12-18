const fs=require('node:fs'),path=require('node:path')
const src='frontend/src/', java='automation-testing/src/test/java/qarena/'
const read=f=>fs.readFileSync(f,'utf8').replaceAll('\r\n','\n')
const files=new Map()
function edit(f,fn) {files.set(f,fn(read(f)))}
function put(f,name,known){
 const data=read(path.join(__dirname,'files',name))
 if(fs.existsSync(f)&&read(f)!==data&&!known?.test(read(f)))throw Error('Unexpected version of '+f)
 files.set(f,data)
}
function replace(s,a,b){
 if(s.includes(b))return s
 if(!s.includes(a))throw Error('Unexpected source near '+a.slice(0,42))
 return s.replace(a,()=>b)
}
put(src+'App.tsx','App.tsx',/path="\/".*<Home|useVerifiedAccount/)
put(src+'Members.tsx','Members.tsx')
put(src+'features/access.ts','access.ts',/export function destination/)
put(src+'features/useAccount.ts','useAccount.ts',/supabase.auth.onAuthStateChange/)
put('database/36-members.sql','36-members.sql')
put(src+'pages/PublicHome.tsx','PublicHome.tsx')
for(const name of ['WebsiteSupport.tsx','publicSupport.ts','website-support.css']){
 const file=src+'components/landing/'+name
 if(fs.existsSync(file))edit(file,s=>s)
 else put(file,name)
}
edit(src+'pages/Home.tsx',s=>{
 if(!s.includes('import WebsiteSupport'))s='import WebsiteSupport from "@/components/landing/WebsiteSupport"\n'+s
 if(!s.includes('<WebsiteSupport'))s=s.replace('</main>','  <WebsiteSupport />\n    </main>')
 if(!s.includes('<PracticeTrail')||!s.includes('<WebsiteSupport')) throw Error('Install the Step 28 landing page first')
 return s
})
edit(src+'components/landing/ChallengePreview.tsx',s=>{
 if(!s.includes('id="previews"'))s=s.replace('<section ','<section id="previews" ')
 if(!s.includes('id="previews"'))throw Error('Check ChallengePreview.tsx')
 return s.replace(/Explore testing scenarios, discover defects\s+and sharpen your quality assurance skills\./,'Preview the labs here. Sign in to practise, report bugs and earn XP.')
})
edit(src+'components/layout/Navbar.tsx',s=>s.replace(/const navLinks = \[[\s\S]*?\n\]/,`const navLinks = [
  { name: "Dashboard", path: "/dashboard" },
  { name: "Challenges", path: "/challenges" },
  { name: "Leaderboard", path: "/leaderboard" },
]`).replace('to="/"','to="/dashboard"'))
edit(src+'pages/AccountPages.tsx',s=>{
 if(!s.includes('mailto:qarenatest@gmail.com')) s=replace(s,'    </Link>\n  </Panel>',`    </Link>
    <p className="text-center text-sm text-zinc-400">Need help? <a className="text-violet-300 underline" href="mailto:qarenatest@gmail.com">Email support</a></p>
  </Panel>`)
 if(!s.includes('window.location.replace("/")'))s=replace(s,'if (result?.error) setLogoutError(true)', 'if (result?.error) setLogoutError(true)\n      else window.location.replace("/")')
 if(!s.includes('Back to QArena'))s=replace(s,'    <section className="space-y-6', '    <Link to="/" className="mb-5 inline-flex text-sm text-violet-300 hover:text-violet-200">← Back to QArena</Link>\n    <section className="space-y-6')
 return s.replace('if (failed) return <Panel' ,'if (!user && failed) return <Panel')
  .replace('const { pathname, search, hash } = useLocation()', 'const location = useLocation()\n  const pathname = location.pathname.toLowerCase().replace(/\\/+$/, "")\n  const { search, hash } = location')
})
edit(src+'features/ChallengeLab.tsx',s=>{
 if(s.includes('localStorage.setItem')){
 s=s.replace('assess, loadReports,','assess,')
 .replace('  const owner = user?.id ?? ""','  if (!user) return null\n  const owner = user.id')
 .replace('useState<Report[]>(() => owner ? [] : loadReports(lab))','useState<Report[]>([])')
 .replace('useState(!!owner)','useState(true)')
 .replace('    if (!owner) return\n','')
 .replace(/^.*\btemporary\b.*\n/gm,'')
 .replace(/    const next = \[\.\.\.reports,[^\n]*\n    if \(owner\) \{\n([\s\S]*?)      return\n    \}\n    setReports\(next\)[\s\S]*?    event\.currentTarget\.reset\(\)/,(_,body)=>body.trimEnd().replace(/^  /gm,''))
 .replace('{owner ? "Account practice · Reports saved to Supabase" : "Guest practice · Shared on this browser only"}','Account practice · Reports saved to Supabase')
 }
 if(/localStorage|loadReports|setTemporary|Guest practice/.test(s)||!s.includes('if (!user) return null')||!s.includes('supabase.rpc("qa_submit"'))throw Error('ChallengeLab did not match')
 return s
})
edit(src+'features/Analytics.tsx',s=>s.replace('Submit a report while signed in to see it here. Guest reports stay on your browser.','Submit your first report to see it here.'))
edit(src+'features/ProgressSummary.tsx',s=>s.replace('Guest practice stays separate on this browser.','Your progress is saved to your account.'))
edit(src+'features/labs.ts',s=>s.replace(/\nexport function loadReports\([\s\S]*?\n\}\n?/,''))
put(java+'MemberFixture.java','MemberFixture.java')
put(java+'AccessTest.java','AccessTest.java',/loginDashboardAndLogout/)
edit(java+'ArenaTest.java',s=>{
 if(!s.includes('MemberFixture.install')) {
 s=replace(s,'Page page = context.newPage();','Page page = context.newPage();\n            MemberFixture.install(page, false);')
 s=s.replace('Defect confirmed. +20 XP','Saved to your account · 20 XP in this challenge.')
 }
 if(!s.includes('MemberFixture.install(page, false)')||!s.includes('Saved to your account · 20 XP')) throw Error('Check ArenaTest.java version')
 return s
})
edit(java+'MobileUiTest.java',s=>replace(s,'Page page = context.newPage();','Page page = context.newPage();\n                MemberFixture.install(page, true);'))
edit(java+'LabPage.java',s=>{
 if(!s.includes('MemberFixture.install'))s=s.replace(/page.navigate\("\/challenges\/" \+ slug\);/,'MemberFixture.install(page, true);\n        $&')
 if(!s.includes('MemberFixture.install'))throw Error('Check LabPage.open version')
 if(!s.includes('#qa-screen[hidden]'))s=s.replace(/page.navigate\("\/challenges\/" \+ slug\);/,'$& page.locator("#qa-screen[hidden] ~ #root:not([inert]) main form").first().waitFor();')
 if(!s.includes('#qa-screen[hidden]'))throw Error('Check LabPage.java')
 return s
})
const list=[...files.keys()]
if (!read(src+'components/common/Loading.tsx').includes('beginRead')) throw Error("The Step 31 shared loader is required.")
if (!read(src+'components/landing/PracticeTrail.tsx').includes('id="how-it-works"')) throw Error("The Step 28 landing page is required.")
if(process.argv.includes('--stage')){
 const git=require('node:child_process').execFileSync
 for(const f of list) if(read(f)!==files.get(f))throw Error('Apply Step 37 first')
 git('git',['add','--',...list],{stdio:'inherit'})
 git('git',['diff','--cached','--stat'],{stdio:'inherit'})
 process.exit(0)
}
const cp=require('node:child_process')
const modified=list.filter(f=>fs.existsSync(f)&&read(f)!==files.get(f))
if(modified.length){
 const backups=cp.execFileSync('git',['rev-parse','--git-path','qarena-backup-'+Date.now()],{encoding:'utf8'}).trim()
 for(const f of modified){
   const target=path.join(backups,f)
   fs.mkdirSync(path.dirname(target),{recursive:true})
   fs.copyFileSync(f,target)
 }
 console.log('Original files backed up under '+backups)
}
for(const [file,content] of files){
 if(fs.existsSync(file)&&read(file)===content)continue
 fs.mkdirSync(path.dirname(file),{recursive:true})
 const crlf=fs.existsSync(file)&&fs.readFileSync(file,'utf8').includes('\r\n')
 fs.writeFileSync(file,crlf?content.replaceAll('\n','\r\n'):content)
}
console.log('Step 37 applied. If database/36-members.sql was already applied in Supabase, skip the SQL step.')
