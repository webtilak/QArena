import { supabase } from "../lib/supabase"
import type { Entry } from "./analyticsData"
import { readPages } from "./readPages"

// All three views use the same unique order, including when timestamps tie.
export async function readProgress(owner: string, signal: AbortSignal) {
  const client = supabase
  if (!client) throw new Error("Missing client")
  return readPages<Entry>(signal, (from, to, options) => client.from("xp_transactions")
    .select("report_id,challenge_id,verified_at,xp", options)
    .eq("user_id", owner).order("report_id").range(from, to).abortSignal(signal),
    row => row.report_id)
}
