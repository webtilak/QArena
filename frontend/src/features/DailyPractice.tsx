import { useEffect, useRef, useState } from "react"
import { CalendarDays, CheckCircle2 } from "lucide-react"
import type { Daily, useDaily } from "./useDaily"
import "./daily.css"

export function DailyPractice({daily:d,busy,error,request}:ReturnType<typeof useDaily>){
  useEffect(()=>{if(window.location.hash==="#daily-practice")document.getElementById("daily-practice")?.scrollIntoView()},[])
  return <section id="daily-practice" tabIndex={-1} className="qd-card q49" aria-labelledby="q49-title" aria-busy={busy}>
    <div className="qd-row qd-wrap">
      <h2 id="q49-title"><CalendarDays size={20} aria-hidden="true"/>Daily practice</h2>
      {d&&<span>{d.topic} · <time dateTime={d.day}>{new Date(d.day+"T00:00:00Z").toLocaleDateString("en-IN",{day:"numeric",month:"short",timeZone:"Asia/Kolkata"})} IST</time></span>}
    </div>
    {!d?.done&&<p>Complete today’s question or verify a new report to keep your streak. Daily practice adds no XP.</p>}
    {error?<div role="alert">{error} <button onClick={()=>void request()}>Reload practice</button></div>:
      !d?<p role="status">Loading today’s question…</p>:
      <Exercise key={d.day} item={d} busy={busy} submit={choice=>void request(d.day,choice)}/>}
  </section>
}

function Exercise({item:d,busy,submit}:{item:Daily;busy:boolean;submit:(n:number)=>void}){
  const [choice,pick]=useState<number|null>(null)
  const review=useRef<HTMLElement>(null)
  const submitted=useRef(false)
  useEffect(()=>{
    if(d.done&&submitted.current){
      review.current?.focus()
      submitted.current=false
    }
  },[d.done])
  if(d.done)return <div className="q50-done">
    <div role="status">
      <strong><CheckCircle2 size={17} aria-hidden="true"/>Practice complete</strong>
      <p>{d.recent}/7 exercises in the last 7 days · Best streak {d.best} {d.best===1?"day":"days"} · Next question at midnight IST</p>
    </div>
    <details>
      <summary ref={review}>Review answer</summary>
      <div className="q50-review">
        <h3>{d.prompt}</h3>
        <p><b>Correct answer</b> {d.choices[(d.last??1)-1]}</p>
        <p>{d.explanation}</p>
      </div>
    </details>
  </div>
  return <>
    <fieldset disabled={busy}>
      <legend>{d.prompt}</legend>
      <div className="q49-options">
        {d.choices.map((text,i)=>{
          const selected=choice===i+1
          return <label key={text} data-picked={selected}>
            <input type="radio" name="daily-choice" checked={selected} onChange={()=>pick(i+1)}/>
            <span>{text}</span>
          </label>
        })}
      </div>
    </fieldset>
    <div role="status" aria-live="polite">
      {d.tries>0&&<p className="q49-retry">Try again. Option {d.last} didn’t match the requirement.</p>}
    </div>
    <div className="qd-row qd-wrap q49-foot">
      <button className="qd-button" disabled={busy||choice===null||choice===d.last}
        onClick={()=>{if(choice!==null){submitted.current=true;submit(choice)}}}>Check answer</button>
      <span>{d.active?"Today already counts · ":""}{d.recent}/7 exercises in the last 7 days · Best streak {d.best} {d.best===1?"day":"days"}</span>
    </div>
  </>
}
