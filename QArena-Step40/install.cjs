const fs = require("node:fs"), path = require("node:path")
const git = (...args)=>require("node:child_process").execFileSync("git",args,{encoding:"utf8"}).trim()
const src="frontend/src/", test="automation-testing/src/test/java/qarena/AccessTest.java"
const shell=src+"components/layout/", features=src+"features/"
const read=f=>fs.readFileSync(f,"utf8").replace(/\r\n/g,"\n")
const pkg=f=>read(path.join(__dirname,f))
const changes=new Map()
if (!read(test).includes("void expectMemberDashboard(")) throw Error("Step 39 session fix is required.")
if (!fs.existsSync(features+"Analytics.tsx")) throw Error("Existing Analytics.tsx is required.")
function update(f,edits){
  let s=read(f)
  for (const [from,to] of edits){
    if(s.includes(to))continue
    if(s.split(from).length!==2)throw Error("Expected Step 39 session fix in "+f+". No changes written.")
    s=s.replace(from,()=>to)
  }
  changes.set(f,s)
}
update(src+"Members.tsx",[
 ['import Navbar from "@/components/layout/Navbar"','import MemberShell from "@/components/layout/MemberShell"'],
 ['return <>\n    <Navbar />','return <MemberShell>'],['</Routes>\n  </>','</Routes>\n  </MemberShell>']])
update(src+"pages/AccountPages.tsx",[
 ['<Analytics id={id}', '<Analytics pendingProfile={!profile && !problem} id={id}'],
 ['{problem || (profile ? "" : <Loading label="Loading profile…" block />)}','{problem || null}'],
 ['Signed in, but the profile could not be loaded. Check the Step 13 table and permissions.','Your profile could not be loaded. Please try again.']])
update(test,[
 ['Locator accountLink = page.locator("nav a[href=\'/profile\']:visible");',pkg("checks.txt").trim()],
 ['assertThat(heading).hasText("Tester");','assertThat(heading).hasText("Welcome back, Tester");'],
 ['assertThat(page.locator("main h1")).hasText("Tester");','assertThat(page.locator("main h1")).hasText("Welcome back, Tester");']])
for(const f of [shell+"MemberShell.tsx",shell+"member.css",features+"Analytics.tsx",features+"dashboard.css"]){
  const s=pkg("files/"+path.basename(f))
  if(fs.existsSync(f)&&read(f)!==s){
    if(!f.endsWith("/Analytics.tsx")||!read(f).includes("function Analytics({id,name,email,children}: Props)"))
      throw Error("Existing custom file "+f+". No changes written.")
  }
  changes.set(f,s)
}
const files=[...changes.keys()]
if(process.argv[2]==="stage"){
  if(files.some(f=>!fs.existsSync(f)||read(f)!==changes.get(f)))throw Error("Apply Step 40 before staging.")
  git("add","--",...files)
  console.log(git("diff","--cached","--stat"))
  process.exit(0)
}
const backup=git("rev-parse","--git-path","qarena-step40-"+Date.now())
const pending=files.filter(f=>!fs.existsSync(f)||read(f)!==changes.get(f))
for(const f of pending)if(fs.existsSync(f)){
  const dest=path.join(backup,f)
  fs.mkdirSync(path.dirname(dest),{recursive:true})
  fs.copyFileSync(f,dest)
}
for(const f of pending){
  const crlf=fs.existsSync(f)&&fs.readFileSync(f,"utf8").includes("\r\n")
  fs.writeFileSync(f,crlf?changes.get(f).replace(/\n/g,"\r\n"):changes.get(f))
}
console.log(pending.length?"Step 40 applied. Originals saved in "+backup:"Step 40 already applied.")
