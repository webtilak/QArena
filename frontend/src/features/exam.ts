import type { Lab, Run } from "./labs"

export const questions = [
  { text: "What checks whether a specific fix works?", choices: ["Retesting", "Load testing", "Usability testing"], answer: 0 },
  { text: "Which technique focuses on the edges of an input range?", choices: ["Smoke testing", "Boundary value analysis", "Exploratory testing"], answer: 1 },
  { text: "What describes the impact of a defect?", choices: ["Priority", "Status", "Severity"], answer: 2 },
  { text: "Which test checks that existing features still work after a change?", choices: ["Regression", "Stress", "Installation"], answer: 0 },
  { text: "Which HTTP status means Not Found?", choices: ["200", "404", "500"], answer: 1 },
]
export const rewards = { points: 50, bonus: 50 }
export const exam: Lab = {
  storage: "qarena.exam.reports.v1",
  defects: ["next","save","clear","flag","restore","blank","marks"],
  rules: {
    next: "Move forward by exactly one question",
    save: "Save the latest selected option",
    clear: "Remove the current answer",
    flag: "Toggle the review flag on the current question",
    restore: "Keep all answers when reconnecting",
    blank: "Block manual submission with no answers",
    marks: "Give one mark for every correct answer",
    ok: "The observed behaviour meets the requirements",
  },
  simulate(data) {
    return { rule: String(data.get("eventRule") || "ok"), actual: String(data.get("eventText") || "Start a test first.") }
  },
}

export function answerCounts(answers:number[]) {
  const skipped=questions.filter((_,i)=>answers[i]===-1).length
  const correct=questions.filter((q,i)=>q.answer===answers[i]).length
  return {correct,skipped,incorrect:questions.length-skipped-correct}
}

export type ExamEvent = Run & {snapshot:string}
export type Session = {
  end: number
  now: number
  index: number
  answers: number[]
  flags: boolean[]
  offline: boolean
  finished: boolean
  score: number
  events: ExamEvent[]
}
export type Action = "start" | "tick" | "previous" | "next" | "flag" | "clear" | "network" | "submit"
  | { go: number } | { choose: number }

export function fresh(): Session {
  return { end: 0, now: 0, index: 0, answers: questions.map(() => -1), flags: questions.map(() => false),
    offline: false, finished: false, score: 0, events: [] }
}
export function seconds(s: Session) {
  return Math.max(0, Math.ceil((s.end - s.now) / 1000))
}

// Only simulated observations enter the report form. Keep unique defect evidence
// available when later actions occur or the timer runs out.
export function step(old: Session, action: Action, now: number): Session {
  if (old.finished) return old
  const s = { ...old, now, answers: [...old.answers], flags: [...old.flags] }
  function record(actual: string, rule = "ok") {
    const count=s.answers.filter(a=>a!==-1).length
    const flags=s.flags.flatMap((flag,i)=>flag?["Q"+(i+1)]:[])
    const snapshot=[
      count+"/5 answered",s.offline?"Offline":"Online",
      ...questions.map((item,i)=>"Q"+(i+1)+" "+(item.choices[s.answers[i]??-1]??"—")),
      "Review "+(flags.join(", ")||"none")
    ].join(" · ")
    s.events = [{ rule, actual, snapshot }, ...old.events.filter(e => e.rule !== rule)]
    return s
  }
  if (!s.end) {
    if (action !== "start") return old
    s.end = now + 120000
    return record("Exam started · 02:00")
  }
  const expired = now >= s.end
  if (expired || action === "submit") {
    if (!expired && s.offline) return record("Reconnect before manual submission.")
    s.finished = true
    const {correct}=answerCounts(s.answers)
    const prefix = expired ? "Time expired. Auto-submitted." : "Submitted manually."
    if (!expired && s.answers.every(a => a === -1)) return record("Blank attempt submitted manually. Score 0/5.", "blank")
    s.score = correct === 5 ? 4 : correct
    return record(prefix + " " + correct + " correct. Score " + s.score + "/5.", correct === 5 ? "marks" : "ok")
  }
  if (action === "tick") return s
  const i = s.index
  const label = "Q" + (i + 1)
  if (action === "network") {
    s.offline = !s.offline
    if (s.offline) return record("Network disconnected. Answers remain editable.")
    if (s.answers[1] !== -1) {
      s.answers[1] = -1
      return record("Reconnected. The saved Q2 answer disappeared.", "restore")
    }
    return record("Reconnected. Saved answers retained.")
  }
  if (typeof action === "object" && "choose" in action) {
    const previous = s.answers[i]
    if (i === 4 && previous !== -1 && previous !== action.choose)
      return record("Q5 retained the previous option after a different option was selected.", "save")
    s.answers[i] = action.choose
    return record(label + " saved option " + (action.choose + 1))
  }
  if (action === "clear") {
    if (i === 3 && s.answers[i] !== -1) return record("Clear answer left Q4 answered.", "clear")
    s.answers[i] = -1
    return record(label + " has no answer.")
  }
  if (action === "flag") {
    if (i === 2) return record("Mark for review left Q3 unflagged.", "flag")
    s.flags[i] = !s.flags[i]
    return record(label + (s.flags[i] ? " marked for review." : " review flag removed."))
  }
  if (action === "next" && i === 1) {
    s.index = 3
    return record("Next moved from Q2 to Q4.", "next")
  }
  if (typeof action === "object" && "go" in action) s.index = action.go
  if (action === "next") s.index = Math.min(4, i + 1)
  if (action === "previous") s.index = Math.max(0, i - 1)
  return record("Opened Q" + (s.index + 1))
}
