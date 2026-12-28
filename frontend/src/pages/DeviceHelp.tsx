import { useRef, useState } from "react"
import type { User } from "@supabase/supabase-js"
import { replacementCheck, verifiedApps } from "../features/authenticatorDevices"
import { supabase } from "../lib/supabase"

const advice = {
  single: "Only one authenticator is verified. Keep it enrolled. If you still have access, add a backup on a separate device first.",
  pending: "An authenticator setup is pending. Check your other tabs and refresh before continuing.",
  review: "The device list is ambiguous. Keep all entries and contact support for help.",
  session: "We couldn’t confirm your current account and two-step verification. Refresh and try again.",
  changed: "Your authenticator list changed. Refresh this page before continuing.",
}

export default function DeviceHelp({user}: {user: User}) {
  const apps = verifiedApps(user)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState("")
  const active = useRef(0)
  const sequence = useRef(0)
  if (!apps.length) return null

  async function check(target: string) {
    if (!supabase || active.current) return
    const ticket = ++sequence.current
    active.current = ticket
    setBusy(true)
    setMessage("")
    try {
      const { data, error } = await supabase.auth.getUser()
      if (error || !data.user) throw new Error()
      const level = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
      if (level.error) throw new Error()
      if (active.current !== ticket) return
      const result = replacementCheck(user, data.user, level.data.currentLevel, target)
      if (result.status !== "pair") return setMessage(advice[result.status])
      const other = apps.find(f => f.id === result.otherId)
      setMessage(`The other verified entry is “${other?.friendly_name}”. Check that you can open it on a phone you still control. Keep both entries until you have confirmed access.`)
    } catch {
      if (active.current === ticket) setMessage("Couldn’t check your devices. Check your connection and try again.")
    } finally {
      if (active.current === ticket) {
        active.current = 0
        setBusy(false)
      }
    }
  }

  return <details className="qs-device-help" onToggle={event => {
    if (!event.currentTarget.open) {
      active.current = 0
      setMessage("")
      setBusy(false)
    }
  }}>
    <summary>Lost or changed your phone?</summary>
    <p>Which authenticator is affected? This check only reads your account. It won’t replace or remove anything.</p>
    <div className="qs-actions">
      {apps.map((app, i) => <button type="button" key={app.id} className="qs-secondary"
        disabled={busy || !supabase} onClick={() => check(app.id)}>
        {app.friendly_name?.trim() || `Device ${i+1}`}
      </button>)}
    </div>
    <div role="status">{busy ? "Checking your devices…" : message}</div>
    <p>Synced codes can appear on multiple phones. If a lost phone held both entries or you can’t access either one, contact support. Never share a code or setup QR image.</p>
  </details>
}
