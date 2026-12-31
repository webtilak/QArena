import { useEffect, useState } from "react"
import { Navigate } from "react-router-dom"
import Analytics from "../features/Analytics"
import { displayName } from "../features/account"
import { useAccount } from "../features/useAccount"
import { supabase } from "../lib/supabase"

function Profile({ id, name, email }: { id: string; name: string; email: string }) {
  const [profile, setProfile] = useState<{ display_name: string; avatar: string | null }>()
  const [problem, setProblem] = useState("")
  const [retry, setRetry] = useState(0)
  function refreshProfile() {
    setProblem("")
    setRetry(n => n + 1)
  }
  useEffect(() => {
    let live = true
    const client = supabase
    if (!client) return
    const controller = new AbortController()
    const deadline = window.setTimeout(() => {
      live = false
      controller.abort()
      setProblem("Your profile could not be loaded. Please try again.")
    }, 12000)
    async function load() {
      if (!client) return
      const read = () => client.from("profiles").select("display_name,avatar")
        .eq("user_id", id).abortSignal(controller.signal).maybeSingle()
      const existing = await read()
      if (!live) return
      if (existing.error) throw existing.error
      if (existing.data) return setProfile(existing.data)
      // The Step 13 schema sets user_id from auth.uid(). Never supply it from the form.
      const result = await client.from("profiles").insert({ display_name: name })
      if (result.error && result.error.code !== "23505") throw result.error
      if (!live) return
      const saved = await read()
      if (saved.error || !saved.data) throw new Error("Missing profile")
      if (live) setProfile(saved.data)
    }
    load().catch(() => {
      if (live) setProblem("Your profile could not be loaded. Please try again.")
    }).finally(() => window.clearTimeout(deadline))
    return () => {
      live = false
      window.clearTimeout(deadline)
      controller.abort()
    }
  }, [id, name, retry])

  return <Analytics pendingProfile={!profile && !problem} id={id} name={profile?.display_name || name} email={email}
    avatar={profile?.avatar ?? ""} refreshProfile={refreshProfile}>
    <div role="status" className="text-sm text-violet-200">{problem || null}</div>
    {problem && <button onClick={refreshProfile}>Retry profile</button>}
  </Analytics>
}

export default function Dashboard() {
  const user = useAccount()
  if (user === undefined) return <p role="status">Checking session…</p>
  if (!user) return <Navigate replace to="/login"/>
  return <Profile key={user.id} id={user.id} name={displayName(user.user_metadata?.display_name ?? user.user_metadata?.full_name ?? user.user_metadata?.name)} email={user.email ?? ""}/>
}
