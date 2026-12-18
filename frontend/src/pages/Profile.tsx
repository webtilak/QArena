import WebsiteSupport from "@/components/landing/WebsiteSupport"
import { CircleHelp } from "lucide-react"
import Loading from "@/components/common/Loading"
import { useContext, useEffect, useRef, useState, type SyntheticEvent } from "react"
import { Link, Navigate } from "react-router-dom"
import { Award, Lock, ArrowLeft, Camera, LogOut, Pencil } from "lucide-react"
import { LogoutIntent, useAccount } from "../features/useAccount"
import { supabase } from "../lib/supabase"
import { cleanLink, thumbnail, levelFor } from "../features/profileTools"

type Info = { display_name:string; bio:string; github:string; linkedin:string; avatar:string }
type Summary = { info:Info; xp:number; badges:{ id:string; title:string; date?:string }[] }
const columns = "display_name,bio,github,linkedin,avatar"
const panel = "rounded-2xl border border-white/10 bg-[#111115] p-5 sm:p-7"
const field = "mt-2 block w-full rounded-xl border border-white/15 bg-black/30 p-3 text-white focus:outline-violet-400"
const button = "rounded-xl border border-white/15 px-4 py-2 text-sm hover:border-violet-400 disabled:opacity-50"

async function load(id:string):Promise<Summary> {
  if (!supabase) throw new Error()
  const sync = await supabase.rpc("qa_sync_badges")
  if (sync.error) throw sync.error
  const [p,progress,catalog,earned] = await Promise.all([
    supabase.from("profiles").select(columns).eq("user_id",id).single(),
    supabase.from("user_progress").select("xp").eq("user_id",id),
    supabase.from("achievements").select("id,title").order("title"),
    supabase.from("user_achievements").select("achievement_id,awarded_at").eq("user_id",id)
  ])
  if (!p.data || !progress.data || !catalog.data || !earned.data) throw new Error()
  const dates = new Map<string,string>(earned.data.map(r=>[r.achievement_id,r.awarded_at] as [string,string]))
  return { info:p.data as Info, xp:progress.data.reduce((sum,r)=>sum+Number(r.xp),0),
    badges:catalog.data.map(b=>({id:b.id,title:b.title,date:dates.get(b.id)})) }
}

function AccountLogout({disabled = false}: {disabled?:boolean}) {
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

export default function Profile() {
  const user = useAccount()
  if (user===undefined) return <p role="status" className="p-10"><Loading label="Loading your profile…" block foreground /></p>
  if (!user) return <Navigate to="/login" replace/>
  return <Page key={user.id} id={user.id} email={user.email ?? ""}/>
}

function Page({id,email}:{id:string;email:string}) {
  const [data,setData] = useState<Summary|null>(null)
  const [failed,setFailed] = useState(false)
  const [retry,setRetry] = useState(0)
  useEffect(()=>{
    let live=true
    load(id).then(s=>{if(live) setData(s)}).catch(()=>{if(live) setFailed(true)})
    return ()=>{live=false}
  },[id,retry])
  if (failed) return <main className="mx-auto max-w-5xl space-y-5 px-5 py-10 text-white">
    <p role="alert">We couldn’t load your profile. Try again or contact support below.</p>
    <Link className="mr-4 text-violet-300" to="/dashboard">Dashboard</Link>
    <button className={button} onClick={()=>{setFailed(false);setRetry(n=>n+1)}}>Retry</button>
    <AccountLogout />
    <WebsiteSupport account />
  </main>
  if (!data) return <p className="p-10" role="status"><Loading label="Loading your profile…" block foreground /></p>
  return <Editor data={data} id={id} email={email}/>
}

function Editor({data,id,email}:{data:Summary;id:string;email:string}) {
  const [saved,setSaved] = useState(data.info)
  const [draft,setDraft] = useState(data.info)
  const [activity,setActivity] = useState<"photo" | "save" | null>(null)
  const busy = activity !== null
  const [message,notify] = useState("")
  const [editing,setEditing] = useState(false)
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
  async function photo(file?:File) {
    if (!file || busy) return
    setActivity("photo")
    try {edit("avatar",await thumbnail(file));notify("Preview ready. Save changes to keep this photo.")}
    catch (err) {notify(err instanceof Error ? err.message : "Cannot read photo.")}
    finally {setActivity(null)}
  }
  async function save(event:SyntheticEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase || busy) return
    notify("")
    try {
      const info = {...draft, display_name:draft.display_name.trim(),bio:draft.bio.trim(),
        github:cleanLink(draft.github,"github"),linkedin:cleanLink(draft.linkedin,"linkedin")}
      if (!info.display_name) return notify("Enter a display name.")
      setActivity("save")
      const result = await supabase.from("profiles").update(info).eq("user_id",id).select(columns).single()
      if (result.error || !result.data) return notify("Save failed. Check your connection and profile permissions.")
      setSaved(info);setDraft(info);finishEdit();notify("Profile saved.")
    } catch (err) { notify(err instanceof Error ? err.message : "Could not save. Please retry.") }
    finally {setActivity(null)}
  }
  return <main className="mx-auto max-w-5xl space-y-6 px-5 py-10 text-white">
    <Link to="/dashboard" className="inline-flex items-center gap-2 text-sm text-violet-300"><ArrowLeft size={16}/>Dashboard</Link>
    <div className="flex flex-wrap items-center justify-between gap-4">
      <h1 className="font-heading text-4xl font-bold">My account</h1>
      <div className="flex flex-wrap items-start gap-3">
        {!editing && <button ref={editButton} type="button" onClick={()=>{notify("");setEditing(true)}}
          className={button+" inline-flex min-h-11 items-center gap-2 bg-violet-600 font-semibold hover:bg-violet-500"}>
          <Pencil size={16} aria-hidden="true"/>Edit profile
        </button>}
        <button id="qa-account-help" type="button" aria-controls="support"
          onClick={()=>{
            const panel = document.getElementById("support")
            panel?.focus({preventScroll:true})
            panel?.scrollIntoView({block:"start",behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth"})
          }}
          className={button+" inline-flex min-h-11 items-center gap-2 text-violet-200 hover:bg-violet-400/10"}>
          <CircleHelp size={16} aria-hidden="true"/>Support
        </button>
        <AccountLogout disabled={busy}/>
      </div>
    </div>
    {!editing && message && <p role="status" className="text-sm text-violet-200">{message}</p>}
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <section className="min-w-0 space-y-5">
        <div className={panel+" bg-linear-to-br from-violet-950 to-zinc-950"}>
          <div className="flex items-center gap-4">
            {draft.avatar ? <img src={draft.avatar} className="size-20 rounded-2xl" alt="Your profile preview"/> :
              <span className="grid size-20 shrink-0 place-items-center rounded-2xl bg-violet-600 text-2xl font-bold">{draft.display_name.trim().split(/\s+/).slice(0,2).map(s=>s.charAt(0)).join("").toUpperCase() || "QA"}</span>}
            <div className="min-w-0 wrap-anywhere"><h2 className="text-2xl font-bold">{draft.display_name}</h2><p className="text-sm text-zinc-300">{email}</p></div>
          </div>
          <p className="my-4 whitespace-pre-wrap text-sm text-zinc-300 wrap-anywhere">{draft.bio}</p>
          <div className="mb-2 flex flex-wrap justify-between gap-2 text-sm"><strong>Level {level.number} · {level.title}</strong><span>{data.xp} XP</span></div>
          <div className="h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full bg-violet-400" style={{width:level.progress+"%"}}/></div>
          <p className="mt-2 text-xs text-zinc-300">{level.next ? (level.next.xp-data.xp)+" XP to "+level.next.title : "Highest level reached"}</p>
        </div>
        <div className={panel}>
          <h2 className="mb-4 text-lg font-semibold">Achievements · {data.badges.filter(b=>b.date).length}/{data.badges.length}</h2>
          {data.badges.map(b=><div key={b.id} className="flex items-center gap-3 border-t border-white/10 py-3 text-sm">
            {b.date ? <Award size={22} className="text-amber-300"/> : <Lock size={18} className="text-zinc-500"/>}
            <span>{b.title}</span><span className="ml-auto text-xs text-zinc-400">{b.date ? "Earned" : "Locked"}</span>
          </div>)}
        </div>
      </section>
      {editing ? <form className={panel+" min-w-0 max-lg:order-first"} onSubmit={save}>
        <h2 className="text-lg font-semibold">Edit profile</h2>
        <p className="my-3 text-sm text-zinc-400">Private to your account. Your leaderboard alias stays separate.</p>
        {activity && <div role="status"><Loading block foreground label={activity === "save" ? "Saving profile…" : "Preparing photo…"} /></div>}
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
            {saved[k] && <a className="mt-2 inline-block text-xs text-violet-300" href={saved[k]} target="_blank" rel="noopener noreferrer">Open saved profile ↗</a>}
          </label>)}
          <div className="flex flex-wrap gap-3"><button className={button+" bg-violet-600 font-semibold"}>{activity === "save" ? "Saving…" : "Save changes"}</button>
            <button type="button" className={button} onClick={()=>{setDraft(saved);notify("");finishEdit()}}>Discard edits</button></div>
        </fieldset>
        <p role="status" className="mt-4 text-sm text-violet-200">{message}</p>
        <Link className="mt-4 block text-sm text-zinc-300" to="/leaderboard">Manage leaderboard visibility →</Link>
      </form> : <section className={panel+" self-start"}>
        <h2 className="text-lg font-semibold">Account details</h2>
        <dl className="mt-5 space-y-5 text-sm">
          <div><dt className="text-zinc-400">Display name</dt><dd className="mt-1 wrap-anywhere">{saved.display_name}</dd></div>
          {(["github","linkedin"] as const).map(k=><div key={k}>
            <dt className="text-zinc-400">{k==="github" ? "GitHub" : "LinkedIn"}</dt>
            <dd className="mt-1 wrap-anywhere">{saved[k] || "Not added"}</dd>
          </div>)}
        </dl>
        <Link className="mt-6 inline-block text-sm text-violet-300" to="/leaderboard">Manage leaderboard visibility →</Link>
      </section>}
    </div>
    <WebsiteSupport account />
  </main>
}
