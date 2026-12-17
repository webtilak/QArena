import Loading from "@/components/common/Loading"
import { useAccount } from "./useAccount"
import { supabase } from "../lib/supabase"
import { evidence } from "./evidence"
import { useEffect, useState, type SyntheticEvent } from "react"
import { Link } from "react-router-dom"

import type { ReactNode } from "react"
import { assess, loadReports, type Lab, type Run, type Report } from "./labs"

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
  const owner = user?.id ?? ""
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
  const [reports, setReports] = useState<Report[]>(() => owner ? [] : loadReports(lab))
  const [loading, setLoading] = useState(!!owner)
  const [failed, setFailed] = useState(false)
  const [saving, setSaving] = useState(false)
  const [facts, setFacts] = useState<Record<string,unknown>>({})
  useEffect(() => {
    if (!owner) return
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
  const [temporary, setTemporary] = useState(false)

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
    const form = event.currentTarget
    const data = new FormData(event.currentTarget)
    const read = (name: string) => String(data.get(name) ?? "").trim()
    const title = read("title")
    const steps = read("steps")
    if (!title || !steps) return setFeedback("Enter a title and reproduction steps.")
    const issue = assess(lab, run, read("expected"), reports)
    if (issue) return setFeedback(issue)
    const next = [...reports, { ...run, title, steps, severity: read("severity"), priority: read("priority") }]
    if (owner) {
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
          setFeedback("Save failed (" + error.code + "). Check your session and Step 16 SQL, then retry.")
          return
        }
        const rows = await readReports(owner,labId)
        setReports(rows)
        if (!rows.some(row => row.rule === run.rule)) {
          setFeedback("No confirmed report returned. Check your session or an existing pending report.")
          return
        }
        setFeedback(added ? "Saved to your account · " + score(rows.length) + " XP in this challenge." : "Already reported. No extra XP.")
        form.reset()
      } catch {
        setFeedback("Could not confirm the save. Retry when online. Duplicate submissions earn no extra XP.")
      } finally {
        setSaving(false)
      }
      return
    }
    setReports(next)
    try {
      localStorage.setItem(key, JSON.stringify(next))
      setTemporary(false)
    } catch {
      setTemporary(true)
    }
    setFeedback(next.length === total ? `All defects found! ${score(total)} XP earned.` : `Defect confirmed. +${points} XP`)
    event.currentTarget.reset()
  }

  return (
    <main className="mx-auto max-w-6xl space-y-7 px-5 py-10 text-white">
      <Link className="text-sm text-violet-300" to="/challenges">← Back to Challenges</Link>
      {loading && <p role="status"><Loading label="Loading saved reports…" block /></p>}
      {failed && <p role="alert">Unable to load reports. Check your connection and refresh.</p>}
      <p className="text-sm text-violet-300">{owner ? "Account practice · Reports saved to Supabase" : "Guest practice · Shared on this browser only"}</p>
      <header className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="mb-2 text-sm text-emerald-400">{difficulty} · {category}</p>
          <h1 className="font-heading text-4xl font-bold">{title}</h1>
        </div>
        <div className={loading || failed ? "hidden" : "w-full sm:w-64"}>
          <div className="flex justify-between text-sm">
            <span>{reports.length} of {total} bugs</span>
            <strong className="text-amber-300">{score(reports.length)} / {score(total)} XP</strong>
          </div>
          <progress aria-label="Defects found" className="mt-2 h-2 w-full accent-violet-500" max={total} value={reports.length}/>
        </div>
      </header>
      <div className="grid gap-5 md:grid-cols-2">
        <section className={panel}>
          <h2 className="text-xl font-semibold">01 · Requirements</h2>
          <ul className="my-5 list-disc space-y-3 pl-5 text-sm leading-6 text-zinc-300">
            {requirements}
          </ul>
          <p className="mt-4 text-sm text-zinc-400">Change one input at a time to isolate each defect.</p>
        </section>
        <fieldset disabled={saving} className="min-w-0">
        <form className={panel + " space-y-4"} onSubmit={test} onChange={clearRun} onReset={() => { clearRun(); resetCart?.() }}
          onClickCapture={event => {
            if (resetCart && event.target instanceof Element && event.target.closest('button[type="button"]')) clearRun()
          }} autoComplete="off">
          <h2 className="text-xl font-semibold">02 · Practice application</h2>
          <p className="text-sm text-zinc-400">Use dummy data only. This is a simulation.</p>
          {children}
          <div className="flex gap-3">
            <button className={action + " flex-1"}>{button}</button>
            <button className="rounded-xl border border-white/15 px-4" type="reset">Reset</button>
          </div>
          <p role="status" className="text-violet-300">{run?.actual}</p>
        </form>
        </fieldset>
      </div>
      <section className={panel}>
        <h2 className="text-xl font-semibold">03 · Report a bug</h2>
        <p className="my-3 text-sm text-zinc-400">Keep passwords and personal data out of reports and coupon codes. Use demo values only.</p>
        {!run && !loading && !failed && (
          <p className="mb-4 rounded-xl bg-violet-500/10 p-3 text-sm text-violet-200">
            Select <strong>{button}</strong> in the practice application above to unlock this form.
          </p>
        )}
        <form onSubmit={submit}>
          <fieldset disabled={!run || saving || loading || failed} className="grid min-w-0 gap-5 text-sm disabled:opacity-60 sm:grid-cols-2">
            <label className="sm:col-span-2">Defect title
              <input required name="title" maxLength={120} className={field} placeholder="What went wrong?"/>
            </label>
            <label>Severity · user impact
              <select required name="severity" defaultValue="" className={field}>
                <option value="" disabled>Select severity</option>
                {["Critical","High","Medium","Low"].map(s => <option key={s}>{s}</option>)}
              </select>
            </label>
            <label>Priority · fix order
              <select required name="priority" defaultValue="" className={field}>
                <option value="" disabled>Select priority</option>
                {["P1 · Urgent","P2 · High","P3 · Normal","P4 · Low"].map(p => <option key={p}>{p}</option>)}
              </select>
            </label>
            <label className="sm:col-span-2">Steps to reproduce
              <textarea required rows={3} maxLength={1500} name="steps" className={field} placeholder="Describe the input conditions and action."/>
            </label>
            <label>Expected result
              <select required name="expected" defaultValue="" className={field}>
                <option value="" disabled>Select the expected behaviour</option>
                {Object.entries(rules).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
              </select>
            </label>
            <label>Actual result · captured from the test
              <input className={field} readOnly value={run?.actual ?? "Run a test first"}/>
            </label>
            <button className={action + " justify-self-start"}>Submit report</button>
          </fieldset>
        </form>
        <p role="status" className="mt-4 text-violet-300">{saving ? <Loading label="Saving report…" /> : feedback}</p>
        {temporary && <p role="alert">Storage unavailable. Progress is temporary.</p>}
      </section>
      {reports.length > 0 && <section className={panel}>
        <h2 className="mb-4 text-xl font-semibold">Confirmed reports</h2>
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
