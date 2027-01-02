import { createContext, useContext, useEffect, useState } from "react"
import type { User } from "@supabase/supabase-js"
import { supabase } from "../lib/supabase"

import { recoveryPage } from "./recovery"

export type Step = "enroll" | "challenge" | "birthday" | "ready"
type Account = User | null | undefined
export const AccountContext = createContext<Account>(undefined)
export function useAccount() { return useContext(AccountContext) }

// Mounted once above the routes. No page can opt itself into a guest session.
export function useVerifiedAccount() {
  const [user, setUser] = useState<Account>(supabase ? undefined : null)
  const [step, setStep] = useState<Step>("enroll")
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const client = supabase
    if (!client) return
    let revision = 0
    let current = ""
    let token = ""
    let verifying = ""
    let task = 0
    let timeout = 0
    let registration: AbortController | undefined
    function invalidate() {
      revision++
      window.clearTimeout(task)
      window.clearTimeout(timeout)
      registration?.abort()
      registration = undefined
    }
    function expire() {
      invalidate()
      current = verifying = ""
      setUser(undefined)
      setFailed(true)
    }
    timeout = window.setTimeout(expire, 12000)
    const { data } = client.auth.onAuthStateChange((event, session) => {
      const id = session?.user.id
      if (id && !session?.user.is_anonymous && (current === id || verifying === id) && token === session?.access_token &&
          event !== "SIGNED_OUT" && event !== "MFA_CHALLENGE_VERIFIED") return
      token = session?.access_token ?? ""
      invalidate()
      const ticket = revision
      current = verifying = ""
      setFailed(false)
      if (!id || event === "SIGNED_OUT" || session?.user.is_anonymous) {
        setUser(null)
        return
      }
      setUser(undefined)
      verifying = id
      timeout = window.setTimeout(expire, 12000)
      // Run outside the Supabase event callback to avoid waiting on the auth lock.
      task = window.setTimeout(async () => {
        try {
          const result = await client.auth.getUser()
          if (revision !== ticket) return

          const member = result.data.user
          if (result.error && ![401,403].includes(result.error.status ?? 0)) {
            expire()
            return
          }
          if (result.error || !member || member.id !== id || member.is_anonymous) {
            window.clearTimeout(timeout)
            verifying = ""
            setUser(null)
            return
          }
          const factors = member.factors?.filter(f => f.factor_type === "totp" && f.status === "verified") ?? []
          let next: Step = "enroll"
          if (factors.length) {
            const level = await client.auth.mfa.getAuthenticatorAssuranceLevel()
            if (revision !== ticket) return
            if (level.error) throw level.error
            next = "challenge"
            if (level.data.currentLevel === "aal2") {
              next = "ready"
              if (!recoveryPage) {
                registration = new AbortController()
                const registered = await client.rpc("qa_registered").abortSignal(registration.signal)
                if (revision !== ticket) return
                registration = undefined
                if (registered.error || typeof registered.data !== "boolean") throw new Error("Registration unavailable")
                if (!registered.data) next = "birthday"
              }
            }
          }
          if (revision !== ticket) return
          window.clearTimeout(timeout)
          verifying = ""
          setStep(next)
          current = id
          setUser(member)
        } catch {
          if (ticket === revision) expire()
        }
      }, 0)
    })
    return () => {
      invalidate()
      data.subscription.unsubscribe()
    }
  }, [])
  return { user, failed, step }
}

// UI feedback only. Never use this notice to authorize enrollment or removal.
export type DeviceResult = { owner: string; message: string }
export const DeviceFeedback = createContext<{
  result: DeviceResult | null
  report: (value: DeviceResult | null) => void
}>({result:null, report:()=>{}})
