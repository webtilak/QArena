import { useState, type SyntheticEvent } from "react"
import { Link } from "react-router-dom"

const rules = {
  both: "Require both fields when both are blank",
  email: "Request the missing email",
  password: "Request the missing password",
  short: "Reject a password shorter than 8 characters",
  format: "Reject an email without @",
  valid: "Accept the correct demo credentials",
  invalid: "Reject incorrect credentials",
}
type Rule = keyof typeof rules
type Run = { rule: Rule; actual: string }
type Report = Run & {
  title: string
  steps: string
  severity: string
  priority: string
}
const key = "qarena.login.reports.v1"
const defects: Rule[] = ["both", "email", "password", "short", "format"]

// Deliberately incorrect responses for the five exercise cases.
// Only the rule and observed response leave this function.
function simulate(email: string, password: string): Run {
  if (!email && !password) return { rule: "both", actual: "Login successful" }
  if (!email) return { rule: "email", actual: "Password is required" }
  if (!password) return { rule: "password", actual: "Email is required" }
  if (password.length < 8) return { rule: "short", actual: "Password accepted" }
  if (!email.includes("@")) return { rule: "format", actual: "Email format accepted" }
  if (email === "tester@example.com" && password === "Demo1234")
    return { rule: "valid", actual: "Login successful" }
  return { rule: "invalid", actual: "Invalid credentials" }
}

function assess(run: Run, expected: string, reports: Report[]) {
  if (!defects.includes(run.rule)) return "This run meets the requirements. Try another test."
  if (run.rule !== expected) return "Check which requirement this run should satisfy."
  if (reports.some(r => r.rule === run.rule)) return "Already reported. No extra XP."
  return ""
}

function loadReports(): Report[] {
  try {
    const rows = JSON.parse(localStorage.getItem(key) ?? "[]")
    if (!Array.isArray(rows)) return []
    const seen = new Set<string>()
    return rows.filter(r => {
      if (!r || !defects.includes(r.rule) || seen.has(r.rule)) return false
      if (![r.title, r.actual, r.steps, r.severity, r.priority].every(v => typeof v === "string")) return false
      seen.add(r.rule)
      return true
    })
  } catch {
    return []
  }
}

const panel = "rounded-2xl border border-white/10 bg-[#111114] p-5 sm:p-7"
const field = "mt-2 block w-full rounded-xl border border-white/15 bg-[#09090c] p-3 text-white focus:outline-violet-400"
const action = "rounded-xl bg-violet-600 px-5 py-3 font-semibold hover:bg-violet-500 disabled:opacity-40"

export default function LoginChallenge() {
  const [reports, setReports] = useState(loadReports)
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
    setRun(simulate(String(data.get("email")), String(data.get("password"))))
    setFeedback("")
  }

  function submit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!run) return
    const data = new FormData(event.currentTarget)
    const read = (name: string) => String(data.get(name) ?? "").trim()
    const title = read("title")
    const steps = read("steps")
    if (!title || !steps) return setFeedback("Enter a title and reproduction steps.")
    const issue = assess(run, read("expected"), reports)
    if (issue) return setFeedback(issue)
    const next = [...reports, { ...run, title, steps, severity: read("severity"), priority: read("priority") }]
    setReports(next)
    try {
      localStorage.setItem(key, JSON.stringify(next))
      setTemporary(false)
    } catch {
      setTemporary(true)
    }
    setFeedback(next.length === 5 ? "All five defects found! 100 XP earned." : "Defect confirmed. +20 XP")
    event.currentTarget.reset()
  }

  return (
    <main className="mx-auto max-w-6xl space-y-7 px-5 py-10 text-white">
      <Link className="text-sm text-violet-300" to="/challenges">← Back to Challenges</Link>
      <header className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="mb-2 text-sm text-emerald-400">Easy · Functional testing</p>
          <h1 className="font-heading text-4xl font-bold">Login Validation</h1>
        </div>
        <div className="w-full sm:w-64">
          <div className="flex justify-between text-sm">
            <span>{reports.length} of 5 bugs</span>
            <strong className="text-amber-300">{reports.length * 20} / 100 XP</strong>
          </div>
          <progress aria-label="Defects found" className="mt-2 h-2 w-full accent-violet-500" max={5} value={reports.length}/>
        </div>
      </header>
      <div className="grid gap-5 md:grid-cols-2">
        <section className={panel}>
          <h2 className="text-xl font-semibold">01 · Requirements</h2>
          <ul className="my-5 list-disc space-y-3 pl-5 text-sm leading-6 text-zinc-300">
            <li>Both fields are required. Identify each missing field correctly.</li>
            <li>Email must include @. Password must have at least 8 characters.</li>
            <li>Only the demo pair below should succeed.</li>
          </ul>
          <div className="rounded-xl bg-violet-500/10 p-4 text-sm leading-7">
            <strong className="text-violet-300">Demo credentials</strong>
            <p>tester@example.com</p><p>Demo1234</p>
          </div>
          <p className="mt-4 text-sm text-zinc-400">Change one input at a time to isolate each defect.</p>
        </section>
        <form className={panel + " space-y-4"} onSubmit={test} onChange={clearRun} onReset={clearRun} autoComplete="off">
          <h2 className="text-xl font-semibold">02 · Practice application</h2>
          <p className="text-sm text-zinc-400">Use dummy data only. This is a simulation.</p>
          <label className="block">Email<input className={field} name="email" type="text"/></label>
          <label className="block">Password<input className={field} name="password" type="password" autoComplete="new-password"/></label>
          <div className="flex gap-3">
            <button className={action + " flex-1"}>Test Login</button>
            <button className="rounded-xl border border-white/15 px-4" type="reset">Reset</button>
          </div>
          <p role="status" className="text-violet-300">{run?.actual}</p>
        </form>
      </div>
      <section className={panel}>
        <h2 className="text-xl font-semibold">03 · Report a bug</h2>
        <p className="my-3 text-sm text-zinc-400">Reports stay in this browser. Keep passwords and personal data out of your notes.</p>
        <form onSubmit={submit}>
          <fieldset disabled={!run} className="grid min-w-0 gap-5 text-sm disabled:opacity-60 sm:grid-cols-2">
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
              <input className={field} readOnly value={run?.actual ?? "Run Test Login first"}/>
            </label>
            <button className={action + " justify-self-start"}>Submit report</button>
          </fieldset>
        </form>
        <p role="status" className="mt-4 text-violet-300">{feedback}</p>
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
