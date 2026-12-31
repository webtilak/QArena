import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { ArrowRight, Search } from "lucide-react"
import { labModels } from "../components/common/labModels"
import award from "../assets/arena/award.webp"
import { useAccount } from "../features/useAccount"
import { supabase } from "../lib/supabase"
import { readWithDeadline } from "../features/readWithDeadline"
import { challengeList, filterCards, categories, statuses, emptyFilters } from "../features/challengeList"
import "./challenges.css"

const difficulties=["All","Easy","Medium","Hard"]

export default function Challenges(){
  const owner=useAccount()?.id
  return owner?<Library key={owner} owner={owner}/>:null
}

function Library({owner}:{owner:string}){
  const [library,setLibrary]=useState(()=>challengeList(null))
  const [failed,setFailed]=useState(false)
  const [attempt,retry]=useState(0)
  const [filters,setFilters]=useState(emptyFilters)
  useEffect(()=>{
    async function read(signal:AbortSignal){
      if(!supabase)throw new Error("Missing client")
      const result=await supabase.from("xp_transactions")
        .select("challenge_id,verified_at,xp").eq("user_id",owner).abortSignal(signal)
      if(result.error||!result.data)throw new Error("Could not read progress")
      return challengeList(result.data)
    }
    return readWithDeadline(read,setLibrary,()=>setFailed(true))
  },[owner,attempt])
  function update(patch:Partial<typeof emptyFilters>){setFilters(current=>({...current,...patch}))}
  const {cards,next,stats}=library
  const visible=filterCards(cards,filters)
  const filtered=Boolean(filters.search.trim()||filters.category||filters.status||filters.difficulty!=="All")
  return <main className="qc">
    <div className="qc-heading">
      <h1>Testing Challenges</h1>
      {stats&&<p>{stats.completed} of {stats.labs.length} complete <span>·</span> {stats.xp} / {stats.max} XP</p>}
    </div>
    {failed?<div className="qc-warning" role="alert">Your progress couldn’t load. You can still open a challenge.
      <button onClick={()=>{setFailed(false);retry(n=>n+1)}}>Retry</button></div>
      :!stats?<p role="status" className="qc-pending">Loading your progress…</p>
      :<section className="qc-feature" aria-label="Recommended challenge">
        <img src={next?labModels[next.id]:award} width="140" height="140" alt=""/>
        <div>
          <small>{!next?"All challenges complete":next.progress?.bugs?"Continue practising":"Recommended next"}</small>
          <h2>{next?.title??"You found every defect"}</h2>
          <p>{next&&next.progress?
            (next.bugs-next.progress.bugs)+" bugs remaining · "+(next.xp-next.progress.xp)+" XP available"
            :"Review your reports or revisit a challenge below."}</p>
        </div>
        <Link to={next?.path??"/reports"}>{next?next.action+" challenge":"View my reports"}<ArrowRight size={17}/></Link>
      </section>}
    <div className="qc-controls">
      <label className="qc-search"><Search size={17} aria-hidden="true"/>
        <input type="search" value={filters.search} placeholder="Search challenges..." aria-label="Search challenges"
          onChange={e=>update({search:e.target.value})}/>
      </label>
      <select aria-label="Category" value={filters.category} onChange={e=>update({category:e.target.value})}>
        <option value="">All categories</option>{categories.map(c=><option key={c}>{c}</option>)}
      </select>
      <select aria-label="Progress status" disabled={!stats} value={filters.status} onChange={e=>update({status:e.target.value})}>
        <option value="">All statuses</option>{statuses.map(s=><option key={s}>{s}</option>)}
      </select>
      <div className="difficulty-filters" role="group" aria-label="Difficulty">
        {difficulties.map(d=><button key={d} aria-pressed={d===filters.difficulty} onClick={()=>update({difficulty:d})}>{d}</button>)}
      </div>
    </div>
    <div className="qc-results"><p aria-live="polite">{visible.length} {visible.length===1?"challenge":"challenges"} found</p>
      {filtered&&<button onClick={()=>setFilters(emptyFilters)}>Clear Filters</button>}
    </div>
    {!visible.length&&<section className="qc-empty"><h2>No challenges found</h2><p>Try a different search or clear the filters.</p></section>}
    <div className="qc-grid">
      {visible.map(c=><article key={c.slug} data-lab={c.slug} data-status={c.status}>
        <div className="qc-top">
          <img src={labModels[c.id]} alt="" width="74" height="74"/>
          <span data-difficulty={c.difficulty}>{c.difficulty}</span>
        </div>
        <small>{c.category}</small>
        <h2>{c.title}</h2>
        <p className="qc-description">{c.description}</p>
        {c.progress?<div className="qc-progress">
          <div><b>{c.status}</b><span>{c.progress.percent}%</span></div>
          <progress aria-label={c.title+" defects found"} max={c.bugs} value={c.progress.bugs}/>
          <div><span>{c.progress.bugs}/{c.bugs} bugs found</span><span>{c.progress.xp}/{c.xp} XP</span></div>
          <p>{c.progress.done?"All XP earned":(c.xp-c.progress.xp)+" XP remaining"}</p>
        </div>:<p className="qc-progress">{c.bugs} bugs · {c.xp} XP available in total</p>}
        <Link to={c.path} aria-label={c.action+" "+c.title}>{c.action} Challenge<ArrowRight size={16}/></Link>
      </article>)}
    </div>
  </main>
}
