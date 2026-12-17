import Loading from "@/components/common/Loading"
import { useState, useEffect, type SyntheticEvent } from "react"
import { Link } from "react-router-dom"
import { Trophy, RefreshCw } from "lucide-react"
import { supabase } from "../lib/supabase"
import { useAccount } from "../features/useAccount"
import { validAlias, visible, type Board } from "../features/rankings"

const box = "rounded-2xl border border-white/10 bg-[#111115] p-5"
const button = "rounded-xl border border-white/15 px-4 py-2 text-sm hover:border-violet-400 disabled:opacity-40"
const input = "min-w-0 rounded-xl border border-white/15 bg-black/30 px-4 py-2 text-sm focus:outline-violet-400"
const periods = [["all","All time"],["week","This week"],["month","This month"]] as const

export default function Leaderboard() {
  const user = useAccount()
  if (user === undefined) return <p role="status" className="p-10"><Loading label="Loading leaderboard…" block leaderboard /></p>
  if (!user) return <main className="mx-auto max-w-xl px-6 py-24 text-center">
    <h1 className="font-heading mb-5 text-3xl font-bold">Practice leaderboard</h1>
    <Link className="text-violet-300" to="/login">Sign in to view the leaderboard →</Link>
  </main>
  return <Standings key={user.id} account={user.id}/>
}

function Standings({ account }: { account: string }) {
  const [period,setPeriod] = useState("all")
  const [search,setSearch] = useState("")
  const [page,setPage] = useState(1)
  const [data,setData] = useState<Board | null>(null)
  const [version,bump] = useState(0)
  const [error,setError] = useState("")
  const [saving,setSaving] = useState(false)
  const [alias,setAlias] = useState("")
  const [note,setNote] = useState("")
  function reload() { setData(null); setError(""); bump(v=>v+1) }
  useEffect(()=>{
    let active = true
    async function read() {
      if (!supabase) throw new Error()
      const result = await supabase.rpc("qa_board", { p_period: period })
      if (result.error || !Array.isArray(result.data?.rows)) throw new Error()
      if (active) {
        setData(result.data as Board)
        setAlias(result.data.alias ?? "")
      }
    }
    read().catch(()=>{ if (active) setError("Could not load scores. Check your connection and the Part 18 SQL.") })
    return ()=>{active=false}
  },[period,version])

  async function change(value: string) {
    if (saving || !supabase) return
    setSaving(true)
    setNote("")
    try {
      const auth = await supabase.auth.getUser()
      if (auth.data.user?.id !== account) throw new Error()
      const {error} = await supabase.rpc("qa_board_alias",{p_handle:value})
      if (error) return setNote(error.code==="23505" ? "That alias is taken. Try another." : "Alias could not be saved. Try again.")
      setNote(value ? "Alias saved." : "You left the leaderboard. Your reports and XP are unchanged.")
      setSearch(""); setPage(1); reload()
    } catch { setNote("Check your session and try again.") }
    finally {setSaving(false)}
  }
  function submit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!validAlias(alias.trim())) return setNote("Use 3–20 letters A–Z, digits or underscores.")
    void change(alias.trim())
  }

  const view = visible(data ?? {alias:null,rows:[]}, search,page)
  return <main className="mx-auto max-w-5xl space-y-6 px-5 py-12 text-white">
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div><p className="mb-2 text-xs uppercase tracking-widest text-violet-300">QArena · Practice rankings</p>
        <h1 className="font-heading text-4xl font-bold">Leaderboard</h1></div>
      <button className={button+" flex items-center gap-2"} onClick={reload} disabled={saving}><RefreshCw size={16}/>Refresh</button>
    </header>
    <div className="flex flex-wrap gap-2">{periods.map(([id,title])=>
      <button key={id} disabled={saving} aria-pressed={period===id} className={button+" aria-pressed:bg-violet-600"}
        onClick={()=>{setPeriod(id);setPage(1);setSearch("");reload()}}>{title}</button>)}</div>
    <p className="text-sm text-zinc-400">India time · Weeks start Monday. Equal XP shares a rank. Only members with XP in this period appear.</p>
    {saving && <p role="status"><Loading label="Updating leaderboard…" /></p>}
    {note && <p role="status" className="text-violet-200">{note}</p>}
    {!data ? <p role="status">{error || <Loading label="Loading leaderboard…" block leaderboard />}</p> : <>
      <section className={box+" bg-linear-to-r from-violet-950/70 to-zinc-950"}>
        <h2 className="font-heading text-xl font-semibold">{data.alias ? "Your rank · "+(view.mine ? "#"+view.mine.place+" · "+view.mine.points+" XP" : "Unranked") : "Join with an alias"}</h2>
        <p className="my-3 text-sm text-zinc-300">Joining shares your alias, rank, bug count and XP from past and future practice with signed-in members. Choose a nickname without personal details.</p>
        <form className="flex flex-wrap gap-3" onSubmit={submit}>
          <input aria-label="Leaderboard alias" placeholder="e.g. BugScout_17" maxLength={20} value={alias}
            onChange={e=>setAlias(e.target.value)} className={input+" flex-1"} disabled={saving}/>
          <button disabled={saving} className={button+" bg-violet-600"}>{data.alias ? "Save alias" : "Join leaderboard"}</button>
          {data.alias && <button type="button" disabled={saving} onClick={()=>void change("")} className={button}>Leave leaderboard</button>}
        </form>
      </section>
      {view.top.length>0 ? <section aria-label="Top participants" className="grid gap-4 sm:grid-cols-3">
        {view.top.map(row=><div key={row.handle} className={box+" min-w-0"}>
          <div className="flex items-center justify-between text-amber-300"><Trophy size={22}/>#{row.place}</div>
          <h2 className="my-4 text-lg font-bold wrap-anywhere">{row.handle}</h2>
          <p className="text-violet-300">{row.points} XP · {row.bugs} {row.bugs===1?"bug":"bugs"}</p>
        </div>)}
      </section> : <p className={box}>No ranked members this period. <Link className="text-violet-300" to="/challenges">Explore challenges →</Link></p>}
      <section className={box}>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Standings · {data.rows.length}</h2>
          <input type="search" aria-label="Search aliases" placeholder="Search aliases" value={search} className={input+" w-full sm:w-auto"}
            onChange={e=>{setSearch(e.target.value);setPage(1)}}/>
        </div>
        <table className="w-full text-left text-sm tabular-nums">
          <thead className="text-zinc-400"><tr><th>Rank</th><th>Alias</th><th className="text-right">Bugs</th><th className="text-right">XP</th></tr></thead>
          <tbody>{view.rows.map(r=><tr key={r.handle} className={"border-t border-white/10 "+(r.handle===data.alias?"bg-violet-500/15 text-violet-200":"")}>
            <td className="py-4">#{r.place}</td><td className="max-w-28 wrap-anywhere">{r.handle}{r.handle===data.alias?" (you)":""}</td>
            <td className="text-right">{r.bugs}</td><td className="text-right font-bold">{r.points}</td></tr>)}</tbody>
        </table>
        {!view.rows.length && search && <p className="py-4">No matching aliases.</p>}
        {view.pages>1 && <div className="mt-4 flex items-center justify-between text-sm">
          <button className={button} disabled={view.current===1} onClick={()=>setPage(view.current-1)}>Previous</button>
          {view.current} / {view.pages}
          <button className={button} disabled={view.current===view.pages} onClick={()=>setPage(view.current+1)}>Next</button>
        </div>}
      </section>
    </>}
  </main>
}
