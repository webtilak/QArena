import { readRange } from "./readPages"
import { readWithDeadline } from "./readWithDeadline"
import { useEffect, useRef, useState } from "react"
import { Link } from "react-router-dom"
import { supabase } from "../lib/supabase"
import type { Attempt } from "./submission"
import { expectedLabel } from "./reportData"
import "./submission.css"

function Evidence({ticket,onRefresh}:{ticket:number;onRefresh:()=>void}){
  const [src,setSrc]=useState("")
  const [state,setState]=useState<"idle"|"loading"|"error"|"removing"|"uncertain"|"removed">("idle")
  const cancel=useRef<(()=>void)|null>(null)
  useEffect(()=>()=>cancel.current?.(),[])
  const pending=state==="loading" || state==="removing"

  function remove(){
    if(pending || !window.confirm("Permanently delete this screenshot? The submission will remain."))return
    setState("removing")
    // Start only from a confirmed click. A lost reply must never replay the write.
    cancel.current=readWithDeadline(async signal=>{
      if(!supabase)throw Error()
      const {data,error}=await supabase.rpc("qa_remove_image",{p_ticket:ticket}).abortSignal(signal)
      if(error || data!==true)throw Error()
    },()=>{
      setSrc("")
      setState("removed")
    },()=>{
      setSrc("")
      setState("uncertain")
    })
  }

  function load(){
    if(pending)return
    setState("loading")
    cancel.current=readWithDeadline(async signal=>{
      if(!supabase)throw Error()
      const {data,error}=await supabase.from("qa_images").select("jpeg").eq("ticket",ticket)
        .abortSignal(signal).single()
      signal.throwIfAborted()
      if(error || !data?.jpeg)throw Error()
      const image=new Image()
      image.src="data:image/jpeg;base64,"+data.jpeg
      await image.decode()
      return image.src
    },url=>{
      setSrc(url)
      setState("idle")
    },()=>setState("error"))
  }

  if(state==="removed")return <p role="status">Screenshot removed.</p>
  if(state==="uncertain")return <>
    <p role="alert">We couldn’t confirm whether the screenshot was removed. Refresh history to check.</p>
    <button type="button" onClick={onRefresh}>Refresh history</button>
  </>
  return <>{src?<img src={src} alt="Attached defect screenshot"/>:
    <button type="button" disabled={pending} onClick={load}>{state==="loading"?"Opening…":state==="error"?"Retry screenshot":"View screenshot"}</button>}
    <button type="button" disabled={pending} onClick={remove}>{state==="removing"?"Removing…":"Delete screenshot"}</button>
    {state==="error"&&<p role="alert">The screenshot couldn’t be opened. Please try again.</p>}</>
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

const pageSize = 10

function HistoryPage({owner, filter, page, go, onRetry}: HistoryProps) {
  const [result,show]=useState<{rows:Attempt[];hasNext:boolean}|null>(null)
  const [failed,fail]=useState(false)
  useEffect(()=>{
    async function read(signal:AbortSignal){
      const client = supabase
      if(!client)throw Error()
      return readRange<Attempt>(signal, (from, to, options) => {
        let query = client.from("qa_attempts")
          .select("ticket,challenge_id,report_id,created_at,details,feedback,has_image,outcome", options)
          .eq("user_id",owner)
        if(filter!=="All")query=query.eq("outcome",filter)
        return query.order("ticket",{ascending:false}).range(from,to).abortSignal(signal)
      }, row => Number.isSafeInteger(row.ticket) && row.ticket > 0 ? String(row.ticket) : "",
      page * pageSize, pageSize)
    }
    return readWithDeadline(read,show,()=>fail(true))
  },[owner,page,filter])
  const rows = result?.rows
  return <>
    {failed?<button onClick={onRetry}>History unavailable · Retry</button>:!rows?<p>Reading history…</p>:
      !rows.length?<p>No submissions for this filter.</p>:rows.map(row=>{
        const d=row.details
        return <details key={row.ticket}>
          <summary><b>QA-{row.ticket}</b> <span data-result={row.outcome}>{row.outcome}</span> {d.title}</summary>
          <p>{row.challenge_id} · {new Date(row.created_at).toLocaleString()} · {d.severity} · {d.priority}</p>
          <strong>{row.feedback}</strong>
          <dl>{[["Module",d.module],["Description",d.description],["Environment",d.environment+" · "+d.browser],
            ["Preconditions",d.conditions],["Steps",d.steps],["Expected",expectedLabel(row.challenge_id,d.expected)],
            ["Actual",d.actual]].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
          {row.has_image&&<Evidence ticket={row.ticket} onRefresh={onRetry}/>}
          {row.report_id&&<Link to={"/reports?report="+row.report_id}>View original report →</Link>}
          {row.outcome==="Rejected"&&<Link to={"/challenges/"+row.challenge_id}>Try again →</Link>}
        </details>
      })}
    {result&&(page>0||result.hasNext)&&<header><button disabled={!page} onClick={()=>go(page-1)}>Previous</button>
      Page {page+1}<button disabled={!result.hasNext} onClick={()=>go(page+1)}>Next</button></header>}
  </>
}
