import { readPages } from "./readPages"
import { readWithDeadline } from "./readWithDeadline"
import { limits, validateReport, type TextField } from "./reportValidation"
import {browserName, devices, modules, impact, screenshot, type Receipt} from "./submission"
import "./submission.css"
import { challenges } from "../data/challenges"
import { draftKey, emptyDraft, readDraft, storeDraft, type Draft } from "./reportDraft"
import "./workspace.css"
import Loading from "@/components/common/Loading"
import { useAccount } from "./useAccount"
import { supabase } from "../lib/supabase"
import { evidence } from "./evidence"
import { useCallback, useEffect, useRef, useState, type SyntheticEvent } from "react"
import { Link } from "react-router-dom"

import type { ReactNode } from "react"
import { assess, type Lab, type Run, type Report } from "./labs"

const unconfirmed = "Save unconfirmed. Check submission history before retrying."

function isReceipt(value: unknown): value is Receipt {
  if (!value || typeof value !== "object") return false
  const { ticket, outcome, feedback } = value as Partial<Receipt>
  return typeof ticket === "number" && Number.isSafeInteger(ticket) && ticket > 0 &&
    (outcome === "Accepted" || outcome === "Duplicate" || outcome === "Rejected") &&
    typeof feedback === "string"
}

const panel = "rounded-2xl border border-white/10 bg-[#111114] p-5 sm:p-7"
const field = "mt-2 block w-full rounded-xl border border-white/15 bg-[#09090c] p-3 text-white focus:outline-violet-400"
const action = "rounded-xl bg-violet-600 px-5 py-3 font-semibold hover:bg-violet-500 disabled:opacity-40"

type Props = {
  difficulty?: string
  points?: number
  bonus?: number
  resetCart?: () => void
  lab: Lab
  title: string
  category: string
  button: string
  requirements: ReactNode
  children: ReactNode
}

export default function ChallengeLab(props: Props) {
  const user = useAccount()
  if (user === undefined) return <p className="p-8" role="status"><Loading label="Restoring session…" block /></p>
  if (!user) return null
  const owner = user.id
  return <Workspace key={owner + props.lab.storage} {...props} owner={owner}/>
}

async function readReports(owner: string, labId: string, signal: AbortSignal) {
  const client = supabase
  if (!client) throw new Error("No connection")
  // Each verified rule is unique for this account and challenge.
  return readPages<Report>(signal, (from, to, options) => client.from("bug_reports")
    .select("rule,actual,title,steps,severity,priority", options)
    .eq("user_id", owner).eq("challenge_id", labId).not("verified_at","is",null)
    .order("created_at").order("id").range(from,to).abortSignal(signal), row => row.rule)
}

function Workspace({owner, difficulty = "Easy", points = 20, bonus = 0, resetCart, lab, title, category, button, requirements, children}: Props & { owner: string }) {
  const { rules, storage: key } = lab
  const total = lab.defects.length
  const score = useCallback((n: number) => n * points + (n === total ? bonus : 0), [points, total, bonus])
  const labId = key.split(".")[1] ?? ""
  const storage=draftKey(owner,labId)
  const [draft,setDraft]=useState(()=>readDraft(storage))
  const [stored,setStored]=useState(true)
  const [image,attach]=useState<string|null>(null)
  const [imageError,warnImage]=useState("")
  const [encoding,encode]=useState(false)
  const [receipt,record]=useState<Receipt|null>(null)
  const [checked,setChecked]=useState(false)
  const browser=browserName(navigator.userAgent)
  const preparation=useRef<(() => void) | null>(null)
  useEffect(() => () => preparation.current?.(), [])
  function cancelPreparation(){
    preparation.current?.()
    preparation.current=null
    encode(false)
  }
  function prepare(file:File){
    if(preparation.current)return
    record(null);setFeedback("");encode(true);warnImage("")
    function finish(next:string|null, reason=""){
      preparation.current=null
      encode(false)
      if(next)attach(next)
      else warnImage(reason+(image?" Your previous screenshot is still attached.":""))
    }
    preparation.current=readWithDeadline(async signal=>{
      try{return {jpeg:await screenshot(file,signal),reason:""}}
      catch(error){
        const reason=error instanceof Error && error.name==="UploadError"
          ? error.message : "This file could not be opened. Choose a working image."
        return {jpeg:null,reason}
      }
    }, result=>finish(result.jpeg,result.reason),
    ()=>finish(null,"Preparing the screenshot took too long. Try again or submit without a new image."))
  }
  const hasDraft=!!image||Object.values(draft).some(Boolean)
  const [mobile,setMobile]=useState(()=>window.matchMedia("(max-width: 919px)").matches)
  const drawer=useRef<HTMLDialogElement>(null)
  const history=useRef<HTMLElement>(null)
  const [confirmClear,setConfirmClear]=useState(false)
  useEffect(()=>{
    const media=window.matchMedia("(max-width: 919px)")
    const resize=()=>setMobile(media.matches)
    media.addEventListener("change",resize)
    return ()=>media.removeEventListener("change",resize)
  },[])
  useEffect(()=>{
    if(stored||!hasDraft)return
    const warn=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue=true}
    window.addEventListener("beforeunload",warn)
    return ()=>window.removeEventListener("beforeunload",warn)
  },[stored,hasDraft])
  function updateDraft(patch:Partial<Draft>){
    if(patch===emptyDraft){attach(null);warnImage("");setChecked(false)}
    else {record(null);setFeedback("")}
    const next={...draft,...patch}
    setConfirmClear(false)
    setDraft(next)
    setStored(storeDraft(storage,next))
  }
  const index=challenges.findIndex(c=>c.path==="/challenges/"+labId)
  const nextLab=index<0?undefined:challenges.slice(index+1).find(c=>c.available)
  const [reports, setReports] = useState<Report[]>([])
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [saving, setSaving] = useState(false)
  const [facts, setFacts] = useState<Record<string,unknown>>({})
  const [run, setRun] = useState<Run | null>(null)
  const [feedback, setFeedback] = useState("")
  const [request, refresh] = useState<{rule?:string; added?:boolean}>({})

  // Only reads are retried. A confirmed ticket must never cause a second submission.
  useEffect(() => {
    async function load(signal: AbortSignal) {
      const rows = await readReports(owner, labId, signal)
      if (request.rule && !rows.some(row => row.rule === request.rule))
        throw new Error("Confirmed report missing")
      return rows
    }
    return readWithDeadline(load, rows => {
      setReports(rows)
      setLoading(false)
      if (!request.rule) return
      setFeedback(request.added ? "Saved to your account · " + score(rows.length) + " XP in this challenge." : "Already reported. No extra XP.")
      if (request.added && rows.length === total) {
        drawer.current?.close()
        window.requestAnimationFrame(()=>document.getElementById("qw-complete")?.focus())
      }
    }, () => {
      setLoading(false)
      setFailed(true)
      drawer.current?.close()
    })
  }, [owner, labId, request, score, total])

  function retryReports() {
    setFailed(false)
    setLoading(true)
    refresh(previous => ({...previous}))
  }

  const [snapshot,setSnapshot]=useState("")
  const sending=useRef<(() => void) | null>(null)
  useEffect(() => () => sending.current?.(), [])
  const practiceForm=useRef<HTMLFormElement>(null)
  function revisit(){
    const form=practiceForm.current
    if(!form)return
    if(labId!=="exam"||form.querySelector("[data-testid=exam-counts]"))form.reset()
    form.focus()
    form.scrollIntoView({block:"start"})
  }
  function clearRun() {
    setSnapshot("")
    record(null)
    setRun(null)
    setFeedback("")
  }

  function test(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    record(null)
    if(labId==="exam"&&!data.get("eventText")){
      clearRun()
      setFeedback("Start the exam before capturing an observation.")
      return
    }
    setSnapshot(String(data.get("eventSnapshot")??""))
    setFacts(evidence(labId,data))
    setRun(lab.simulate(data))
    setFeedback("")
  }

  const errors=validateReport(draft)
  function attributes(key:keyof Draft){
    return {
      "aria-label":({
        title:"Defect title",description:"Description",conditions:"Preconditions",steps:"Steps to reproduce",
        severity:"Severity · user impact",priority:"Priority · fix order",module:"Module",
        environment:"Environment",expected:"Expected result"
      })[key],
      "aria-invalid":checked && !!errors[key],
      "aria-describedby":"qw-hint-"+key,
    }
  }
  function hint(key:keyof Draft){
    const error=checked && errors[key]
    const range=key in limits?limits[key as TextField]:undefined
    const length=draft[key].length
    return <span className="qw-hint" id={"qw-hint-"+key} aria-live="polite">
      {error?<span className="qw-error">{error}</span>:
        range&&range[0]>1?<span>Minimum {range[0]} characters</span>:null}
      {range&&<span className="qw-count" aria-live="off" data-limit={length>=range[1]}>
        {length>=range[1]?"Limit reached · ":""}{length} / {range[1]}
      </span>}
    </span>
  }

  function submit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!run || saving || sending.current || loading || failed) return
    const data = new FormData(event.currentTarget)
    const read = (name: string) => String(data.get(name) ?? "").trim()
    const title = read("title")
    const steps = read("steps")
    if(encoding)return
    setChecked(true)
    const invalid=Object.keys(errors)[0]
    if(invalid){
      record(null)
      setFeedback("")
      const form=event.currentTarget
      window.requestAnimationFrame(()=>{
        const first=form.querySelector<HTMLElement>('[name="'+invalid+'"]')
        first?.focus({preventScroll:true})
        first?.scrollIntoView({block:"center",behavior:"instant"})
      })
      return
    }
    const issue=assess(lab,run,read("expected"),reports)
    const client = supabase
    if (!client) return setFeedback("Check your Supabase configuration.")
    setSaving(true)
    record(null)
    setFeedback("Submitted · checking evidence…")
    function finish() {
      sending.current=null
      setSaving(false)
    }
    // One write per click. Aborting the wait cannot guarantee a server rollback.
    sending.current=readWithDeadline(async signal => {
      const {data: result,error}=await client.rpc("qa_file_report",{
        p_account:owner,p_lab:labId,p_evidence:facts,p_image:image,
        p_details:{title,steps,actual:run.actual,expected:read("expected"),severity:read("severity"),
          priority:read("priority").slice(0,2),module:read("module"),description:read("description"),
          conditions:read("conditions"),environment:read("environment"),browser}
      }).abortSignal(signal)
      if(error?.code==="QA429")return "Please wait one minute before submitting again."
      if(error?.code==="QA413")return "50 screenshots saved. Remove this image to submit without it."
      if(error || !isReceipt(result))throw Error("Unconfirmed submission")
      return result
    }, saved => {
      finish()
      if(typeof saved==="string")return setFeedback(saved)
      record(saved)
      if(saved.outcome==="Rejected"){
        const mismatch=run.rule!==read("expected") && lab.defects.includes(run.rule)
        setFeedback(mismatch
          ? "The selected requirement does not match this test. Review the expected result and try again."
          : issue&&!issue.startsWith("Already")?issue:saved.feedback)
        return
      }
      const added=saved.outcome==="Accepted"
      if(added)updateDraft(emptyDraft)
      setFeedback(saved.feedback)
      setReports([])
      setLoading(true)
      refresh({rule:run.rule, added})
    }, () => {
      finish()
      setFeedback(unconfirmed)
    })
  }

  const reportPanel=(
    <section className={panel+" qw-report"}>
      <div className="qw-row">
        <h2 id="qw-report-title">Report a bug</h2>
        {mobile&&<button type="button" className="qw-link" onClick={()=>drawer.current?.close()}>Close</button>}
      </div>
        <p className="my-3 text-sm text-zinc-400">Drafts stay in this browser tab. Use demo values only. Keep passwords and personal data out of reports and coupon codes.</p>
        {!run && !loading && !failed && (
          <p className="mb-4 rounded-xl bg-violet-500/10 p-3 text-sm text-violet-200">
            Select <strong>{button}</strong> in the practice application to unlock this form.
          </p>
        )}
        {hasDraft&&<div className="qw-draft">
          <span>{stored?"Draft · text stays in this tab. Reattach images after reloading.":"Draft in memory only. Keep this page open."}</span>
          {confirmClear?<><button disabled={saving||encoding} onClick={()=>{updateDraft(emptyDraft);record(null);setFeedback("")}}>Confirm discard</button>
            <button onClick={()=>setConfirmClear(false)}>Cancel</button></>:
            <button disabled={saving} onClick={()=>setConfirmClear(true)}>Discard draft</button>}
        </div>}
        {!stored&&!hasDraft&&<p role="alert">Could not clear browser storage. An older draft may return.</p>}
        <form noValidate onSubmit={submit} autoComplete="off">
          <fieldset disabled={!run || saving || loading || failed} className="qw-fields grid min-w-0 gap-4 text-sm disabled:opacity-60">
            <div className="qw-full qa48-step">01 · Issue details</div>
            <small className="qw-full qw-required">Fields marked * are required.</small>
            <label className="qw-full">Defect title<span className="qw-star" aria-hidden="true"> *</span>
              <input required {...attributes("title")} name="title" value={draft.title} onChange={e=>updateDraft({title:e.target.value})} maxLength={limits.title[1]} className={field} placeholder="What went wrong?"/>
            {hint("title")}</label>
            <label className="qw-full">Description<span className="qw-star" aria-hidden="true"> *</span>
              <textarea required {...attributes("description")} name="description" rows={2} maxLength={limits.description[1]} value={draft.description} onChange={e=>updateDraft({description:e.target.value})} className={field} placeholder="What is affected and how?"/>
            {hint("description")}</label>
            <label>Module<span className="qw-star" aria-hidden="true"> *</span><select required {...attributes("module")} name="module" className={field} value={draft.module} onChange={e=>updateDraft({module:e.target.value})}>
              <option disabled value="">Select area</option>{modules.map(m=><option key={m}>{m}</option>)}</select>{hint("module")}</label>
            <label>Environment<span className="qw-star" aria-hidden="true"> *</span><select required {...attributes("environment")} name="environment" className={field} value={draft.environment} onChange={e=>updateDraft({environment:e.target.value})}>
              <option disabled value="">Select device</option>{devices.map(m=><option key={m}>{m}</option>)}</select>{hint("environment")}</label>
            <p className="qw-full qa48-hint">Browser · {browser} (estimated)</p>
            <label>Severity · user impact<span className="qw-star" aria-hidden="true"> *</span>
              <select required {...attributes("severity")} name="severity" value={draft.severity} onChange={e=>updateDraft({severity:e.target.value})} className={field}>
                <option value="" disabled>Select severity</option>
                {["Critical","High","Medium","Low"].map(s => <option key={s}>{s}</option>)}
              </select>
            {hint("severity")}</label>
            <label>Priority · fix order<span className="qw-star" aria-hidden="true"> *</span>
              <select required {...attributes("priority")} name="priority" value={draft.priority} onChange={e=>updateDraft({priority:e.target.value})} className={field}>
                <option value="" disabled>Select priority</option>
                {["P1 · Urgent","P2 · High","P3 · Normal","P4 · Low"].map(p => <option key={p}>{p}</option>)}
              </select>
            {hint("priority")}</label>
            <p className="qw-full qa48-hint">{impact(draft.severity)} {draft.severity==="Low"&&draft.priority.startsWith("P1")?"Check whether a minor issue really needs an urgent fix.":""}</p>
            <div className="qw-full qa48-step">02 · Reproduction</div>
            <label className="qw-full">Preconditions<span className="qw-star" aria-hidden="true"> *</span>
              <textarea required {...attributes("conditions")} name="conditions" rows={2} maxLength={limits.conditions[1]} value={draft.conditions} onChange={e=>updateDraft({conditions:e.target.value})} className={field} placeholder="Starting state or None"/>
            {hint("conditions")}</label>
            <label className="qw-full">Steps to reproduce<span className="qw-star" aria-hidden="true"> *</span>
              <textarea required {...attributes("steps")} rows={3} maxLength={limits.steps[1]} name="steps" value={draft.steps} onChange={e=>updateDraft({steps:e.target.value})} className={field} placeholder="Describe the input conditions and action."/>
            {hint("steps")}</label>
            <label className="qw-full">Expected result<span className="qw-star" aria-hidden="true"> *</span>
              <select required {...attributes("expected")} name="expected" value={draft.expected} onChange={e=>updateDraft({expected:e.target.value})} className={field}>
                <option value="" disabled>Select the expected behaviour</option>
                {Object.entries(rules).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
              </select>
            {hint("expected")}</label>
            <label className="qw-full">Actual result · captured from the test
              {snapshot&&run?<textarea className={field} readOnly rows={3} value={run.actual}/>:
                <input className={field} readOnly value={run?.actual ?? "Run a test first"}/>}
            </label>
            {snapshot&&run&&<div className="qw-full q50-event">
              <b>Captured for this report</b><p>{snapshot}</p>
              <small>Capture again to use a different observation.</small>
            </div>}
            <div className="qa48 qw-full">
              <label>Screenshot · optional
                <input disabled={encoding} type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{
                  const file=e.target.files?.[0];e.target.value="";if(file)prepare(file)
                }}/>
              </label>
              <small>PNG, JPG or WebP up to 5 MB. Crop personal details. Each submission keeps its own copy, including retries.</small>
              {encoding&&<div className="qa48-row">
                <p role="status">Preparing screenshot…</p>
                <button type="button" onClick={cancelPreparation}>Cancel preparation</button>
              </div>}
              {imageError&&<p className="qw-error" role="alert">{imageError}</p>}
              {image&&<><img src={"data:image/jpeg;base64,"+image} alt="Screenshot preview"/>
                <button type="button" disabled={encoding} onClick={()=>{record(null);setFeedback("");attach(null);warnImage("")}}>Remove screenshot</button></>}
            </div>
            <button disabled={encoding} className={action + " qw-full"}>{saving?"Saving…":"Submit report"}</button>
          </fieldset>
        </form>
        <p role="status" className="mt-4 text-violet-300">{feedback}</p>
        {feedback===unconfirmed&&<Link className="qw-link" to="/reports?attempts=1" target="_blank" rel="noopener">
          Open submission history in a new tab ↗
        </Link>}
        {receipt&&<div className="qa48"><b>QA-{receipt.ticket}</b> <span data-result={receipt.outcome}>{receipt.outcome}</span>
          <div className="q50-reward" data-testid="ticket-reward">
            {receipt.outcome==="Accepted"?"+"+points+" XP for this report":"0 XP for this attempt"}
          </div>
          <Link to="/reports?attempts=1">Submission history →</Link></div>}
      </section>
  )

  return (
    <main className="qw text-white">
      <div className="qw-row text-sm">
        <Link className="text-violet-300" to="/challenges">← Back to Challenges</Link>
        {reports.length>0&&<button className="qw-link" onClick={()=>{history.current?.scrollIntoView();history.current?.focus({preventScroll:true})}}>Confirmed reports ({reports.length}) ↓</button>}
      </div>
      {loading && <p role="status"><Loading label="Loading saved reports…" block={!request.rule} /></p>}
      {failed && <div role="alert" className="qw-row">
        <p>{request.rule ? "Ticket saved. Couldn’t refresh challenge progress." : "Unable to load confirmed reports."}</p>
        <button type="button" className={action} onClick={retryReports}>Retry reports</button>
      </div>}
      <header className="qw-header">
        <div>
          <p className="qw-label">{difficulty} · {category}</p>
          <h1 className="font-heading">{title}</h1>
        </div>
        <div className={loading || failed ? "hidden" : "w-full sm:w-64"}>
          <div className="flex justify-between text-sm">
            <span>{reports.length} of {total} bugs</span>
            <strong className="text-amber-300">{score(reports.length)} / {score(total)} XP</strong>
          </div>
          <progress aria-label="Defects found" className="mt-2 h-2 w-full accent-violet-500" max={total} value={reports.length}/>
        </div>
      </header>
      {!loading&&!failed&&reports.length===total&&<section id="qw-complete" tabIndex={-1} className="qw-complete" aria-label="Challenge complete">
        <div className="qw-finish-copy">
          <h2>Challenge complete</h2>
          <p>All {total} defects verified · {score(total)} XP earned</p>
          <div className="q50-total">Challenge total · {total} × {points} XP{bonus>0&&<> + {bonus} XP completion bonus</>} = {score(total)} XP</div>
          {receipt?.outcome==="Accepted"&&<Link className="qw-ticket" to="/reports?attempts=1">
            QA-{receipt.ticket} · Accepted · +{points} XP for this report <span aria-hidden="true">↗</span>
          </Link>}
        </div>
        <Link className="qw-next" to={nextLab?.path??"/challenges"}>
          {nextLab?"Next · "+nextLab.title:"Explore challenges"} <span aria-hidden="true">→</span>
        </Link>
      </section>}
      {!loading&&!failed&&reports.length===total&&<nav className="q50-actions" aria-label="After completion">
        <button type="button" disabled={saving} onClick={revisit}>Practice again</button>
        <button type="button" onClick={()=>history.current?.focus()}>View reports</button>
        <Link to="/milestones">Milestones</Link>
        {nextLab&&<Link to="/challenges">Explore challenges</Link>}
      </nav>}
      <div className="qw-layout">
        <div className="qw-practice">
        <details className="qw-rules" open>
          <summary>Requirements</summary>
          <ul className="my-5 list-disc space-y-3 pl-5 text-sm leading-6 text-zinc-300">
            {requirements}
          </ul>
          <p className="mt-4 text-sm text-zinc-400">Change one input at a time to isolate each defect.</p>
        </details>
        <fieldset disabled={saving || (loading && !!request.rule)} className="min-w-0">
        <form ref={practiceForm} tabIndex={-1} className={panel + " space-y-4"} onSubmit={test} onChange={clearRun} onReset={() => { clearRun(); resetCart?.() }}
          onClickCapture={event => {
            if (resetCart && event.target instanceof Element && event.target.closest('button[type="button"]')) clearRun()
          }} autoComplete="off">
          <h2>Practice application</h2>
          <p className="text-sm text-zinc-400">Use dummy data only. This is a simulation.</p>
          {children}
          <div className="flex flex-wrap gap-3">
            <button className={action + " flex-1"}>{button}</button>
            <button className="rounded-xl border border-white/15 px-4" type="reset">Reset</button>
          </div>
          <p role="status" className="text-violet-300">{run?.actual??(labId==="exam"&&!run?feedback:"")}</p>
        </form>
        </fieldset>
        </div>
        {mobile?<dialog className="qw-drawer" ref={drawer} aria-labelledby="qw-report-title"
          onClose={()=>setConfirmClear(false)}>{reportPanel}</dialog>:reportPanel}
      </div>
      {mobile&&<div className="qw-bottom">
        <button className={action} onClick={()=>drawer.current?.showModal()}>{hasDraft?"Continue draft":"Report a bug"}</button>
      </div>}
      {reports.length > 0 && <section ref={history} tabIndex={-1} className={panel+" qw-history"}>
        <h2 className="mb-4">Confirmed reports · {reports.length}</h2>
        {reports.map((r, i) => (
          <details key={r.rule} className="border-t border-white/10 py-4 text-sm leading-7 wrap-anywhere">
            <summary className="cursor-pointer font-medium">BUG-00{i+1} · {r.title}</summary>
            <p className="text-violet-300">Confirmed · {r.severity} severity · {r.priority}</p>
            <p className="whitespace-pre-wrap">Steps — {r.steps}</p>
            <p>Expected — {rules[r.rule]}</p><p>Actual — {r.actual}</p>
          </details>
        ))}
      </section>}
    </main>
  )
}
