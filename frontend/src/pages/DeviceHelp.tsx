import { useContext, useEffect, useId, useRef, useState, type SyntheticEvent } from "react"
import type { User } from "@supabase/supabase-js"
import { replacementCheck, verifiedApps } from "../features/authenticatorDevices"
import { reconcileInventory } from "../features/deviceInventory"
import { supabase } from "../lib/supabase"

import { DeviceFeedback } from "../features/useAccount"

type Pair = { target: string; otherId: string; name: string }

const advice = {
  unavailable: "Device verification is unavailable. Select the affected device to try again.",
  limited: "Too many requests. Wait a moment, then select the affected device again.",
  single: "Only one authenticator is verified. Keep it enrolled. If you still have access, add a backup on a separate device first.",
  pending: "An authenticator setup is pending. Check your other tabs and refresh before continuing.",
  review: "The device list is ambiguous. Keep all entries and contact support for help.",
  session: "We couldn’t confirm your current account and two-step verification. Refresh and try again.",
  changed: "Your authenticator list changed. Refresh this page before continuing.",
}

async function checkInventory(shown: User, target: string) {
  if (!supabase) throw new Error()
  const account = await supabase.auth.getUser()
  if (account.error || !account.data.user) throw new Error()
  const level = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
  if (level.error) throw new Error()
  const local = replacementCheck(shown, account.data.user, level.data.currentLevel, target)
  if (local.status === "session" || local.status === "changed") return local
  const reply = await supabase.functions.invoke("hyper-responder", {method:"GET", timeout:10000})
  const status = reconcileInventory(local.status, reply)
  return status === "pair" ? local : {status}
}

export default function DeviceHelp({user, setBusy: lock}: {user: User; setBusy: (value:boolean)=>void}) {
  const {report} = useContext(DeviceFeedback)
  const [pair, selectPair] = useState<Pair | null>(null)
  const [sending, setSending] = useState(false)
  const apps = verifiedApps(user)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState("")
  const [invalidCode, setInvalidCode] = useState(false)
  const errorId = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const active = useRef(0)
  const sequence = useRef(0)
  useEffect(() => () => { active.current = 0 }, [])
  if (!apps.length) return null

  async function check(target: string) {
    if (!supabase || active.current) return
    report(null)
    setInvalidCode(false)
    selectPair(null)
    const ticket = ++sequence.current
    active.current = ticket
    setBusy(true)
    setMessage("")
    try {
      const result = await checkInventory(user, target)
      if (active.current !== ticket) return
      if (result.status !== "pair") return setMessage(advice[result.status])
      const other = apps.find(f => f.id === result.otherId)
      if (!other?.friendly_name) return setMessage(advice.review)
      selectPair({target, otherId:other.id, name:other.friendly_name})
    } catch {
      if (active.current === ticket) setMessage("Couldn’t check your devices. Check your connection and try again.")
    } finally {
      if (active.current === ticket) {
        active.current = 0
        setBusy(false)
      }
    }
  }

  function clear() {
    setInvalidCode(false)
    active.current = 0
    setMessage("")
    setBusy(false)
    selectPair(null)
    report(null)
  }

  async function verify(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!pair || active.current || !supabase) return
    const form = event.currentTarget
    const code = String(new FormData(form).get("remainingCode") ?? "")
    if (!/^[0-9]{6}$/.test(code)) return setInvalidCode(true)
    form.reset()
    setInvalidCode(false)
    const ticket = ++sequence.current
    active.current = ticket
    lock(true)
    setSending(true)
    setMessage("")
    let submitted = false
    try {
      const fresh = await checkInventory(user, pair.target)
      if (active.current !== ticket) return
      if (fresh.status !== "pair" || fresh.otherId !== pair.otherId) {
        selectPair(null)
        setMessage(fresh.status === "pair" ? advice.changed : advice[fresh.status])
        return
      }
      report({owner:user.id, message:"Checking the other authenticator…"})
      submitted = true
      const response = await supabase.auth.mfa.challengeAndVerify({factorId:fresh.otherId, code})
      if (response.error) {
        report(null)
        setMessage(response.error.status === 429 ? "Too many attempts. Wait before trying again." :
          "Couldn’t verify the code. Check the selected app and try a fresh code.")
        return
      }
      // A successful SDK call can already have unmounted this form.
      if (response.data.user.id !== user.id) throw new Error()
      const updated = await supabase.auth.getUser()
      const assurance = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
      if (updated.error || !updated.data.user || assurance.error) throw new Error()
      const final = replacementCheck(user, updated.data.user, assurance.data.currentLevel, pair.target)
      if (final.status !== "pair" || final.otherId !== pair.otherId) throw new Error()
      report({owner:user.id, message:pair.name + " code accepted. Both authenticators remain enrolled."})
      selectPair(null)
    } catch {
      if (submitted) report({owner:user.id, message:"Couldn’t confirm the result. Refresh and check your devices."})
      else if (active.current === ticket) {
        selectPair(null)
        setMessage(advice.unavailable)
      }
    } finally {
      lock(false)
      if (active.current === ticket) {
        active.current = 0
        setSending(false)
      }
    }
  }

  return <details className="qs-device-help" onToggle={event => {
    if (!event.currentTarget.open && !sending) clear()
  }}>
    <summary>Lost or changed your phone?</summary>
    <p>Which authenticator is affected? You can test the other authenticator without replacing or removing either entry.</p>
    <div className="qs-actions">
      {apps.map((app, i) => <button type="button" key={app.id} className="qs-secondary"
        disabled={busy || sending || !supabase} onClick={event => {
          trigger.current = event.currentTarget
          void check(app.id)
        }}>
        {app.friendly_name?.trim() || `Device ${i+1}`}
      </button>)}
    </div>
    {pair && <form key={pair.otherId} onSubmit={verify}>
      <label>6-digit code from {pair.name}
        <input name="remainingCode" type="text" inputMode="numeric" autoComplete="one-time-code"
          required pattern="[0-9]{6}" maxLength={6} disabled={sending}
          aria-invalid={invalidCode || undefined} aria-describedby={invalidCode ? errorId : undefined}
          onInvalid={event => {
            // Keep browser validation, but show the error beside the field.
            event.preventDefault()
            setMessage("")
            setInvalidCode(true)
            event.currentTarget.focus()
          }}
          onInput={() => setInvalidCode(false)}/>
      </label>
      {invalidCode && <p id={errorId} role="alert">Enter all six digits from your authenticator app.</p>}
      <p>Use a fresh code from a phone you control. Verification may sign you out on other devices.</p>
      <div className="qs-actions">
        <button className="qs-primary" disabled={sending}>{sending ? "Verifying…" : "Verify other device"}</button>
        <button className="qs-secondary" type="button" disabled={sending} onClick={() => {
          clear()
          trigger.current?.focus()
        }}>Cancel</button>
      </div>
    </form>}
    <div role="status">{busy ? "Checking your devices…" : message}</div>
    <p>Synced codes can appear on multiple phones. If a lost phone held both entries or you can’t access either one, contact support. Never share a code or setup QR image.</p>
  </details>
}
