import { challenges } from "../data/challenges"
import { draftKey, emptyDraft, readDraft, storeDraft, type Draft } from "./reportDraft"
import "./workspace.css"
import Loading from "@/components/common/Loading"
import { useAccount } from "./useAccount"
import { supabase } from "../lib/supabase"
import { evidence } from "./evidence"
import { useEffect, useRef, useState, type SyntheticEvent } from "react"
import { Link } from "react-router-dom"

import type { ReactNode } from "react"
import { assess, type Lab, type Run, type Report } from "./labs"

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

async function readReports(owner: string, labId: string): Promise<Report[]> {
  if (!supabase) throw new Error("No connection")
  const { data, error } = await supabase.from("bug_reports")
    .select("rule,actual,title,steps,severity,priority").eq("user_id", owner)
    .eq("challenge_id",labId).not("verified_at","is",null).order("created_at")
  if (error) throw error
  return data as Report[]
}

function Workspace({owner, difficulty = "Easy", points = 20, bonus = 0, resetCart, lab, title, category, button, requirements, children}: Props & { owner: string }) {
  const { rules, storage: key } = lab
  const total = lab.defects.length
  const score = (n: number) => n * points + (n === total ? bonus : 0)
  const labId = key.split(".")[1] ?? ""
  const storage=draftKey(owner,labId)
  const [draft,setDraft]=useState(()=>readDraft(storage))
  const [stored,setStored]=useState(true)
  const hasDraft=Object.values(draft).some(Boolean)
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
  useEffect(() => {
    let live = true
    readReports(owner,labId).then(rows => {
      if (live) setReports(rows)
    }).catch(() => {
      if (live) setFailed(true)
    }).finally(() => {
      if (live) setLoading(false)
    })
    return () => { live = false }
  },[owner,labId])
  const [run, setRun] = useState<Run | null>(null)
  const [feedback, setFeedback] = useState("")

  function clearRun() {
    setRun(null)
    setFeedback("")
  }

  function test(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    setFacts(evidence(labId,data))
    setRun(lab.simulate(data))
    setFeedback("")
  }

  async function submit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!run || saving || loading || failed) return
    const data = new FormData(event.currentTarget)
    const read = (name: string) => String(data.get(name) ?? "").trim()
    const title = read("title")
    const steps = read("steps")
    if (!title || !steps) return setFeedback("Enter a title and reproduction steps.")
    const issue = assess(lab, run, read("expected"), reports)
    if (issue) return setFeedback(issue)
    if (!supabase) return setFeedback("Check your Supabase configuration.")
    setSaving(true)
    setFeedback("Saving report…")
    try {
      const {data: added, error} = await supabase.rpc("qa_submit", {
        p_account: owner, p_lab: labId, p_expected: read("expected"), p_evidence: facts,
        p_actual: run.actual, p_title: title, p_steps: steps,
        p_severity: read("severity"), p_priority: read("priority").slice(0,2),
      })
      if (error) {
        setFeedback("Save failed (" + error.code + "). Check your connection and sign-in, then retry.")
        return
      }
      const rows = await readReports(owner,labId)
      setReports(rows)
      if (!rows.some(row => row.rule === run.rule)) {
        setFeedback("No confirmed report returned. Check your session or an existing pending report.")
        return
      }
      setFeedback(added ? "Saved to your account · " + score(rows.length) + " XP in this challenge." : "Already reported. No extra XP.")
      if(added)updateDraft(emptyDraft)
      if(added && rows.length===total){
        drawer.current?.close()
        window.requestAnimationFrame(()=>document.getElementById("qw-complete")?.focus())
      }
    } catch {
      setFeedback("Could not confirm the save. Retry when online. Duplicate submissions earn no extra XP.")
    } finally {
      setSaving(false)
    }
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
          <span>{stored?"Draft saved in this tab":"Draft in memory only. Keep this page open."}</span>
          {confirmClear?<><button disabled={saving} onClick={()=>updateDraft(emptyDraft)}>Confirm discard</button>
            <button onClick={()=>setConfirmClear(false)}>Cancel</button></>:
            <button disabled={saving} onClick={()=>setConfirmClear(true)}>Discard draft</button>}
        </div>}
        {!stored&&!hasDraft&&<p role="alert">Could not clear browser storage. An older draft may return.</p>}
        <form onSubmit={submit} autoComplete="off">
          <fieldset disabled={!run || saving || loading || failed} className="qw-fields grid min-w-0 gap-4 text-sm disabled:opacity-60">
            <label className="qw-full">Defect title
              <input required name="title" value={draft.title} onChange={e=>updateDraft({title:e.target.value})} maxLength={120} className={field} placeholder="What went wrong?"/>
            </label>
            <label>Severity · user impact
              <select required name="severity" value={draft.severity} onChange={e=>updateDraft({severity:e.target.value})} className={field}>
                <option value="" disabled>Select severity</option>
                {["Critical","High","Medium","Low"].map(s => <option key={s}>{s}</option>)}
              </select>
            </label>
            <label>Priority · fix order
              <select required name="priority" value={draft.priority} onChange={e=>updateDraft({priority:e.target.value})} className={field}>
                <option value="" disabled>Select priority</option>
                {["P1 · Urgent","P2 · High","P3 · Normal","P4 · Low"].map(p => <option key={p}>{p}</option>)}
              </select>
            </label>
            <label className="qw-full">Steps to reproduce
              <textarea required rows={3} maxLength={1500} name="steps" value={draft.steps} onChange={e=>updateDraft({steps:e.target.value})} className={field} placeholder="Describe the input conditions and action."/>
            </label>
            <label className="qw-full">Expected result
              <select required name="expected" value={draft.expected} onChange={e=>updateDraft({expected:e.target.value})} className={field}>
                <option value="" disabled>Select the expected behaviour</option>
                {Object.entries(rules).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
              </select>
            </label>
            <label className="qw-full">Actual result · captured from the test
              <input className={field} readOnly value={run?.actual ?? "Run a test first"}/>
            </label>
            <button className={action + " qw-full"}>Submit report</button>
          </fieldset>
        </form>
        <p role="status" className="mt-4 text-violet-300">{saving ? <Loading label="Saving report…" /> : feedback}</p>
      </section>
  )

  return (
    <main className="qw text-white">
      <div className="qw-row text-sm">
        <Link className="text-violet-300" to="/challenges">← Back to Challenges</Link>
        {reports.length>0&&<button className="qw-link" onClick={()=>{history.current?.scrollIntoView();history.current?.focus({preventScroll:true})}}>Confirmed reports ({reports.length}) ↓</button>}
      </div>
      {loading && <p role="status"><Loading label="Loading saved reports…" block /></p>}
      {failed && <p role="alert">Unable to load reports. Check your connection and refresh.</p>}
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
        <div><h2>Challenge complete</h2><p>All {total} defects verified · {score(total)} XP earned</p></div>
        <Link to={nextLab?.path??"/challenges"}>{nextLab?"Next · "+nextLab.title:"Explore challenges"} →</Link>
      </section>}
      <div className="qw-layout">
        <div className="qw-practice">
        <details className="qw-rules" open>
          <summary>Requirements</summary>
          <ul className="my-5 list-disc space-y-3 pl-5 text-sm leading-6 text-zinc-300">
            {requirements}
          </ul>
          <p className="mt-4 text-sm text-zinc-400">Change one input at a time to isolate each defect.</p>
        </details>
        <fieldset disabled={saving} className="min-w-0">
        <form className={panel + " space-y-4"} onSubmit={test} onChange={clearRun} onReset={() => { clearRun(); resetCart?.() }}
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
          <p role="status" className="text-violet-300">{run?.actual}</p>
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
