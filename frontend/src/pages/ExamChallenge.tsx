import { useEffect, useState } from "react"
import ChallengeLab from "../features/ChallengeLab"
import { answerCounts, exam, fresh, questions, rewards, seconds, step, type Action } from "../features/exam"

const btn = "rounded-lg border border-white/20 px-3 py-2 text-sm hover:bg-violet-500/15 disabled:opacity-40"
const primary = "rounded-lg bg-violet-600 px-4 py-2 font-medium hover:bg-violet-500 disabled:opacity-40"

export default function ExamChallenge() {
  const [s, setSession] = useState(fresh)
  const [selected, select] = useState("")
  const active = Boolean(s.end) && !s.finished
  useEffect(() => {
    if (!active) return
    const id = window.setInterval(() => {
      const now = Date.now()
      setSession(prev => step(prev, "tick", now))
    }, 250)
    return () => window.clearInterval(id)
  }, [active])

  function act(action: Action) {
    const now = Date.now()
    select("")
    setSession(prev => step(prev, action, now))
  }
  const left = seconds(s)
  const time = [Math.floor(left / 60), left % 60].map(n => String(n).padStart(2,"0")).join(":")
  const q = questions[s.index]!
  const counts=answerCounts(s.answers)
  const observation = s.events.find(e => e.rule === selected) ?? s.events[0]
  return (
    <ChallengeLab lab={exam} title="Online Examination" category="System testing" difficulty="Hard"
      {...rewards} button="Capture observation" resetCart={() => { setSession(fresh()); select("") }}
      requirements={<>
        <li>Five questions, two minutes. Next and Previous move one question at a time. Jump directly using the numbered buttons.</li>
        <li>Save the latest choice immediately. Clear answer removes it. Review flags toggle independently.</li>
        <li>Simulated disconnection keeps the timer running. Keep every answer on reconnect, including offline edits.</li>
        <li>Manual submission requires a connection and at least one answer. At zero, submit automatically even if offline or blank.</li>
        <li>Each correct answer earns one mark. Wrong and unanswered questions earn zero.</li>
        <li>Choose an observation, capture it and report the mismatch. Reset clears observations and starts a fresh attempt. Confirmed reports stay in your account.</li>
        <li>Seven defects earn 50 XP each plus 50 XP for finishing. Refreshing ends the current attempt.</li>
      </>}>
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-violet-500/10 p-4">
        <div><strong>Sam Example</strong><p className="text-xs text-violet-300">QA-104 · Practice exam</p></div>
        <span className="font-mono text-2xl">{s.finished ? "Finished" : active ? time : "02:00"}</span>
      </div>
      {!s.end && <button type="button" className={primary} onClick={() => act("start")}>Start exam</button>}
      {active && <>
        <div className="flex flex-wrap gap-2">
          {questions.map((_,i) => <button type="button" key={i} aria-pressed={s.index === i}
            className={btn + (s.index === i ? " ring-2 ring-violet-400" : "")}
            onClick={() => act({go:i})}>Q{i+1}{s.answers[i] !== -1 && " ✓"}{s.flags[i] && " ⚑"}</button>)}
        </div>
        <p className="text-xs text-zinc-400">✓ Answered · ⚑ Review · {s.answers.filter(a => a !== -1).length}/5 answered</p>
        <h3 className="font-semibold">{s.index+1}. {q.text}</h3>
        {q.choices.map((choice,i) => <button type="button" key={choice} aria-pressed={s.answers[s.index] === i}
          className={btn + " block w-full text-left aria-pressed:border-violet-400 aria-pressed:bg-violet-500/25"}
          onClick={() => act({choose:i})}>{i+1}. {choice}</button>)}
        <div className="flex flex-wrap gap-2">
          <button type="button" className={btn} onClick={() => act("clear")}>Clear answer</button>
          <button type="button" className={btn} onClick={() => act("flag")}>{s.flags[s.index] ? "Unmark" : "Mark for review"}</button>
          <button type="button" className={btn} disabled={!s.index} onClick={() => act("previous")}>Previous</button>
          <button type="button" className={btn} disabled={s.index===4} onClick={() => act("next")}>Next</button>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={btn} onClick={() => act("network")}>{s.offline ? "Offline · Reconnect" : "Simulate disconnect"}</button>
          <button type="button" className={primary} disabled={s.offline} onClick={() => act("submit")}>Submit exam</button>
        </div>
      </>}
      {s.finished && <div className="rounded-xl bg-white/5 p-4 text-sm">
        <strong>Score {s.score}/5</strong>
        <p className="q50-counts" data-testid="exam-counts">{counts.correct} correct · {counts.incorrect} incorrect · {counts.skipped} skipped</p>
        {questions.map((item,i) => <p key={i}>Q{i+1} · {item.choices[s.answers[i] ?? -1] ?? "Skipped"} · {s.answers[i] === item.answer ? "Correct" : "0 marks"}</p>)}
      </div>}
      {observation && <label className="block text-sm">Observation history
        <select className="mt-2 w-full rounded-lg bg-zinc-900 p-3" value={observation.rule} onChange={e => select(e.target.value)}>
          {s.events.map(e => <option key={e.rule} value={e.rule}>{e.actual}</option>)}
        </select>
      </label>}
      {observation&&<div className="q50-event" data-testid="exam-event">
        <b>{observation===s.events[0]?"Latest observation":"Earlier observation"}</b>
        <p>{observation.actual}</p>
        <small>At the time of this action · {observation.snapshot}</small>
      </div>}
      <input type="hidden" name="eventSnapshot" value={observation?.snapshot??""}/>
      <input type="hidden" name="eventRule" value={observation?.rule ?? "ok"}/>
      <input type="hidden" name="eventText" value={observation?.actual ?? ""}/>
    </ChallengeLab>
  )
}
