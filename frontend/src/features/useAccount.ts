import { createContext, useContext, useEffect, useState } from "react"
import type { User } from "@supabase/supabase-js"
import { supabase } from "../lib/supabase"

type Account = User | null | undefined
// Distinguish the member's Log out action from a session expiring in the background.
export const LogoutIntent = createContext<(pending: boolean) => void>(() => {})
export const AccountContext = createContext<Account>(undefined)
export function useAccount() { return useContext(AccountContext) }

// Mounted once above the routes. No page can opt itself into a guest session.
export function useVerifiedAccount() {
  const [user, setUser] = useState<Account>(undefined)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const client = supabase
    if (!client) { setUser(null); return }
    let revision = 0
    let current = ""
    let verifying = ""
    let task = 0
    let timeout = 0
    function expire() {
      revision++
      current = verifying = ""
      setUser(undefined)
      setFailed(true)
    }
    timeout = window.setTimeout(expire, 12000)
    const { data } = client.auth.onAuthStateChange((event, session) => {
      const id = session?.user.id
      if (id && (current === id || verifying === id) && event !== "SIGNED_OUT") return
      const ticket = ++revision
      window.clearTimeout(task)
      window.clearTimeout(timeout)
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
          window.clearTimeout(timeout)
          verifying = ""
          const member = result.data.user
          if (result.error && ![401,403].includes(result.error.status ?? 0)) {
            expire()
            return
          }
          if (result.error || !member || member.id !== id || member.is_anonymous) {
            setUser(null)
            return
          }
          current = id
          setUser(member)
        } catch {
          if (ticket === revision) { window.clearTimeout(timeout); expire() }
        }
      }, 0)
    })
    return () => {
      revision++
      window.clearTimeout(task)
      window.clearTimeout(timeout)
      data.subscription.unsubscribe()
    }
  }, [])
  return { user, failed }
}
