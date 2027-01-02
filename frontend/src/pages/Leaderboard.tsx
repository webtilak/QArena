import { useState, useEffect, useRef, type SyntheticEvent } from "react"
import { Link } from "react-router-dom"
import { Trophy, RefreshCw, Search } from "lucide-react"
import { supabase } from "../lib/supabase"
import { useAccount } from "../features/useAccount"
import { isBoardPage, validAlias, type BoardPage, type Row } from "../features/rankings"

import "./leaderboard.css"

const periods = [["all","All time"],["week","This week"],["month","This month"]] as const

export default function Leaderboard() {
  const user = useAccount()
  if (user === undefined) return <p role="status" className="p-10">Loading leaderboard…</p>
  if (!user) return <main className="mx-auto max-w-xl px-6 py-24 text-center">
    <h1 className="font-heading mb-5 text-3xl font-bold">Practice leaderboard</h1>
    <Link className="text-violet-300" to="/login">Sign in to view the leaderboard →</Link>
  </main>
  return <Standings key={user.id} account={user.id}/>
}

function Standings({ account }: { account: string }) {
  const [period,setPeriod] = useState("all")
  const [search,setSearch] = useState("")
  const query = search.trim()
  const [page,setPage] = useState(1)
  const [data,setData] = useState<BoardPage | null>(null)
  const [loading,setLoading] = useState(true)
  const [version,bump] = useState(0)
  const [error,setError] = useState("")
  const [saving,setSaving] = useState(false)
  const [draft,setAlias] = useState<string>()
  const alias = draft ?? data?.alias ?? ""
  const [note,setNote] = useState("")
  function reload() { setAlias(undefined); setLoading(true); setData(null); setError(""); bump(v=>v+1) }
  useEffect(()=>{
    const controller = new AbortController()
    let active = true
    async function read() {
      if (!supabase) throw new Error()
      const {data: result,error: problem} = await supabase.rpc("qa_board_page", {
        p_period: period, p_search: query, p_page: page
      }).abortSignal(controller.signal)
      if (problem || !isBoardPage(result)) throw new Error()
      if (active) setData(result)
    }
    const message = "Could not load scores. Check your connection and try again."
    // A cancelled transport may settle late or never settle at all.
    const deadline = window.setTimeout(() => {
      active = false
      controller.abort()
      setError(message)
      setLoading(false)
    }, 12000)
    const timer = window.setTimeout(() => {
      read().catch(()=>{ if (active) setError(message) })
        .finally(()=>{ window.clearTimeout(deadline); if (active) setLoading(false) })
    },query ? 250 : 0)
    return ()=>{active=false; window.clearTimeout(deadline); window.clearTimeout(timer); controller.abort()}
  },[period,version,query,page])

  // The session check and the write share one deadline. A late session
  // result must never start a write after timeout or navigation.
  const update = useRef<AbortController | null>(null)
  useEffect(()=>()=>{ update.current?.abort() },[])

  async function change(value: string) {
    if (loading || update.current || !supabase) return
    const controller = new AbortController()
    const { signal } = controller
    update.current = controller
    setSaving(true)
    setNote("")
    let sent = false
    function failed() {
      if (!sent) {
        setNote("Could not verify your session. No change was sent. Try again.")
        return
      }
      // The server may have applied the change. Recheck before another edit.
      setData(null)
      setError("Could not confirm the change. Select Refresh to check your alias and visibility.")
    }
    const deadline = window.setTimeout(() => {
      controller.abort()
      update.current = null
      setSaving(false)
      failed()
    }, 12000)
    signal.addEventListener("abort",()=>window.clearTimeout(deadline),{once:true})
    try {
      const auth = await supabase.auth.getUser()
      if (signal.aborted) return
      if (auth.error || auth.data.user?.id !== account) return failed()
      sent = true
      const {error} = await supabase.rpc("qa_board_alias",{p_handle:value}).abortSignal(signal)
      if (signal.aborted) return
      if (error?.code==="23505") return setNote("That alias is taken. Try another.")
      if (error) return failed()
      setNote(value ? "Alias saved." : "You left the leaderboard. Your reports and XP are unchanged.")
      setSearch(""); setPage(1); reload()
    } catch {
      if (!signal.aborted) failed()
    } finally {
      window.clearTimeout(deadline)
      if (update.current===controller) {
        update.current = null
        if (!signal.aborted) setSaving(false)
      }
    }
  }
  function submit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!validAlias(alias.trim())) return setNote("Use 3–20 letters A–Z, digits or underscores.")
    void change(alias.trim())
  }

  const view = data
  return <main className="qb">
    <div className="qb-row">
      <h1>Leaderboard</h1>
      <button className="qb-button" onClick={reload} disabled={saving}><RefreshCw size={15}/>Refresh</button>
    </div>
    <div className="qb-row qb-options">
      <div className="qb-period" role="group" aria-label="Ranking period">
        {periods.map(([id,title])=><button key={id} disabled={saving} aria-pressed={period===id}
          onClick={()=>{if(id!==period){setPeriod(id);setPage(1);setSearch("");setNote("");reload()}}}>{title}</button>)}
      </div>
      <p>India time · Weeks start Monday · Equal XP shares a rank</p>
    </div>
    {(saving||note)&&<p className="qb-notice" role="status">{saving?"Updating leaderboard…":note}</p>}
    {!view||!data?<p role={error?"alert":"status"} className="qb-panel">{error||"Loading leaderboard…"}</p>:<>
      <section className="qb-panel qb-personal" aria-label="Your leaderboard profile">
        <div className="qb-row">
          <div className="qb-identity">
            <i aria-hidden="true">{data.alias?data.alias.slice(0,2).toUpperCase():<Trophy size={24}/>}</i>
            <div><h2>{data.alias||"Join with an alias"}</h2>
              <p>{view.mine?"Your standing":data.alias?"Unranked · Earn XP in this period to appear.":"Your scores stay off the board until you join."}</p>
            </div>
          </div>
          {view.mine&&<dl>
            <div><dt>Rank</dt><dd>#{view.mine.place}</dd></div>
            <div><dt>Verified bugs</dt><dd>{view.mine.bugs}</dd></div>
            <div><dt>XP</dt><dd>{view.mine.points}</dd></div>
          </dl>}
        </div>
        <details open={!data.alias}>
          <summary>{data.alias?"Manage alias and visibility":"Choose your alias"}</summary>
          <p id="qb-consent">Joining shares your alias, rank, verified bug count and XP from past and future practice with signed-in members. Use a nickname without personal details.</p>
          <form onSubmit={submit}>
            <input aria-label="Leaderboard alias" aria-describedby="qb-consent" placeholder="e.g. BugScout_17" maxLength={20} value={alias}
              onChange={e=>setAlias(e.target.value)} disabled={saving} autoComplete="off"/>
            <button disabled={saving||loading} className="qb-button qb-primary">{data.alias?"Save alias":"Join leaderboard"}</button>
            {data.alias&&<button type="button" className="qb-button qb-leave" disabled={saving||loading} onClick={()=>void change("")}>Leave leaderboard</button>}
          </form>
        </details>
      </section>
      {data.total===0?<section className="qb-panel qb-empty">
        <h2>No ranked members this period</h2>
        <p>Verified reports earn XP. Only members who join and earn XP in this period appear here.</p>
        <Link to="/challenges">Explore challenges →</Link>
      </section>:<>
        <Podium rows={view.top} alias={data.alias}/>
        {view.topCount>view.top.length && <p>Showing the first 12 of {view.topCount} members in the top ranks. See all ties in the standings.</p>}
        <section className="qb-panel qb-list">
          <div className="qb-row">
            <h2>Standings <span aria-live="polite">{search.trim()?view.matched+" of ":""}{data.total}</span></h2>
            <label><Search size={16} aria-hidden="true"/><input type="search" disabled={saving} maxLength={40} aria-label="Search aliases" placeholder="Search aliases" value={search}
              onChange={e=>{
                const next = e.target.value
                setSearch(next)
                if (next.trim() === query) return
                setLoading(true)
                setError("")
                setPage(1)
              }}/></label>
          </div>
          {error?<p role="alert">{error}</p>:loading?<p role="status">Updating standings…</p>:!view.rows.length?<div className="qb-empty"><p role="status">No matching aliases.</p>
            <button className="qb-button" disabled={saving} onClick={()=>{setLoading(true);setSearch("");setPage(1)}}>Clear search</button></div>:
          <table aria-label="Leaderboard standings">
            <thead><tr><th scope="col">Rank</th><th scope="col">Alias</th><th scope="col">Bugs</th><th scope="col">XP</th></tr></thead>
            <tbody>{view.rows.map(r=><tr key={r.handle} data-me={r.handle===data.alias}>
              <td data-place={r.place}>#{r.place}</td>
              <th scope="row">{r.handle}{r.handle===data.alias&&<span> (you)</span>}</th>
              <td>{r.bugs}</td><td>{r.points}</td>
            </tr>)}</tbody>
          </table>}
          {!loading&&!error&&view.pages>1&&<div className="qb-row qb-pages">
            <button className="qb-button" disabled={saving||view.current===1} onClick={()=>{setLoading(true);setPage(view.current-1)}}>Previous</button>
            <p aria-live="polite">{view.current} / {view.pages}</p>
            <button className="qb-button" disabled={saving||view.current===view.pages} onClick={()=>{setLoading(true);setPage(view.current+1)}}>Next</button>
          </div>}
        </section>
      </>}
    </>}
  </main>
}

function Podium({rows,alias}:{rows:Row[];alias:string|null}){
  const ranks=[...new Set(rows.map(row=>row.place))]
  return <section className="qb-podium" aria-label="Top participants" data-count={ranks.length}>
    {ranks.map(place=>{
      const group=rows.filter(row=>row.place===place)
      return <article key={place} data-place={place}>
        <div className="qb-medal" aria-hidden="true"><Trophy size={24}/></div>
        <h2>#{place}{group.length>1?" · Shared rank":""}</h2>
        <ul>{group.map(r=><li key={r.handle}>
          <strong>{r.handle}{r.handle===alias?" (you)":""}</strong>
          <p><b>{r.points} XP</b> · {r.bugs} {r.bugs===1?"bug":"bugs"}</p>
        </li>)}</ul>
      </article>
    })}
  </section>
}
