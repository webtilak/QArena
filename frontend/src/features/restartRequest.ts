import { supabase } from "../lib/supabase"
import { recoveryPage } from "./recovery"
import { eligibleClaims, pendingPrimary, unchanged, type Review } from "./restart"

const url = import.meta.env.VITE_SUPABASE_URL?.trim()
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()
const staging = url === "https://mnullseejrzlrvsaqdqf.supabase.co" &&
  location.origin === "http://localhost:5173" && import.meta.env.VITE_ENABLE_PRIMARY_RESTART === "true"
export const restartEnabled = !recoveryPage && !!navigator.locks &&
  (staging || (url === "https://qa-security.invalid" && location.origin === "http://127.0.0.1:5185"))

async function snapshot(id: string) {
  if (!supabase || !restartEnabled) throw new Error()
  const auth = supabase.auth
  const token = (await auth.getSession()).data.session?.access_token
  if (!token) throw new Error()
  const claims = (await auth.getClaims(token)).data?.claims
  if (!claims || !eligibleClaims(claims, id, Date.now())) throw new Error()
  const user = (await auth.getUser(token)).data.user
  const factor = user && pendingPrimary(user)
  if (!factor || user.id !== id || (await auth.getSession()).data.session?.access_token !== token)
    throw new Error()
  return {token, state: {user:id, session:claims.session_id, factor, at:Date.now()}}
}

export async function reviewRestart(id: string, factor: string): Promise<Review> {
  const {state} = await snapshot(id)
  if (state.factor !== factor) throw new Error()
  return state
}

export async function restartPrimary(review: Review, active: () => boolean) {
  return navigator.locks.request("qarena-enrollment-"+review.user, {ifAvailable:true}, async lock => {
    if (!lock) return "locked"
    const {token, state} = await snapshot(review.user)
    if (!active() || !unchanged(review, state)) throw new Error()
    // Bind this single POST to the exact session checked above, even if another tab signs in.
    const result = await fetch(url+"/auth/v1/factors", {
      method:"POST", redirect:"error", signal:AbortSignal.timeout(10000),
      headers:{apikey:key, Authorization:"Bearer "+token, "Content-Type":"application/json"},
      body:JSON.stringify({factor_type:"totp", friendly_name:"Primary device", issuer:"QArena"}),
    })
    const body = await result.json()
    if (!result.ok && body.code === "mfa_factor_name_conflict") return "conflict"
    const svg = body?.totp?.qr_code
    if (!result.ok || body.type !== "totp" || !body.id || body.id === review.factor ||
        typeof svg !== "string" || !/<svg[\s>]/i.test(svg)) throw new Error()
    const after = await snapshot(review.user)
    if (after.state.session !== review.session || after.state.factor !== body.id || !active()) throw new Error()
    return {id:String(body.id), image:"data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svg)}
  })
}
