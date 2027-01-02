import { useLayoutEffect, useRef, useState, type SyntheticEvent } from "react"
import type { User } from "@supabase/supabase-js"
import type { Step } from "../features/useAccount"
import { validBirthday } from "../features/birthday"
import { supabase } from "../lib/supabase"
import { Authenticator } from "./Authenticator"
import { Panel } from "./AccountPages"

const field = "mt-2 block w-full rounded-xl border border-white/15 bg-black/30 p-3 text-white focus:outline-violet-400"
const button = "w-full rounded-xl bg-violet-600 p-3 font-semibold hover:bg-violet-500 disabled:opacity-50"
const login = <a className="block text-center text-violet-300" href="/login">Return to login</a>

function BirthdayForm() {
  const [busy, lock] = useState(false)
  const [checking, check] = useState(false)
  const [message, tell] = useState("")
  const [today] = useState(() => new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Kolkata"}).format(new Date()))
  const pending = useRef<AbortController | null>(null)
  useLayoutEffect(() => () => pending.current?.abort(), [])

  async function submit(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!supabase || pending.current) return
    const date = checking ? "" : String(new FormData(e.currentTarget).get("birthday") ?? "")
    if (!checking && !validBirthday(date, today)) return tell("Enter a valid date of birth.")

    const request = new AbortController()
    const {signal} = request
    pending.current = request
    lock(true)
    tell("")
    // A lost reply does not tell us whether the server accepted the date.
    function uncertain() {
      pending.current = null
      lock(false)
      check(true)
      tell(checking ? "Couldn’t check registration. Try checking again." :
        "We couldn’t confirm the save. Check registration before submitting again.")
    }
    const timer = window.setTimeout(() => {
      request.abort()
      uncertain()
    }, 12000)
    signal.addEventListener("abort", () => window.clearTimeout(timer), {once:true})
    try {
      if (checking) {
        const {data, error} = await supabase.rpc("qa_registered").abortSignal(signal)
        if (signal.aborted) return
        if (error || typeof data !== "boolean") return uncertain()
        if (!data) {
          pending.current = null
          lock(false)
          check(false)
          tell("Registration is still incomplete. Review your date and submit again.")
          return
        }
      } else {
        const {error} = await supabase.rpc("qa_register_birth_date",{p_birth_date:date}).abortSignal(signal)
        if (signal.aborted) return
        if (error) return uncertain()
      }
      window.location.replace("/dashboard")
    } catch {
      if (!signal.aborted) uncertain()
    } finally {
      window.clearTimeout(timer)
    }
  }

  return <Panel title="Complete registration">
    <form onSubmit={submit} className="space-y-5 text-sm">
      <p>Your date of birth is private. It won’t appear on your profile or the leaderboard.</p>
      <label className="block">Date of birth<input className={field+" [color-scheme:dark]"} type="date"
        name="birthday" autoComplete="bday" aria-describedby="birthday-hint" disabled={busy || checking}
        onChange={() => tell("")} min="0001-01-01" max={today} required/></label>
      <p id="birthday-hint" className="text-zinc-300">Use the date picker or type YYYY-MM-DD in a plain text field.</p>
      <button className={button} disabled={busy}>{busy ? "Please wait…" :
        checking ? "Check registration" : "Finish registration"}</button>
    </form>
    <p role="status" className="text-violet-200">{message}</p>
  </Panel>
}

function SecurityForm({mode, onReset}: {onReset?:()=>void; mode: "forgot" | "reset"}) {
  const [busy, lock] = useState(false)
  const [message, tell] = useState("")
  const [done, finish] = useState(false)
  const active = useRef<{timer?: number} | null>(null)
  useLayoutEffect(() => () => {
    window.clearTimeout(active.current?.timer)
    active.current = null
  }, [])
  async function submit(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!supabase || active.current || done) return
    const form = e.currentTarget
    const data = new FormData(form)
    const read = (name:string) => String(data.get(name) ?? "")
    const request: {timer?: number} = {}
    active.current = request
    lock(true)
    tell("")
    try {
      if (mode === "forgot") {
        // The SDK cannot cancel a reset email. Ignore a late result and never resend automatically.
        request.timer = window.setTimeout(() => {
          if (active.current !== request) return
          active.current = null
          lock(false)
          tell("We couldn’t confirm the request. Check your inbox and spam folder before trying again. Use only the newest link.")
        }, 12000)
        const {error} = await supabase.auth.resetPasswordForEmail(read("email").trim(), {
          redirectTo: window.location.origin + "/reset-password",
        })
        if (active.current !== request) return
        if (error && (error.status === 429 || !error.status || error.status >= 500)) {
          return tell("Couldn’t send a link right now. Wait a few minutes and try again.")
        }
        form.reset()
        finish(true)
      } else {
        const password = read("password")
        if (password !== read("confirm")) return tell("The passwords do not match.")
        const {error} = await supabase.auth.updateUser({password})
        if (error) return tell(error.code === "same_password" || error.code === "weak_password"
          ? "Choose a stronger password you haven’t used before." : "Couldn’t reset your password. Request a new link and try again.")
        form.reset()
        onReset?.()
      }
    } catch {
      if (active.current === request) tell("Connection failed. Check your connection and try again.")
    } finally {
      window.clearTimeout(request.timer)
      if (active.current === request) {
        active.current = null
        lock(false)
      }
    }
  }
  const titles = {forgot:"Forgot password?",reset:"Choose a new password"}
  return <Panel title={done ? "Check your email" : titles[mode]}>
    {done ? <p>If this email is registered, look for a reset link in your inbox or spam folder. Only use the newest link.</p> :
    <form onSubmit={submit} className="space-y-5 text-sm">
      {mode === "forgot" ? <>
        <p>Enter the email you use for QArena. We’ll send a password reset link.</p>
        <label className="block">Registered email<input className={field} name="email" type="email" autoComplete="email"
          disabled={busy} onChange={() => tell("")} required/></label>
      </> : <>
        <p>Choose a unique password with at least 8 characters.</p>
        <label className="block">New password<input className={field} type="password" name="password" autoComplete="new-password" minLength={8} required/></label>
        <label className="block">Confirm new password<input className={field} type="password" name="confirm" autoComplete="new-password" minLength={8} required/></label>
      </>}
      <button className={button} disabled={busy}>{busy ? "Please wait…" :
        mode === "forgot" ? "Send reset link" : "Reset password"}</button>
    </form>}
    <p role="status" className="text-violet-200">{message}</p>
    {login}
  </Panel>
}

type Props = {user:User|null; step:Step; recovery:boolean; validLink:boolean}
export default function Security({user,step,recovery,validLink}:Props) {
  const [reset, setReset] = useState("")
  async function completeReset() {
    setReset("Signing out…")
    try {
      const result = await supabase?.auth.signOut({scope:"global"})
      if (result?.error) throw result.error
      setReset("Sign in again with your new password and authenticator.")
    } catch { setReset("Couldn’t sign out all devices. Review your other sessions.") }
  }
  const [error, setError] = useState(false)
  async function leave() {
    try {
      const result = await supabase?.auth.signOut({scope:"local"})
      if (result?.error) throw result.error
      window.location.replace("/login")
    } catch { setError(true) }
  }
  if (!supabase) return <Panel title="Account service unavailable">{login}</Panel>
  if (reset) return <Panel title="Password updated"><p role="status">{reset}</p>{login}</Panel>
  if (recovery && (!validLink || !user)) return <Panel title="Reset link unavailable">
    <p>This link is invalid or has expired.</p>
    <a className="text-violet-300" href="/forgot-password">Request a new link</a>
  </Panel>
  if (!user) return <SecurityForm mode="forgot"/>
  if (recovery && step === "ready") return <SecurityForm key="reset" mode="reset" onReset={completeReset}/>
  return <>
    {step === "birthday" ? <BirthdayForm/> :
      <Panel title={step === "enroll" ? "Protect your account" : "Verify your sign-in"}>
        <p className="break-all text-sm text-zinc-300">{user.email}</p>
        <Authenticator user={user}/>
        {step === "challenge" && <p className="text-sm text-zinc-400">Lost your phone? Use your backup device. Resetting your password keeps two-step verification on.</p>}
      </Panel>}
    <div className="pb-10 text-center">
      <button onClick={leave} className="text-violet-300">Sign out</button>
      {error && <p role="alert">Couldn’t sign out. Try again.</p>}
    </div>
  </>
}
