import { createClient } from "npm:@supabase/supabase-js@2.121.0"

export const project = "https://mnullseejrzlrvsaqdqf.supabase.co"
const local = "http://localhost:5173"
type Result<T> = Promise<{ data: T | null, error: unknown }>
type Auth = {
  getClaims(token: string): Result<{ claims: Record<string, unknown> }>
  getUser(token: string): Result<{ user: { id: string, is_anonymous?: boolean, factors?: unknown } | null }>
}
const uuid = (v: unknown) => typeof v === "string" &&
  /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(v)

function inventory(rows: unknown) {
  if (!Array.isArray(rows) || !rows.length) return "review"
  if (rows.some(f => !uuid(f?.id) || f.factor_type !== "totp")) return "review"
  if (new Set(rows.map(f => f.id)).size !== rows.length) return "review"
  if (rows.some(f => f.status === "unverified")) return "pending"
  if (rows.some(f => f.status !== "verified")) return "review"
  if (rows.length === 1) return "single"
  const labels = rows.map(f => typeof f.friendly_name === "string" ? f.friendly_name.trim().toLowerCase() : "")
  return rows.length === 2 && labels.includes("primary device") && labels.includes("backup device")
    ? "pair" : "review"
}

// Coarse observation only. No approval, challenge, enrollment or removal.
export async function check(req: Request, url: string | undefined, connect: () => Auth) {
  const headers = new Headers({ "Cache-Control": "no-store", Vary: "Origin" })
  const reply = (status: number, state: string) => Response.json({ state }, { status, headers })
  if (req.headers.get("origin") !== local) return reply(403, "denied")
  headers.set("Access-Control-Allow-Origin", local)
  headers.set("Access-Control-Allow-Methods", "GET, OPTIONS")
  headers.set("Access-Control-Allow-Headers", "authorization, apikey, x-client-info, content-type")
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers })
  if (req.method !== "GET") return reply(405, "denied")
  if (new URL(req.url).search || req.body) return reply(400, "denied")
  if (url !== project) return reply(503, "unavailable")
  const token = /^Bearer ([^\s,]+)$/i.exec(req.headers.get("authorization") || "")?.[1]
  if (!token) return reply(401, "session")
  try {
    const auth = connect()
    const claims = await auth.getClaims(token)
    const c = claims.data?.claims
    if (claims.error || !c || c.iss !== project + "/auth/v1" || c.aud !== "authenticated" ||
      c.role !== "authenticated" || !uuid(c.sub) || !uuid(c.session_id) ||
      typeof c.exp !== "number" || !Number.isSafeInteger(c.exp) || c.exp <= Date.now()/1000)
      return reply(401, "session")
    if (c.aal !== "aal2" || c.is_anonymous !== false) return reply(403, "session")
    const current = await auth.getUser(token)
    const user = current.data?.user
    if (current.error || !user || user.id !== c.sub || user.is_anonymous !== false ||
        c.exp <= Date.now()/1000) return reply(401, "session")
    return reply(200, inventory(user.factors))
  } catch {
    return reply(503, "unavailable")
  }
}

// Staging prototype. Never use an admin key here.
Deno.serve((request: Request) => check(request, Deno.env.get("SUPABASE_URL"), () => {
  const keys = JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") || "{}")
  // Only the reported name and the standard default are supported.
  if (!keys || typeof keys !== "object" || Array.isArray(keys)) throw Error("configuration")
  const key = Object.hasOwn(keys, "sb_publishable") ? keys.sb_publishable : keys.default
  if (typeof key !== "string" || !/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) throw Error("configuration")
  return createClient(project, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: (url, init) => fetch(url, { ...init, redirect: "error", signal: AbortSignal.timeout(8000) }) }
  }).auth
}))
