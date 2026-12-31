import { readWithDeadline } from "./readWithDeadline"
import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { supabase } from "../lib/supabase"
import type { Attempt } from "./submission"
import { expectedLabel } from "./reportData"
import "./submission.css"

function Evidence({ticket}:{ticket:number}){
  const [src,set]=useState("")
  const [error,warn]=useState(false)
  const [pending,busy]=useState(false)
  async function remove(){
    if(!supabase||pending||!window.confirm("Permanently delete this screenshot? The submission will remain."))return
    busy(true);warn(false)
    try{
      const {data,error}=await supabase.rpc("qa_remove_image",{p_ticket:ticket})
      if(error||!data)throw Error()
      set("removed")
    }catch{warn(true)}finally{busy(false)}
  }
  async function load(){
    set("loading")
    try{
      if(!supabase)throw Error()
      const {data,error}=await supabase.from("qa_images").select("jpeg").eq("ticket",ticket).single()
      if(error||!data?.jpeg)throw Error()
      set("data:image/jpeg;base64,"+data.jpeg)
    }catch{set("error")}
  }
  if(src==="removed")return <p>Screenshot removed.</p>
  return <>{src.startsWith("data:")?<img src={src} alt="Attached defect screenshot"/>:
    <button type="button" disabled={pending||src==="loading"} onClick={load}>{src==="loading"?"Opening…":src==="error"?"Retry screenshot":"View screenshot"}</button>}
    <button disabled={pending||src==="loading"} onClick={remove}>Delete screenshot</button>
    {error&&<p role="alert">Could not remove screenshot. Refresh and try again.</p>}</>
}

export default function SubmissionLog({owner}:{owner:string}){
  const [filter,choose]=useState("All")
  const [page,go]=useState(0)
  const [retry,refresh]=useState(0)
  return <section className="qa48 log48" aria-label="Submission history">
    <header><strong>Submission history</strong><select aria-label="Submission outcome" value={filter}
      onChange={e=>{choose(e.target.value);go(0)}}>
      {["All","Accepted","Rejected","Duplicate"].map(s=><option key={s}>{s}</option>)}</select></header>
    <p>Includes every attempt since the reporting update. Earlier reports remain in the original list.</p>
    <HistoryPage key={JSON.stringify([owner, filter, page, retry])}
      owner={owner} filter={filter} page={page} go={go} onRetry={()=>refresh(retry+1)} />
  </section>
}

type HistoryProps = {
  owner: string
  filter: string
  page: number
  go: (page: number) => void
  onRetry: () => void
}

function HistoryPage({owner, filter, page, go, onRetry}: HistoryProps) {
  const [rows,show]=useState<Attempt[]|null>(null)
  const [failed,fail]=useState(false)
  useEffect(()=>{
    async function read(signal:AbortSignal){
      if(!supabase)throw Error()
      let query=supabase.from("qa_attempts").select("ticket,challenge_id,report_id,created_at,details,feedback,has_image,outcome").eq("user_id",owner)
      if(filter!=="All")query=query.eq("outcome",filter)
      const {data,error}=await query.order("ticket",{ascending:false}).range(page*10,page*10+10).abortSignal(signal)
      if(error || !data)throw Error()
      return data as Attempt[]
    }
    return readWithDeadline(read,show,()=>fail(true))
  },[owner,page,filter])
  return <>
    {failed?<button onClick={onRetry}>History unavailable · Retry</button>:!rows?<p>Reading history…</p>:
      !rows.length?<p>No submissions for this filter.</p>:rows.slice(0,10).map(row=>{
        const d=row.details
        return <details key={row.ticket}>
          <summary><b>QA-{row.ticket}</b> <span data-result={row.outcome}>{row.outcome}</span> {d.title}</summary>
          <p>{row.challenge_id} · {new Date(row.created_at).toLocaleString()} · {d.severity} · {d.priority}</p>
          <strong>{row.feedback}</strong>
          <dl>{[["Module",d.module],["Description",d.description],["Environment",d.environment+" · "+d.browser],
            ["Preconditions",d.conditions],["Steps",d.steps],["Expected",expectedLabel(row.challenge_id,d.expected)],
            ["Actual",d.actual]].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
          {row.has_image&&<Evidence ticket={row.ticket}/>}
          {row.report_id&&<Link to={"/reports?report="+row.report_id}>View original report →</Link>}
          {row.outcome==="Rejected"&&<Link to={"/challenges/"+row.challenge_id}>Try again →</Link>}
        </details>
      })}
    {rows&&(page>0||rows.length>10)&&<header><button disabled={!page} onClick={()=>go(page-1)}>Previous</button>
      Page {page+1}<button disabled={rows.length<=10} onClick={()=>go(page+1)}>Next</button></header>}
  </>
}
