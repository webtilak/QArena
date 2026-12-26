import { useCallback, useEffect, useRef, useState } from "react"
import { supabase } from "../lib/supabase"

export type Daily = {
  day:string; topic:string; prompt:string; choices:string[]; done:boolean
  last:number|null; tries:number; explanation:string|null; streak:number; best:number; recent:number; active:boolean
}

export function useDaily(owner:string, retry:number) {
  const [record,setRecord]=useState<{owner:string; daily:Daily}|null>(null)
  const [error,setError]=useState("")
  const [busy,setBusy]=useState(false)
  const control = useRef({ sequence: 0, writing: false })
  const request=useCallback(async (day?:string,choice?:number)=>{
    const state = control.current
    if(state.writing)return
    const token=++state.sequence
    state.writing=choice!==undefined
    setBusy(true)
    setError("")
    try {
      if(!supabase)throw Error()
      const {data,error:problem}=await supabase.rpc("qa_daily",{
        p_account:owner,p_day:day??null,p_choice:choice??null
      })
      if(token!==state.sequence)return
      if(problem?.message?.includes("Practice day changed")){
        setRecord(null)
        setError("A new day has started in India. Load today’s question.")
        return
      }
      if(problem||!data?.day||!Array.isArray(data.choices))throw Error()
      setRecord({owner,daily:data})
    } catch {
      if(token===state.sequence)setError(choice?"We couldn’t confirm your answer. Reload to check your progress.":"Daily practice is unavailable. Your challenge progress is safe.")
    } finally {
      if(token===state.sequence){state.writing=false;setBusy(false)}
    }
  },[owner])
  useEffect(()=>{
    const state = control.current
    // Skip the initial read if a newer request or cleanup wins the race.
    const initial = state.sequence
    queueMicrotask(() => {
      if (state.sequence === initial) void request()
    })
    const sync=()=>{if(!document.hidden)void request()}
    window.addEventListener("focus",sync)
    // Recheck at midnight IST even if the dashboard stays open.
    let timer:number
    function schedule(){
      timer=window.setTimeout(()=>{sync();schedule()},86400000-((Date.now()+19800000)%86400000)+500)
    }
    schedule()
    return () => {
      state.sequence++
      state.writing = false
      window.clearTimeout(timer)
      window.removeEventListener("focus", sync)
    }
  },[request,retry])
  return {daily:record?.owner===owner?record.daily:null,busy,error,request}
}
