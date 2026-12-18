import Loading from "@/components/common/Loading"
import { useEffect, useState } from "react"
import { supabase } from "../lib/supabase"

export default function ProgressSummary({ id }: { id: string }) {
  const [status, setStatus] = useState<string | null>(null)
  useEffect(() => {
    let live = true
    async function load() {
      if (!supabase) throw new Error()
      const { data, error } = await supabase.from("user_progress").select("bugs_found,xp").eq("user_id", id)
      if (error) throw error
      const bugs = data.reduce((n,r) => n + Number(r.bugs_found),0)
      const xp = data.reduce((n,r) => n + Number(r.xp),0)
      if (live) setStatus(bugs + " / 30 bugs · " + xp + " / 950 XP")
    }
    load().catch(() => { if (live) setStatus("Unable to load progress. Refresh to retry.") })
    return () => { live = false }
  }, [id])
  return <section className="rounded-xl border border-violet-400/25 bg-violet-500/10 p-4">
    <h2 className="text-sm text-violet-300">Account progress</h2>
    <p role="status" className="mt-2 text-lg font-semibold">{status ?? <Loading label="Loading account progress…" />}</p>
    <p className="mt-2 text-xs text-zinc-400">Your progress is saved to your account.</p>
  </section>
}
