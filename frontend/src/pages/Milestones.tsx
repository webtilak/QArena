import { readPages } from "../features/readPages"
import { readProgress } from "../features/progressReads"
import type { Lab } from "../features/labProgress"
import { readWithDeadline } from "../features/readWithDeadline"
import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { Award, Bug, CheckCircle2, Flame, Layers, Lock, Trophy, Zap } from "lucide-react"
import { supabase } from "../lib/supabase"
import { useAccount } from "../features/useAccount"
import { levelFor, levels } from "../features/profileTools"
import { collection } from "../features/milestoneData"
import "./milestones.css"

const icons=new Map<string,typeof Award>([["first",Bug],["five",Zap],["one_lab",Award],["streak3",Flame],["all_round",Layers],["complete",Trophy]])
const tabs=["All","Earned","Locked"] as const
const dateFormat=new Intl.DateTimeFormat("en-IN",{day:"numeric",month:"short",year:"numeric",timeZone:"Asia/Kolkata"})

async function load(owner:string,signal:AbortSignal){
  const client=supabase
  if(!client)throw new Error("No client")
  const sync=await client.rpc("qa_sync_badges").abortSignal(signal)
  signal.throwIfAborted()
  if(sync.error)throw sync.error
  const [tx,challenges,streaks,catalog,awards]=await Promise.all([
    readProgress(owner, signal),
    readPages<Lab>(signal, (from, to, options) => client.from("challenges")
      .select("id,bug_count", options).order("id").range(from, to).abortSignal(signal), row => row.id),
    // Only the longest streak contributes to badge progress.
    client.from("user_streaks").select("days_active").eq("user_id",owner)
      .order("days_active",{ascending:false}).range(0,0).abortSignal(signal),
    readPages<{id:string;title:string}>(signal, (from, to, options) => client.from("achievements")
      .select("id,title", options).order("title").order("id").range(from, to).abortSignal(signal), row => row.id),
    readPages<{achievement_id:string;awarded_at:string}>(signal, (from, to, options) =>
      client.from("user_achievements").select("achievement_id,awarded_at", options)
        .eq("user_id",owner).order("achievement_id").range(from, to).abortSignal(signal), row => row.achievement_id)
  ])
  if(streaks.error || !streaks.data)throw new Error("Could not read milestones")
  return collection(tx,challenges,streaks.data,catalog,awards)
}

export default function Milestones(){
  const owner=useAccount()?.id
  return owner ? <BadgeCollection key={owner} owner={owner}/> : null
}

function BadgeCollection({owner}:{owner:string}){
  const [data,setData]=useState<ReturnType<typeof collection>|null>(null)
  const [filter,setFilter]=useState<typeof tabs[number]>("All")
  const [failed,setFailed]=useState(false)
  const [retry,setRetry]=useState(0)
  useEffect(()=>readWithDeadline(signal=>load(owner,signal),setData,()=>setFailed(true)),[owner,retry])
  if(failed)return <main className="qms"><p role="alert">Couldn’t load milestones.</p><button onClick={()=>{setFailed(false);setRetry(n=>n+1)}}>Try again</button></main>
  if(!data)return <main className="qms" aria-busy="true"><p role="status">Loading milestones…</p><div className="qd-loading"/></main>
  const {xp,badges}=data
  const level=levelFor(xp)
  const start=levels[level.number-1]?.xp??0
  const earned=badges.filter(b=>b.date).length
  const locked=badges.length-earned
  const visible=badges.filter(b=>filter==="All"||(filter==="Earned"?!!b.date:!b.date))
  return <main className="qms">
    <h1>Milestones</h1>
    <p>Explore your levels and see how to earn each badge.</p>
    <section className="qms-path" aria-label="Level progression">
      <small>Level {level.number} · {level.title}</small>
      <h2 data-testid="milestone-xp">{xp} XP earned</h2>
      {level.next&&<div className="mt-3 text-sm text-violet-200" data-testid="level-progress">
        This level · {xp-start} / {level.next.xp-start} XP
      </div>}
      {level.next && <progress aria-label="Progress to next level" max={100} value={level.progress}
        style={{display:"block",width:"100%",maxWidth:420,height:8,margin:"12px 0",accentColor:"#c4a9ff"}}/>}
      <p>{level.next?(level.next.xp-xp)+" XP to "+level.next.title:"Highest level reached"}</p>
      <ol>{levels.map((l,i)=><li key={l.title} aria-current={level.number===i+1?"step":undefined} data-reached={xp>=l.xp}>
        <i>{xp>=l.xp?<CheckCircle2 size={18}/>:<Lock size={15}/>}</i>
        <span>{l.title}</span><small>{level.number===i+1 ? "Current · "+xp+" XP" : i===0 ? "Starting level" : xp>=l.xp ? "Reached" : "Unlock at "+l.xp+" XP"}</small>
      </li>)}</ol>
    </section>
    {!level.next&&badges.length>0&&locked===0&&<div className="q50-awards">
      <Trophy size={23} aria-hidden="true"/>
      <div><strong>All {earned} badges earned</strong><p>Keep your streak going with a new question each day.</p></div>
      <Link to="/dashboard#daily-practice">Daily practice →</Link>
    </div>}
    <div className="qms-head"><h2>Badge collection</h2>
      <div role="group" aria-label="Filter badges">{tabs.map((t,i)=><button key={t} aria-pressed={t===filter} onClick={()=>setFilter(t)}>{t} ({[badges.length,earned,locked][i]})</button>)}</div>
    </div>
    <div className="qms-grid" aria-live="polite">
      {visible.map(b=>{
        const Icon=icons.get(b.id)??Award
        return <article key={b.id} data-earned={!!b.date}>
          <div><i><Icon size={26}/></i><small>{b.date?"Earned":"Locked"}</small></div>
          <h3>{b.title}</h3><p>{b.goal?.description}</p>
          <footer>{b.date?<time dateTime={b.date}>Awarded {dateFormat.format(new Date(b.date))}</time>:b.goal?
            <><progress aria-label={b.title} value={b.count} max={b.goal.target}/><span>{b.count} / {b.goal.target}</span></>:"Progress unavailable"}</footer>
          {b.id==="streak3"&&!b.date&&<Link className="mt-3 inline-block text-violet-300 underline" to="/dashboard#daily-practice">Try daily practice →</Link>}
        </article>
      })}
    </div>
    {!visible.length&&<p role="status">{!badges.length?"No badges available.":filter==="Earned"?"Your first verified report earns a badge.":"You’ve earned every badge."}</p>}
    <Link to="/challenges">{locked?"Continue practising":"Browse challenges"} →</Link>
  </main>
}
