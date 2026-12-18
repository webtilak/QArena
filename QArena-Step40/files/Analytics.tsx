import { useEffect, useState, type ReactNode } from "react"
import { Link } from "react-router-dom"
import { ArrowRight, Award, Bug, CheckCircle2, Flame, RefreshCw, Trophy, Zap } from "lucide-react"
import { supabase } from "../lib/supabase"
import { summarize, type Dataset } from "./analyticsData"
import { levelFor } from "./profileTools"
import "./dashboard.css"

type Props = { id: string; name: string; email: string; pendingProfile:boolean; children: ReactNode }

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

export default function Analytics({id,name,email,pendingProfile,children}: Props) {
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
  const [period,setPeriod] = useState(7)
  const [all,setAll] = useState(false)
  if (failed) return <main className="qd">{children}<section className="qd-card" role="alert">
    <h1>Couldn’t load practice data</h1><button className="qd-button" onClick={reload}>Try again</button>
  </section></main>
  if (!data || pendingProfile) return <main className="qd" aria-busy="true">
    <div role="status">Loading dashboard…</div>
    <div className="qd-stats">{[1,2,3,4].map(n=><div key={n} className="qd-loading"/>)}</div>
    <div className="qd-grid"><div className="qd-loading"/><div className="qd-loading"/></div>
  </main>
  const {labs,entries,completed,streak,next,xp,total,max,days}=summarize(data)
  const level=levelFor(xp)
  const visible=days.slice(-period)
  const peak=Math.max(1,...visible.map(d=>d.xp))
  const stats=[
    ["Total XP",xp,"of "+max+" XP",Zap,"#b596ff"],
    ["Bugs found",entries.length,"of "+total+" defects",Bug,"#6cd8fa"],
    ["Completed",completed,"of "+labs.length+" challenges",CheckCircle2,"#61dfb7"],
    ["Practice streak",streak,streak===1?"day":"days",Flame,"#ffb57a"]
  ] as const
  return <main className="qd">
    {children}
    <div className="qd-row qd-intro">
      {avatar && <img width="48" height="48" src={avatar} alt=""/>}
      <div><h1>Welcome back, {name || email.split("@")[0]}</h1>
        <p>Level {level.number} · {level.title}</p></div>
      <button aria-label="Refresh dashboard" className="qd-refresh" onClick={reload}><RefreshCw size={16}/><span>Refresh</span></button>
    </div>
    <div className="qd-stats">{stats.map(([title,value,note,Icon,color])=>
      <section key={title} className="qd-card"><div className="qd-row"><span>{title}</span>
        <i style={{color,background:color+"16"}}><Icon size={18}/></i></div>
        <strong>{value}</strong><p>{note}</p></section>)}</div>
    <div className="qd-grid">
      <section className="qd-card">
        <div className="qd-row qd-wrap"><h2>Practice activity</h2>
          <div className="qd-switch">{[7,14].map(n=><button key={n} data-days={n} aria-pressed={period===n} onClick={()=>setPeriod(n)}>{n} days</button>)}</div>
        </div>
        <p className="qd-total">{visible.reduce((sum,d)=>sum+d.xp,0)} XP earned · Daily totals in IST</p>
        <div className="qd-chart">{visible.map((d,i)=>
          <div key={d.label} role="img" aria-label={d.label+" · "+d.xp+" XP · "+d.bugs+" bugs"} title={d.label+" · "+d.xp+" XP · "+d.bugs+" bugs"}>
            <div className="qd-bar" style={{height:d.xp/peak*100+"%"}}><b>{d.xp}</b></div>
            <small className={period===14 && i%2===0?"qd-skip":""}>{d.label}</small>
          </div>)}</div>
      </section>
      <section className="qd-card qd-next">
        <svg aria-hidden="true" viewBox="0 0 280 220" fill="none" stroke="currentColor">
          {Array.from({length:27},(_,n)=><ellipse key={n} cx="162" cy="98" rx={110-n*2} ry={48+n*.65} transform={"rotate("+(n*3-58)+" 162 98)"}/>)}
        </svg>
        <small>{next?next.bugs?"Continue practising":"Up next":"Practice complete"}</small>
        <h2>{next?.title ?? "All challenges complete"}</h2>
        <p>{next?next.difficulty+" · "+(next.bug_count-next.bugs)+" bugs left · "+(next.max_xp-next.xp)+" XP available":"You found every defect. Revisit any challenge."}</p>
        <Link className="qd-button" to={next?"/challenges/"+next.id:"/challenges"}>
          {next?next.bugs?"Resume":"Start challenge":"Review challenges"}<ArrowRight size={17}/></Link>
      </section>
      <section id="reports" tabIndex={-1} className="qd-card">
        <div className="qd-row"><h2>Recent activity</h2><span>{entries.length} verified</span></div>
        {!entries.length && <p className="qd-empty">Your first verified report will appear here.</p>}
        {entries.slice(0,all?entries.length:5).map(entry=>{
          const report=data.details.find(r=>r.id===entry.report_id)
          const lab=labs.find(l=>l.id===entry.challenge_id)
          return <details key={entry.report_id}><summary>
            <span><b>{report?.title || "Verified report"}</b><small>{lab?.title} · {new Date(entry.verified_at).toLocaleDateString("en-IN",{timeZone:"Asia/Kolkata",day:"numeric",month:"short",year:"numeric"})}</small></span>
            <em>+{entry.xp} XP</em></summary>
            {report?<div><p>Severity · {report.severity} / Priority · {report.priority}</p><b>Steps</b><p>{report.steps}</p><b>Actual result</b><p>{report.actual}</p></div>:<p>Report details unavailable.</p>}
          </details>
        })}
        {entries.length>5 && <button className="qd-more" aria-expanded={all} onClick={()=>setAll(!all)}>{all?"Show fewer":"View all reports"}</button>}
      </section>
      <section className="qd-card"><h2>Challenge progress</h2>
        {labs.map(l=><Link key={l.id} className="qd-lab" to={"/challenges/"+l.id}>
          <span className="qd-row"><b>{l.title}</b><span>{l.bugs}/{l.bug_count}</span></span>
          <span className="qd-track"><span style={{width:l.percent+"%",background:l.done?"#58dcb3":undefined}}/></span>
        </Link>)}
      </section>
    </div>
    <section id="milestones" tabIndex={-1} className="qd-card">
      <div className="qd-row qd-wrap"><h2>Milestones</h2><Link to="/profile">View achievements →</Link></div>
      <p>{level.next?(level.next.xp-xp)+" XP to "+level.next.title:"Highest level reached"}</p>
      <span className="qd-track"><span style={{width:level.progress+"%"}}/></span>
      <div className="qd-badges">{(["First verified report","First challenge complete","All challenges complete"] as const).map((title,i)=>{
        const Icon=i===2?Trophy:Award
        const earned=[entries.length>0,completed>0,completed===labs.length][i]
        return <span key={title} className={earned?"qd-earned":""}><Icon size={17}/>{title} · {earned?"Earned":"Locked"}</span>
      })}</div>
    </section>
  </main>
}
