import { useCallback, useEffect, useRef, useState } from "react"
import { supabase } from "../lib/supabase"

export type Daily = {
  day:string; topic:string; prompt:string; choices:string[]; done:boolean
  last:number|null; tries:number; explanation:string|null; streak:number; best:number; recent:number; active:boolean
}

const indiaDay = () => Math.floor((Date.now()+19800000)/86400000)
type Pending = { controller: AbortController; writing: boolean; started: number }

export function useDaily(owner:string, retry:number) {
  const [record,setRecord]=useState<{owner:string; daily:Daily}|null>(null)
  const [error,setError]=useState("")
  const [busy,setBusy]=useState(false)
  const pending = useRef<Pending | null>(null)
  // Use the local IST boundary only to invalidate the view. The server chooses the question.
  const loadedOn = useRef<number | null>(null)
  const request=useCallback(async function run(day?:string,choice?:number):Promise<void>{
    const current = pending.current
    // Focus and refresh can share a read. A new IST day needs a fresh one.
    const started = indiaDay()
    if (loadedOn.current !== started) {
      setRecord(null)
      // A click can beat the midnight timer. Never send yesterday's selection.
      if (choice !== undefined) return run()
    }
    if (current?.writing || current?.started === started) return
    current?.controller.abort()
    const operation = {controller:new AbortController(),writing:choice!==undefined,started}
    pending.current = operation
    const failure = operation.writing
      ? "We couldn’t confirm your answer. Reload to check your progress."
      : "Daily practice is unavailable. Your challenge progress is safe."
    const deadline = window.setTimeout(() => {
      operation.controller.abort()
      if (pending.current !== operation) return
      pending.current = null
      setError(failure)
      setBusy(false)
    },12000)
    setBusy(true)
    setError("")
    try {
      if(!supabase)throw Error()
      const {data,error:problem}=await supabase.rpc("qa_daily",{
        p_account:owner,p_day:day??null,p_choice:choice??null
      }).abortSignal(operation.controller.signal)
      if(pending.current!==operation)return
      const dayChanged = problem?.message?.includes("Practice day changed")
      if (indiaDay() !== started && (!problem || dayChanged)) {
        // The midnight refresh may have waited behind this answer. Only read now.
        pending.current = null
        return run()
      }
      if(dayChanged){
        setRecord(null)
        setError("A new day has started in India. Load today’s question.")
        return
      }
      if(problem||!data?.day||!Array.isArray(data.choices))throw Error()
      loadedOn.current = started
      setRecord({owner,daily:data})
    } catch {
      if(pending.current===operation)setError(failure)
    } finally {
      window.clearTimeout(deadline)
      if(pending.current===operation){pending.current=null;setBusy(false)}
    }
  },[owner])
  useEffect(()=>{
    let active = true
    queueMicrotask(() => { if (active) void request() })
    return () => { active = false }
  },[request,retry])
  useEffect(()=>{
    const sync=()=>{if(!document.hidden)void request()}
    const resume=()=>{if(loadedOn.current!==indiaDay())sync()}
    document.addEventListener("visibilitychange",resume)
    window.addEventListener("focus",sync)
    // Recheck at midnight IST even if the dashboard stays open.
    let timer:number
    function schedule(){
      timer=window.setTimeout(()=>{sync();schedule()},86400000-((Date.now()+19800000)%86400000)+500)
    }
    schedule()
    return () => {
      const operation = pending.current
      pending.current = null
      if (operation && !operation.writing) operation.controller.abort()
      window.clearTimeout(timer)
      document.removeEventListener("visibilitychange",resume)
      window.removeEventListener("focus", sync)
    }
  },[request])
  return {daily:record?.owner===owner?record.daily:null,busy,error,request}
}
