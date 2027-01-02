import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { supabase } from "../lib/supabase"

export default function AccountPreferences({owner}:{owner:string}){
  const [alias,setAlias]=useState<string|null>()
  const [failed,setFailed]=useState(false)
  const [saving,setSaving]=useState(false)
  const [retry,reload]=useState(0)
  const [message,tell]=useState("")
  useEffect(()=>{
    let live=true
    async function read(){
      if(!supabase)throw new Error()
      const {data,error}=await supabase.rpc("qa_board_page",{p_period:"alias"})
      if(error||!data||!("alias" in data))throw new Error()
      if(live)setAlias(data.alias)
    }
    read().catch(()=>{if(live)setFailed(true)})
    return ()=>{live=false}
  },[retry])
  async function leave(){
    if(!supabase||saving||!window.confirm("Leave the leaderboard? Your reports and XP will stay in your account."))return
    setSaving(true)
    try{
      const {data,error}=await supabase.auth.getUser()
      if(error||data.user?.id!==owner)throw new Error()
      const result=await supabase.rpc("qa_board_alias",{p_handle:""})
      if(result.error)throw new Error()
      setAlias(null)
      tell("You left the leaderboard. Your XP and reports are unchanged.")
    }catch{tell("Could not confirm the change. Refresh to check your visibility.")}
    finally{setSaving(false)}
  }
  return <section className="qs-card">
    <h2>Preferences</h2>
    <h3>Leaderboard visibility</h3>
    {failed?<p role="alert">Couldn’t check visibility. <button className="qs-link" onClick={()=>{setFailed(false);reload(n=>n+1)}}>Retry</button></p>:
      alias===undefined?<p role="status">Checking visibility…</p>:
      alias?<><p>Joined as <strong>{alias}</strong>. Signed-in members can see your alias, rank, verified bug count and XP for periods in which you earned points.</p>
      <div className="qs-actions"><Link to="/leaderboard">Manage alias →</Link>
        <button className="qs-secondary" disabled={saving} onClick={leave}>{saving?"Leaving…":"Leave leaderboard"}</button></div></>:
      <><p>Your scores are hidden from the leaderboard.</p><Link to="/leaderboard">Choose an alias and join →</Link></>}
    {message&&<p role="status">{message}</p>}
    <h3>Profile privacy</h3>
    <p>Your account email, photo, bio, profile links and report details are separate from your leaderboard entry.</p>
  </section>
}
