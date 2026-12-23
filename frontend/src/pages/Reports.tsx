import SubmissionLog from "../features/SubmissionLog"
import { useEffect, useRef, useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { Download, X } from "lucide-react"
import { useAccount } from "../features/useAccount"
import { supabase } from "../lib/supabase"
import { blank, csv, filterRows, formatReport, pageSize, paginate, type Row, type SavedReport } from "../features/reportData"
import "./reports.css"

async function read(owner:string){
  if(!supabase) throw new Error("Missing client")
  const [reports,labs,points]=await Promise.all([
    supabase.from("bug_reports").select("id,challenge_id,title,severity,priority,rule,steps,actual,created_at,verified_at")
      .eq("user_id",owner).order("created_at",{ascending:false}).order("id"),
    supabase.from("challenges").select("id,title"),
    supabase.from("xp_transactions").select("report_id,xp").eq("user_id",owner)
  ])
  if(reports.error||labs.error||points.error) throw new Error("Report query failed")
  const titles=new Map<string,string>(labs.data.map(l=>[l.id,l.title]))
  const xp=new Map<string,number>(points.data.map(t=>[t.report_id,t.xp]))
  return (reports.data as SavedReport[]).map(r=>formatReport(r,titles.get(r.challenge_id)??r.challenge_id,xp.get(r.id)))
}
function download(rows:Row[]){
  const url=URL.createObjectURL(new Blob([csv(rows)],{type:"text/csv;charset=utf-8"}))
  const a=document.createElement("a")
  a.href=url
  a.download="QArena-reports.csv"
  document.body.append(a)
  a.click()
  a.remove()
  window.setTimeout(()=>URL.revokeObjectURL(url),30000)
}
function Detail({row,close}:{row:Row;close:()=>void}){
  const ref=useRef<HTMLDialogElement>(null)
  useEffect(()=>{
    const dialog=ref.current!
    dialog.showModal()
    return ()=>dialog.close()
  },[])
  return <dialog ref={ref} className="qr-detail" aria-labelledby="qr-title" onCancel={e=>{e.preventDefault();close()}}
    onClick={e=>{if(e.target===e.currentTarget)close()}}>
    <article>
      <div className="qr-row"><strong>{row.code}</strong><button onClick={close} aria-label="Close report"><X size={19}/></button></div>
      <h2 id="qr-title">{row.title}</h2>
      <p>{row.challenge} · {row.status} · {row.xp??"—"} XP</p>
      <p>{row.severity} severity · {row.priority} priority · {row.day} IST</p>
      <dl>{[["Steps to reproduce",row.steps],["Expected result (current rule)",row.expected],["Actual result",row.actual],["Report ID",row.id]].map(([label,value])=>
        <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    </article>
  </dialog>
}
export default function Reports(){
  const owner=useAccount()?.id
  const [rows,setRows]=useState<Row[]|null>(null)
  const [error,setError]=useState(false)
  const [retry,setRetry]=useState(0)
  const [f,set]=useState(blank)
  const [page,setPage]=useState(1)
  const [params,change]=useSearchParams()
  const [active,openReport]=useState<string|null>(null)
  const id=active??params.get("report")
  function close(){
    openReport(null)
    if(params.has("report"))change({},{replace:true})
  }
  useEffect(()=>{
    if(!owner)return
    let live=true
    read(owner).then(data=>{if(live)setRows(data)}).catch(()=>{if(live)setError(true)})
    return ()=>{live=false}
  },[owner,retry])
  function update(patch:Partial<typeof blank>){set({...f,...patch});setPage(1)}
  if(error)return <main className="qr"><p role="alert">We couldn’t load your reports.</p><button onClick={()=>{setError(false);setRetry(n=>n+1)}}>Try again</button></main>
  if(!rows)return <main className="qr" aria-busy="true"><p role="status">Loading reports…</p><div className="qd-loading"/></main>
  const selected=rows.find(r=>r.id===id)
  const invalid=Boolean(f.from&&f.to&&f.from>f.to)
  const matches=filterRows(rows,f)
  const pages=Math.ceil(matches.length/pageSize)
  const challenges=new Map(rows.map(r=>[r.challenge_id,r.challenge]))
  return <main className="qr">
    <div className="qr-row"><div><h1>My reports</h1><p>Review your submissions and earned XP.</p></div>
      <button hidden={params.has("attempts")} className="qr-export" disabled={!matches.length} onClick={()=>download(matches)}>
        <Download size={16}/>Export CSV ({matches.length})</button></div>
    <div className="qa48-row"><Link to="/reports" aria-current={params.has("attempts")?undefined:"page"}>Original reports</Link>
      <Link to="/reports?attempts=1" aria-current={params.has("attempts")?"page":undefined}>Submission history →</Link></div>
    {params.has("attempts")&&owner&&<SubmissionLog key={owner} owner={owner}/>}
    {id&&!selected&&<p role="alert">Report unavailable. <button onClick={()=>change({},{replace:true})}>Dismiss</button></p>}
    {selected&&<Detail row={selected} close={close}/>}
    {params.has("attempts")?null:!rows.length?<section className="qr-box"><h2>No reports yet</h2><Link to="/challenges">Start a challenge →</Link></section>:
    <section className="qr-box" aria-label="Report history">
      <div className="qr-filters">
        <label>Search<input type="search" placeholder="Bug ID, title or details" value={f.search} onChange={e=>update({search:e.target.value})}/></label>
        <label>Challenge<select value={f.challenge} onChange={e=>update({challenge:e.target.value})}><option value="">All challenges</option>
          {[...challenges].map(([value,title])=><option key={value} value={value}>{title}</option>)}</select></label>
        {(["severity","priority"] as const).map(k=><label key={k}>{k==="severity"?"Severity":"Priority"}
          <select value={f[k]} onChange={e=>update({[k]:e.target.value})}><option value="">All</option>
            {[...new Set(rows.map(r=>r[k]))].sort().map(v=><option key={v}>{v}</option>)}</select></label>)}
        <label>From (IST)<input type="date" value={f.from} onChange={e=>update({from:e.target.value})}/></label>
        <label>To (IST)<input type="date" value={f.to} onChange={e=>update({to:e.target.value})}/></label>
      </div>
      <div className="qr-row"><p role="status">{matches.length} of {rows.length} reports</p><button onClick={()=>update(blank)}>Clear filters</button></div>
      {invalid?<p role="alert">Choose an end date on or after the start date.</p>:!matches.length?<p>No matching reports. Try clearing the filters.</p>:
      <table aria-label="Submitted reports">
        <thead><tr>{["Defect","Severity","Priority","Status","Submitted · IST","XP"].map(t=><th key={t}>{t}</th>)}</tr></thead>
        <tbody>{paginate(matches,page).map(r=><tr key={r.id}>
          <td><button onClick={()=>openReport(r.id)}><small>{r.code} · {r.challenge}</small>{r.title}</button></td>
          <td data-label="Severity"><span className="qr-tag" data-rank={r.severity}>{r.severity}</span></td>
          <td data-label="Priority">{r.priority}</td><td data-label="Status"><span data-state={r.status}>{r.status}</span></td>
          <td data-label="Submitted">{r.day}</td><td data-label="XP">{r.xp??"—"}</td>
        </tr>)}</tbody>
      </table>}
      {pages>1&&<div className="qr-row"><button disabled={page===1} onClick={()=>setPage(page-1)}>Previous</button>
        <span>Page {page} of {pages}</span><button disabled={page===pages} onClick={()=>setPage(page+1)}>Next</button></div>}
    </section>}
  </main>
}
