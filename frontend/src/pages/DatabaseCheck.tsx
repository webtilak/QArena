import Loading from "@/components/common/Loading"
import { useState } from "react"
import { supabase } from "../lib/supabase"

export default function DatabaseCheck() {
  const [message, setMessage] = useState("Check the public challenge catalogue without changing any records.")
  const [busy, setBusy] = useState(false)

  async function check() {
    setBusy(true)
    try {
      if (!supabase) throw new Error("Check the HTTPS project URL and sb_publishable_ key in .env.local, then restart Vite.")
      const { data, error } = await supabase.from("challenges").select("id,bug_count,max_xp")
      if (error) throw new Error(error.message)
      const bugs = data.reduce((n, row) => n + Number(row.bug_count), 0)
      const xp = data.reduce((n, row) => n + Number(row.max_xp), 0)
      const ok = data.length === 5 && bugs === 30 && xp === 950
      setMessage([ok ? "Connected" : "Unexpected catalogue", data.length + " challenges", bugs + " bugs", xp + " XP"].join(" · "))
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Could not read challenges.")
    } finally {
      setBusy(false)
    }
  }

  return <main className="mx-auto max-w-2xl px-6 py-20">
    <section className="space-y-6 rounded-2xl border border-white/10 bg-zinc-900 p-8">
      <p className="text-sm text-violet-300">QArena · Development</p>
      <h1 className="text-3xl font-bold">Database connection</h1>
      <p role="status" className="text-zinc-200">{message}</p>
      <button disabled={busy} onClick={check} className="rounded-xl bg-violet-600 px-5 py-3 text-white disabled:opacity-50">
        {busy ? <Loading label="Checking…" /> : "Check connection"}
      </button>
    </section>
  </main>
}
