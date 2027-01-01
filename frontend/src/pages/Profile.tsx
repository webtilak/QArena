import AccountSecurity from "./AccountSecurity"
import AccountPreferences from "./AccountPreferences"
import "./settings.css"
import { useContext, useEffect, useRef, useState, type SyntheticEvent } from "react"
import { Link, Navigate, useBlocker } from "react-router-dom"
import { Award, Camera, LogOut, Pencil, UserRound, Shield, SlidersHorizontal } from "lucide-react"
import { DeviceFeedback, useAccount } from "../features/useAccount"
import { readPages } from "../features/readPages"
import { readWithDeadline } from "../features/readWithDeadline"
import { supabase } from "../lib/supabase"
import { cleanLink, thumbnail, levelFor } from "../features/profileTools"

type Info = { display_name:string; bio:string; github:string; linkedin:string; avatar:string }
type Summary = { info:Info; xp:number }
const fields = ["display_name","bio","github","linkedin","avatar"] as const
const columns = fields.join(",")
const matches = (a:Info,b:Info) => fields.every(key=>a[key]===b[key])
function normalized(draft:Info):Info {
  return {...draft,display_name:draft.display_name.trim(),bio:draft.bio.trim(),
    github:cleanLink(draft.github,"github"),linkedin:cleanLink(draft.linkedin,"linkedin")}
}
const panel = "qs-card"
const field = "mt-2 block w-full rounded-xl border border-white/15 bg-black/30 p-3 text-white focus:outline-violet-400"
const button = "rounded-xl border border-white/15 px-4 py-2 text-sm hover:border-violet-400 disabled:opacity-50"

// Supabase returns query errors as values. Reject each read independently
// so a failed response cancels its sibling even if that request is stalled.
async function required<T>(query:PromiseLike<{data:T|null;error:unknown}>):Promise<T> {
  const {data,error} = await query
  if (error || data == null) throw new Error("Profile data unavailable")
  return data
}

async function load(id:string, signal:AbortSignal):Promise<Summary> {
  const client = supabase
  if (!client) throw new Error()
  const [info,progress] = await Promise.all([
    required<Info>(client.from("profiles").select(columns).eq("user_id",id)
      .abortSignal(signal).single()),
    // user_progress groups by account and challenge, so challenge_id is unique here.
    readPages<{challenge_id:string;xp:number}>(signal, (from, to, options) =>
      client.from("user_progress").select("challenge_id,xp", options).eq("user_id",id)
        .order("challenge_id").range(from,to).abortSignal(signal), row => row.challenge_id)
  ])
  return {info, xp:progress.reduce((sum,r)=>sum+Number(r.xp),0)}
}

function AccountLogout({disabled = false, canLeave}: {disabled?:boolean; canLeave?:()=>boolean}) {
  const [pending,setPending] = useState(false)
  const [failed,setFailed] = useState(false)
  async function logout() {
    if (!supabase || pending || disabled || (canLeave && !canLeave())) return
    setPending(true)
    setFailed(false)
    try {
      const {error} = await supabase.auth.signOut({scope:"local"})
      if (error) throw error
    } catch {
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

export default function Profile() {
  const user = useAccount()
  if (user===undefined) return <p role="status" className="p-10">Loading your profile…</p>
  if (!user) return <Navigate to="/login" replace/>
  return <Page key={user.id} id={user.id} email={user.email ?? ""}/>
}

function Page({id,email}:{id:string;email:string}) {
  const [data,setData] = useState<Summary|null>(null)
  const [failed,setFailed] = useState(false)
  const [retry,setRetry] = useState(0)
  useEffect(()=>readWithDeadline(
    signal=>load(id,signal),setData,()=>setFailed(true)
  ),[id,retry])
  if (failed) return <main className="mx-auto max-w-5xl space-y-5 px-5 py-10 text-white">
    <p role="alert">We couldn’t load your profile. Please try again.</p>
    <Link className="mr-4 text-violet-300" to="/dashboard">Dashboard</Link>
    <button className={button} onClick={()=>{setFailed(false);setRetry(n=>n+1)}}>Retry</button>
    <AccountLogout />
  </main>
  if (!data) return <p className="p-10" role="status">Loading your profile…</p>
  return <Editor data={data} id={id} email={email}/>
}

function Editor({data,id,email}:{data:Summary;id:string;email:string}) {
  const [saved,setSaved] = useState(data.info)
  const [draft,setDraft] = useState(data.info)
  const [activity,setActivity] = useState<"photo" | "save" | "check" | null>(null)
  const [unconfirmed,setUnconfirmed] = useState(false)
  const pending = useRef<(()=>void)|null>(null)
  useEffect(()=>()=>{pending.current?.()},[])
  const [message,notify] = useState("")
  const [editing,setEditing] = useState(false)
  const {result}=useContext(DeviceFeedback)
  const [section,select]=useState(result ? "Account & security" : "General profile")
  const [passwordDirty,setPasswordDirty]=useState(false)
  const [securityBusy,setSecurityBusy]=useState(false)
  const busy = activity !== null || securityBusy
  const dirty=passwordDirty || (editing && !matches(saved,draft))
  const blocker=useBlocker(dirty||busy)
  useEffect(()=>{
    if(!dirty&&!busy)return
    const warn=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue=true}
    window.addEventListener("beforeunload",warn)
    return ()=>window.removeEventListener("beforeunload",warn)
  },[dirty,busy])
  function canLeave(){
    if(busy || (dirty&&!window.confirm("Discard unsaved changes and continue?")))return false
    setDraft(saved)
    setEditing(false)
    setPasswordDirty(false)
    notify("")
    return true
  }
  const nameField = useRef<HTMLInputElement>(null)
  const editButton = useRef<HTMLButtonElement>(null)
  useEffect(()=>{
    if (editing) nameField.current?.focus()
  },[editing])
  function finishEdit() {
    setEditing(false)
    window.requestAnimationFrame(()=>editButton.current?.focus())
  }
  const level = levelFor(data.xp)
  function edit(key:keyof Info,value:string) {
    setDraft(old=>({...old,[key]:value}))
    notify("")
  }
  // Only one operation owns the editor. A late result cannot unlock a newer one.
  function start<T>(kind:"photo"|"save"|"check", run:(signal:AbortSignal)=>Promise<T>,
    success:(value:T)=>void, failure:()=>void) {
    if (busy || pending.current) return
    setActivity(kind)
    notify("")
    function done() { pending.current=null; setActivity(null) }
    pending.current=readWithDeadline(run, value=>{done();success(value)}, ()=>{done();failure()})
  }
  function photo(file?:File) {
    if (!file) return
    start("photo",async signal=>{
      try {return {url:await thumbnail(file,signal)}}
      catch (err) {return {error:err instanceof Error ? err.message : "Cannot read photo."}}
    },result=>{
      if (!result.url) return notify(result.error ?? "Cannot read photo.")
      edit("avatar",result.url)
      notify("Preview ready. Save changes to keep this photo.")
    },()=>notify("Preparing the photo took too long. Your previous selection is unchanged."))
  }
  function confirmSaved(info:Info) {
    setUnconfirmed(false)
    setSaved(info)
    setDraft(info)
    finishEdit()
    notify("Profile saved.")
  }
  function save(event:SyntheticEvent<HTMLFormElement>) {
    event.preventDefault()
    const client=supabase
    if (!client || busy || pending.current) return
    let info:Info
    try { info=normalized(draft) }
    catch (err) {return notify(err instanceof Error ? err.message : "Check your profile links.")}
    if (!info.display_name) return notify("Enter a display name.")
    start("save",async signal=>{
      const row=await required<Info>(client.from("profiles").update(info).eq("user_id",id)
        .select(columns).abortSignal(signal).single())
      if (!matches(row,info)) throw new Error()
      return info
    },confirmSaved,()=>{
      // The server may have applied the update even if no reply arrived.
      setUnconfirmed(true)
      notify("Couldn’t confirm the save. Your edits are still here.")
    })
  }
  function checkSaved() {
    const client=supabase
    if (!client) return
    start("check",async signal=>{
      const row=await required<Info>(client.from("profiles").select(columns)
        .eq("user_id",id).abortSignal(signal).single())
      if (!fields.every(key=>typeof row[key]==="string")) throw new Error()
      return row
    },row=>{
      setUnconfirmed(false)
      setSaved(row)
      if (!editing) {
        setDraft(row)
        notify("Showing the saved profile.")
        return
      }
      // The user may have kept editing after the timeout, including unfinished links.
      let current=draft
      try { current=normalized(draft) } catch { /* Keep the draft as entered. */ }
      if (matches(row,current)) confirmSaved(row)
      else notify("The saved profile differs from your edits. Review them before saving again.")
    },()=>notify("Couldn’t check the saved profile. Please retry."))
  }
  const tabs=[["General profile",UserRound],["Account & security",Shield],["Preferences",SlidersHorizontal]] as const
  return <main className="qs">
    <div className="qs-heading">
      <h1>My account</h1>
      <AccountLogout disabled={busy} canLeave={canLeave}/>
    </div>
    {blocker.state==="blocked"&&<LeavePrompt busy={busy} cancel={blocker.reset} leave={blocker.proceed}/>}
    <div className="qs-layout">
      <aside>
        <section className="qs-card qs-summary">
          {draft.avatar?<img src={draft.avatar} alt="Profile preview" width="80" height="80"/>:
            <i aria-hidden="true">{draft.display_name.trim().split(/\s+/).slice(0,2).map(s=>s.charAt(0)).join("").toUpperCase()||"QA"}</i>}
          <h2>{draft.display_name||"Your profile"}</h2>
          <p>{email}</p>
          <div className="qs-level">Level {level.number} · {level.title}</div>
          <p>{data.xp} XP earned</p>
          <progress aria-label="Level progress" max={100} value={level.progress}/>
          <Link to="/milestones"><Award size={16}/>View milestones →</Link>
        </section>
        <div className="qs-sections" role="group" aria-label="Account sections">
          {tabs.map(([label,Icon])=><button key={label} disabled={busy} aria-pressed={section===label}
            onClick={()=>{if(label!==section&&canLeave())select(label)}}><Icon size={17}/>{label}</button>)}
        </div>
      </aside>
      <div className="qs-content">
      {result && <div className="qs-device-result" role="status">{result.message}</div>}
      {section==="Account & security"?<AccountSecurity busy={busy} setBusy={setSecurityBusy} setDirty={setPasswordDirty}/>:
       section==="Preferences"?<AccountPreferences owner={id}/>:<>
      {unconfirmed && <div className="qs-card mb-4">
        <p>The last save is unconfirmed. Check the saved profile before trying again.</p>
        <button type="button" className="qs-secondary" disabled={busy} onClick={checkSaved}>
          {activity==="check" ? "Checking saved profile…" : "Check saved profile"}
        </button>
      </div>}
      {!editing&&message&&<p role="status">{message}</p>}
      {editing ? <form className={panel+" qs-edit"} onSubmit={save}>
        <h2 className="text-lg font-semibold">Edit profile</h2>
        <p className="my-3 text-sm text-zinc-400">Private to your account. Your leaderboard alias stays separate.</p>
        {activity === "photo" && <p role="status">Preparing photo…</p>}
        <fieldset disabled={busy} className="min-w-0 space-y-4 text-sm">
          <label className="block"><span className="flex items-center gap-2"><Camera size={16}/>Profile photo · up to 5 MB</span>
            <input type="file" accept="image/png,image/jpeg,image/webp" className="mt-2 w-full file:mr-2 file:rounded-lg file:bg-violet-500/20 file:p-2"
              onChange={e=>{const f=e.target.files?.[0];e.target.value="";void photo(f)}}/></label>
          {draft.avatar && <button type="button" className="text-rose-300" onClick={()=>edit("avatar","")}>Remove photo</button>}
          <label className="block">Display name<input ref={nameField} name="display_name" autoComplete="nickname" required maxLength={60} value={draft.display_name} className={field} onChange={e=>edit("display_name",e.target.value)}/></label>
          <label className="block">Bio · {draft.bio.length}/240<textarea rows={3} maxLength={240} value={draft.bio} className={field} onChange={e=>edit("bio",e.target.value)}/></label>
          {(["github","linkedin"] as const).map(k=><label className="block" key={k}>{k==="github"?"GitHub":"LinkedIn"}
            <input type="url" aria-describedby={k==="github" ? "github-help" : undefined} className={field} placeholder={k==="github"?"https://github.com/username":"https://www.linkedin.com/in/username"} value={draft[k]} onChange={e=>edit(k,e.target.value)}/>
            {k==="github" && <span id="github-help" className="mt-2 block text-sm text-zinc-300">
              Enter your GitHub profile URL only. Repository links cannot be saved.
            </span>}

          </label>)}
          <div className="flex flex-wrap gap-3"><button className={button+" bg-violet-600 font-semibold"}>{activity === "save" ? "Saving…" : "Save changes"}</button>
            <button type="button" className={button} onClick={()=>{setDraft(saved);notify("");finishEdit()}}>Discard edits</button></div>
        </fieldset>
        <p role="status" className="mt-4 text-sm text-violet-200">{message}</p>
      </form> : <section className="qs-card">
        <div className="qs-heading">
          <h2>General profile</h2>
          <button className="qs-primary" ref={editButton} type="button" disabled={busy} onClick={()=>{notify("");setEditing(true)}}>
            <Pencil size={15} aria-hidden="true"/>Edit profile
          </button>
        </div>
        <dl>
          <div><dt>Display name</dt><dd>{saved.display_name}</dd></div>
          <div><dt>Bio</dt><dd className="whitespace-pre-wrap">{saved.bio||"No bio yet"}</dd></div>
          {(["github","linkedin"] as const).map(k=>{
            let href=""
            try{href=cleanLink(saved[k],k)}catch{ /* Invalid legacy links remain plain text. */ }
            return <div key={k}><dt>{k==="github"?"GitHub":"LinkedIn"}</dt>
              <dd>{href?<a href={href} target="_blank" rel="noopener noreferrer">{href} ↗</a>:saved[k]||"Not added"}</dd></div>
          })}
        </dl>
      </section>}
      </>}
      </div>
    </div>
  </main>
}

function LeavePrompt({busy,cancel,leave}:{busy:boolean;cancel:()=>void;leave:()=>void}){
  const dialog=useRef<HTMLDialogElement>(null)
  useEffect(()=>{
    const element=dialog.current!
    element.showModal()
    return ()=>element.close()
  },[])
  return <dialog className="qs-card qs-dialog" ref={dialog} aria-labelledby="qs-guard" onCancel={e=>{e.preventDefault();cancel()}}>
    <h2 id="qs-guard">{busy?"Please wait for the update":"Discard unsaved changes?"}</h2>
    <div className="qs-actions"><button className="qs-primary" onClick={cancel}>Stay on page</button>
      {!busy&&<button className="qs-secondary" onClick={leave}>Discard and leave</button>}</div>
  </dialog>
}
