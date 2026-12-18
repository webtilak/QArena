import Loading from "@/components/common/Loading"
import { useEffect, useState, type ReactNode } from "react"
import { Link } from "react-router-dom"
import { ArrowRight, Award, Bug, CheckCircle2, Flame, LogOut, RefreshCw, Trophy, Zap } from "lucide-react"
import { supabase } from "../lib/supabase"
import { summarize, type Dataset } from "./analyticsData"

const card = "rounded-2xl border border-white/10 bg-[#111115] p-5 sm:p-6"
const small = "text-sm text-zinc-400"
type Props = { id: string; name: string; email: string; logout: () => void; children: ReactNode }

async function readData(id: string): Promise<Dataset> {
  if (!supabase) throw new Error("No client")
  const [labs, tx, reports] = await Promise.all([
    supabase.from("challenges").select("id,title,difficulty,bug_count,max_xp"),
    supabase.from("xp_transactions").select("report_id,challenge_id,verified_at,xp").eq("user_id",id),
    supabase.from("bug_reports").select("id,title,severity,steps,actual,priority").eq("user_id",id).not("verified_at","is",null)
  ])
  if (labs.error || tx.error || reports.error || !labs.data.length) throw new Error("Could not load analytics")
  return { labs: labs.data, entries: tx.data, details: reports.data }
}

export default function Analytics({id,name,email,logout,children}: Props) {
  const [avatar,setAvatar] = useState("")
  const [data,setData] = useState<Dataset | null>(null)
  const [retry,refresh] = useState(0)
  const [failed,setFailed] = useState(false)
  useEffect(() => {
    let live = true
    async function readAvatar() {
      if (!supabase) return
      const result = await supabase.from("profiles").select("avatar").eq("user_id",id).maybeSingle()
      if (live) setAvatar(result.data?.avatar ?? "")
    }
    void readAvatar().catch(()=>{ if (live) setAvatar("") })
    readData(id).then(value => { if (live) setData(value) }).catch(() => { if (live) setFailed(true) })
    return () => {live=false}
  },[id,retry])
  function reload() { setData(null); setFailed(false); refresh(n=>n+1) }
  return <main className="mx-auto max-w-7xl space-y-6 px-5 py-10 text-zinc-50 sm:px-9">
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex min-w-0 items-center gap-4">
        {avatar ? <img className="size-14 rounded-2xl" alt="" src={avatar}/> : <div aria-hidden="true" className="grid size-14 shrink-0 place-items-center rounded-2xl bg-linear-to-br from-violet-500 to-indigo-700 text-xl font-bold">
          {name.trim().split(/\s+/).slice(0,2).map(part=>part.charAt(0)).join("").toUpperCase()}
        </div>}
        <div className="min-w-0"><h1 className="font-heading text-2xl font-bold wrap-anywhere sm:text-3xl">{name}</h1>
          <p className={small+" wrap-anywhere"}>{email}</p></div>
      </div>
      <div className="flex gap-5 text-sm">
        <Link to="/profile" className="text-violet-300">Edit profile</Link>
        <button disabled={!data && !failed} onClick={reload} className="flex items-center gap-2 text-violet-300"><RefreshCw size={16}/>Refresh</button>
        <button onClick={logout} className="flex items-center gap-2"><LogOut size={16}/>Log out</button>
      </div>
    </header>
    {children}
    {failed ? <div role="alert" className={card}>Progress could not load. Check your connection and use Refresh.</div>
      : data ? <Overview data={data}/> : <p role="status"><Loading label="Loading your practice history…" block /></p>}
  </main>
}

function Overview({data}: {data: Dataset}) {
  const [period,setPeriod] = useState(7)
  const [all,showAll] = useState(false)
  const stats = summarize(data)
  const {next,labs,entries} = stats
  const days = stats.days.slice(-period)
  const peak = Math.max(1,...days.map(d=>d.xp))
  const badges = [
    {label:"First confirmed defect", earned:entries.length>0},
    {label:"One challenge complete", earned:stats.completed>0},
    {label:"All challenges complete", earned:stats.completed===labs.length}
  ]
  const metrics = [
    {title:"Total XP", value:stats.xp, note:"of "+stats.max+" XP", icon:Zap, color:"text-violet-300"},
    {title:"Bugs found",value:entries.length,note:"of "+stats.total+" defects",icon:Bug,color:"text-sky-300"},
    {title:"Completed",value:stats.completion+"%",note:stats.completed+" of "+labs.length+" challenges",icon:CheckCircle2,color:"text-emerald-300"},
    {title:"Practice streak",value:stats.streak,note:stats.streak===1?"day":"days",icon:Flame,color:"text-orange-300"}
  ]
  return <>
    <section className="flex flex-wrap items-center justify-between gap-5 rounded-2xl border border-violet-400/25 bg-linear-to-r from-violet-950 via-[#201834] to-[#131320] p-6 sm:p-8">
      <div><p className="text-xs font-semibold tracking-widest text-violet-300 uppercase">{next ? next.bugs ? "Continue practising" : "Try a challenge" : "All challenges completed"}</p>
        <h2 className="font-heading my-2 text-3xl font-bold">{next?.title ?? "All defects found"}</h2>
        <p className="text-sm text-zinc-300">{next ? (next.bug_count-next.bugs)+" bugs remaining · "+(next.max_xp-next.xp)+" XP available" : "Review your reports or revisit a simulation."}</p></div>
      <Link className="flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-3 font-semibold hover:bg-violet-500" to={next ? "/challenges/"+next.id : "/challenges"}>{next ? next.bugs ? "Resume" : "Start" : "Review"}<ArrowRight size={18}/></Link>
    </section>
    <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {metrics.map(m=><div key={m.title} className={card}>
        <div className="flex items-center justify-between gap-1 text-sm text-zinc-300">{m.title}<m.icon className={m.color} size={18}/></div>
        <strong className="mt-4 block text-3xl tabular-nums">{m.value}</strong><span className={small}>{m.note}</span>
      </div>)}
    </section>
    <div className="grid gap-5 lg:grid-cols-2">
      <section className={card}>
        <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold">Daily XP</h2>
          <div className="flex gap-2">{[7,14].map(n=><button key={n} aria-pressed={period===n} onClick={()=>setPeriod(n)}
            className="rounded-lg px-3 py-2 text-xs text-zinc-300 aria-pressed:bg-violet-500/25 aria-pressed:text-white">{n} days</button>)}</div>
        </div>
        <p className={small}>{days.reduce((n,d)=>n+d.xp,0)} XP earned · India time</p>
        <div className="mt-6 flex h-44 items-end gap-1 border-b border-white/15">
          {days.map(d=><div key={d.label} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end" title={d.label+" · "+d.xp+" XP"}>
            <span className="sr-only">{d.label}, {d.xp} XP</span>
            <span aria-hidden className="text-[10px] text-violet-200">{d.xp || ""}</span>
            <div className="w-4/5 max-w-10 rounded-t-md bg-linear-to-t from-violet-700 to-violet-400" style={{height:d.xp ? 85*d.xp/peak+"%" : "2px",opacity:d.xp?1:0.25}}/>
          </div>)}
        </div>
        <div className={small+" mt-2 flex justify-between"}><span>{days[0]?.label}</span><span>Today</span></div>
        <p className="mt-5 text-xs text-zinc-400">A streak counts consecutive days with a confirmed report, ending today or yesterday.</p>
      </section>
      <section className={card}><h2 className="mb-4 text-lg font-semibold">Challenge progress</h2>
        {labs.map(l=><Link key={l.id} to={"/challenges/"+l.id} className="mb-4 block text-sm last:mb-0 hover:text-violet-300">
          <div className="flex flex-wrap justify-between gap-1"><span>{l.title}</span><span className="text-zinc-400">{l.bugs}/{l.bug_count} bugs · {l.percent}%</span></div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10"><div className={l.done?"h-full bg-emerald-400":"h-full bg-violet-500"} style={{width:l.percent+"%"}}/></div>
        </Link>)}
      </section>
    </div>
    <div className="grid gap-5 lg:grid-cols-3">
      <section className={card+" min-w-0 lg:col-span-2"}><h2 className="mb-4 text-lg font-semibold">Confirmed reports</h2>
        {!entries.length && <p className={small}>Submit your first report to see it here.</p>}
        {entries.slice(0,all?entries.length:5).map(t=>{
          const r=data.details.find(row=>row.id===t.report_id)
          const lab=labs.find(l=>l.id===t.challenge_id)
          return <details key={t.report_id} className="border-t border-white/10 py-4 text-sm wrap-anywhere">
            <summary className="cursor-pointer"><strong className="float-right ml-2 text-emerald-300">+{t.xp} XP</strong>{r?.title ?? "Confirmed report"}
              <span className="mt-1 block text-xs text-zinc-400">{lab?.title} · {new Date(t.verified_at).toLocaleDateString("en-IN",{timeZone:"Asia/Kolkata"})}</span></summary>
            {r ? <div className="mt-3 space-y-2 rounded-xl bg-black/25 p-4 text-zinc-300"><p>{r.severity} severity · {r.priority}</p><p className="whitespace-pre-wrap">{r.steps}</p><p>Observed · {r.actual}</p></div> : <p>Refresh to reload details.</p>}
          </details>
        })}
        {entries.length>5 && <button className="text-sm text-violet-300" onClick={()=>showAll(!all)}>{all?"Show recent only":"Show all reports"}</button>}
      </section>
      <section className={card}><h2 className="mb-5 flex items-center gap-2 text-lg font-semibold"><Trophy size={19} className="text-amber-300"/>Milestones</h2>
        {badges.map(b=><div key={b.label} className="mb-5 flex items-center gap-3"><Award className={b.earned?"text-amber-300":"text-zinc-500"} size={24}/>
          <div className="text-sm">{b.label}<p className="text-xs text-zinc-400">{b.earned?"Earned":"Locked"}</p></div></div>)}
      </section>
    </div>
  </>
}
