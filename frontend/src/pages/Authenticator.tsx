import { pendingPrimary, type Review } from "../features/restart"
import { restartEnabled, restartPrimary, reviewRestart } from "../features/restartRequest"
import { useEffect, useRef, useState, type SyntheticEvent } from "react"
import type { User } from "@supabase/supabase-js"
import { enrollmentState } from "../features/enrollment"
import { verifiedApps } from "../features/authenticatorDevices"
import { supabase } from "../lib/supabase"

const primary = "w-full rounded-xl bg-violet-600 p-3 font-semibold hover:bg-violet-500 disabled:opacity-50"
type Setup = { id: string; image: string }
const enrollmentDate = new Intl.DateTimeFormat("en-IN", {
  day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata",
})

export function VerifiedApps({ user }: { user: User }) {
  const factors = verifiedApps(user)
  if (!factors.length) return null
  return (
    <ul className="qs-factors" aria-label="Verified authenticators">
      {factors.map((factor, index) => {
        const added = Date.parse(factor.created_at)
        return <li key={factor.id}>
          <div>
            <strong>{factor.friendly_name?.trim() || `Device ${index+1}`}</strong>
            <small>{Number.isFinite(added)
              ? <>Added <time dateTime={factor.created_at}>{enrollmentDate.format(added)}</time> (IST)</>
              : "Enrollment date unavailable"}</small>
          </div>
          <span>Verified</span>
        </li>
      })}
    </ul>
  )
}

export function Authenticator({ user, backup = false }: { user: User; backup?: boolean }) {
  const factors = verifiedApps(user)
  const [setup, setSetup] = useState<Setup>()
  const [selected, choose] = useState(factors[0]?.id ?? "")
  const [busy, setBusy] = useState(false)
  const [message, tell] = useState("")
  const enrolling = backup || !factors.length

  const starting = useRef(false)
  const [pending, setPending] = useState(false)

  const [candidate, setCandidate] = useState<string>()
  const [review, setReview] = useState<Review>()
  const [consent, setConsent] = useState(false)
  const active = useRef(false)
  useEffect(() => {
    active.current = true
    return () => { active.current = false }
  }, [user.id])

  async function restart() {
    if (!restartEnabled || backup || !enrolling || !pending || !candidate || setup ||
        busy || starting.current || (review && !consent)) return
    starting.current = true
    setBusy(true)
    tell("")
    setConsent(false)
    setReview(undefined)
    try {
      if (!review) {
        setReview(await reviewRestart(user.id, candidate))
        return
      }
      setCandidate(undefined)
      const result = await restartPrimary(review, () => active.current)
      if (result === "locked") return tell("Another tab is setting up this device. Check setup status.")
      if (result === "conflict") return tell("The previous setup is still pending. Use the original tab or contact support.")
      setPending(false)
      setSetup(result)
    } catch {
      setCandidate(undefined)
      tell("Couldn’t confirm setup. Check setup status before trying again.")
    } finally { starting.current = false; setBusy(false) }
  }

  async function checkStatus() {
    if (!supabase || busy || starting.current || setup || !pending) return
    starting.current = true
    setBusy(true)
    tell("")
    setCandidate(undefined)
    setReview(undefined)
    setConsent(false)
    try {
      const {data, error} = await supabase.auth.getUser()
      if (error || !data.user) throw new Error()
      const state = enrollmentState(user, data.user, backup)
      if (!backup && state === "pending") setCandidate(pendingPrimary(data.user))
      if (state === "pending")
        return tell("Setup is still pending. Finish it in the original tab. If you closed it and setup stays pending, contact support.")
      if (state !== "ready")
        return tell("Your account or device list changed. Refresh before continuing.")
      setPending(false)
      tell("No pending setup found. You can start setup again.")
    } catch {
      tell("Couldn’t check setup status. Check your connection and try again.")
    } finally { starting.current = false; setBusy(false) }
  }

  async function start() {
    const client = supabase
    if (!client || pending || busy || starting.current || setup) return
    starting.current = true
    setBusy(true)
    tell("")
    async function prepare() {
      if (!client) return
      const {data, error} = await client.auth.getUser()
      if (error || !data.user) throw new Error()
      const state = enrollmentState(user, data.user, backup)
      if (!backup && state === "pending") setCandidate(pendingPrimary(data.user))
      if (state === "pending") {
        setPending(true)
        return tell("Setup is already in progress. Finish it in the original tab. If you closed it, check setup status or contact support.")
      }
      if (state !== "ready")
        return tell("Your account or device list changed. Refresh before starting setup.")
      const result = await client.auth.mfa.enroll({
        factorType: "totp", issuer: "QArena", friendlyName: backup ? "Backup device" : "Primary device",
      })
      if (result.error) throw result.error
      const svg = result.data.totp.qr_code
      setSetup({ id: result.data.id, image: svg.startsWith("data:image/svg+xml;utf-8,")
        ? "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg.slice(svg.indexOf(",")+1)) : svg })
    }
    try {
      if (navigator.locks) {
        await navigator.locks.request("qarena-enrollment-"+user.id, {ifAvailable:true}, async lock => {
          if (!lock) return tell("Setup is already in progress in another tab. Finish it there.")
          await prepare()
        })
      } else {
        await prepare()
      }
    } catch {
      tell("Couldn’t set up this device. Check your connection and try again.")
    } finally { starting.current = false; setBusy(false) }
  }

  async function verify(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!supabase || busy) return
    const form = e.currentTarget
    const code = String(new FormData(form).get("code"))
    const factorId = setup?.id ?? selected
    if (!factorId || !/^\d{6}$/.test(code)) return tell("Enter six digits.")
    setBusy(true)
    tell("")
    try {
      const {error} = await supabase.auth.mfa.challengeAndVerify({factorId, code})
      if (error) throw error
      // MFA_CHALLENGE_VERIFIED triggers a fresh server check above the router.
    } catch {
      form.reset()
      tell("Verification failed. Check the selected device and try a fresh code.")
    } finally { setBusy(false) }
  }

  if (backup && factors.length >= 2) return <p>Backup enabled. You can sign in with either verified device.</p>
  return <div className="space-y-4 text-sm leading-6">
    {enrolling && <p>{backup ? "Keep a second device somewhere safe in case you lose your phone." :
      "Install Google Authenticator on your phone. You’ll need a code each time you sign in."}</p>}
    {enrolling && !setup ? <button type="button" className={primary} disabled={busy} onClick={pending ? checkStatus : start}>
      {pending ? (busy ? "Checking…" : "Check setup status") :
        busy ? "Preparing…" : backup ? "Add backup device" : "Set up Google Authenticator"}
    </button> : <form className="space-y-4" onSubmit={verify}>
      {setup && <>
        <p>In Google Authenticator, tap + and scan this QR code. Keep the QR code private.</p>
        <img className="mx-auto w-52 max-w-full rounded-2xl bg-white p-3" alt="Scan with Google Authenticator" src={setup.image}/>
      </>}
      {!setup && factors.length > 1 && <label className="block">Device
        <select className="mt-2 block w-full rounded-xl bg-zinc-900 p-3" value={selected} onChange={e=>choose(e.target.value)}>
          {factors.map((f,i)=><option key={f.id} value={f.id}>{f.friendly_name || "Device "+(i+1)}</option>)}
        </select>
      </label>}
      <label className="block">6-digit authenticator code
        <input className="mt-2 block w-full rounded-xl border border-white/20 bg-black/30 p-3 text-center text-xl tracking-[.3em]"
          required name="code" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} inputMode="numeric"/>
      </label>
      <button className={primary} disabled={busy}>{busy ? "Verifying…" : "Verify code"}</button>
    </form>}
    {restartEnabled && pending && candidate && !backup && enrolling && !setup && !busy &&
      (review ? <div className="space-y-3 rounded-xl border border-white/20 p-4">
        <p>Restarting may invalidate the previous QR code. If you still have the original tab, finish setup there.</p>
        <label className="flex items-start gap-2">
          <input className="mt-1" type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/>
          I no longer have access to my previous setup screen.
        </label>
        <button type="button" className={primary} disabled={!consent} onClick={restart}>Restart setup</button>
        <button type="button" className="w-full p-2" onClick={()=>{
          setReview(undefined)
          setConsent(false)
          tell("Existing setup kept.")
        }}>Keep existing setup</button>
      </div> : <button type="button" className="w-full rounded-xl border border-white/20 p-3"
        onClick={restart}>Review restart options</button>)}
    <p role="status" className="text-violet-200">{message}</p>
  </div>
}
