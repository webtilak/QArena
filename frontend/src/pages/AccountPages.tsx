import Loading from "@/components/common/Loading"
import Analytics from "../features/Analytics"
import { useEffect, useState, type ReactNode, type SyntheticEvent } from "react"
import { Link, Navigate, useLocation } from "react-router-dom"
import { Bug, Eye, EyeOff } from "lucide-react"
import { supabase } from "../lib/supabase"
import { useAccount } from "../features/useAccount"
import { authMessage, checkForm, displayName } from "../features/account"

const field = "mt-2 block w-full rounded-xl border border-white/15 bg-black/30 p-3 text-white focus:outline-violet-400"
const button = "w-full rounded-xl bg-violet-600 p-3 font-semibold hover:bg-violet-500 disabled:opacity-50"
export function Panel({ title, children }: { title: string; children: ReactNode }) {
  return <main className="mx-auto max-w-lg px-5 py-14">
    <Link to="/" className="mb-5 inline-flex text-sm text-violet-300 hover:text-violet-200">← Back to QArena</Link>
    <section className="space-y-6 rounded-3xl border border-white/10 bg-[#111114] p-6 text-white sm:p-9">
      <div className="flex items-center gap-2 text-sm text-violet-300"><Bug size={18}/> QArena account</div>
      <h1 className="font-heading text-3xl font-bold">{title}</h1>
      {children}
    </section>
  </main>
}

function Credentials({ register }: { register: boolean }) {
  const [busy, setBusy] = useState(false)
  const [show, setShow] = useState(false)
  const [message, setMessage] = useState("")
  async function googleLogin() {
    if (!supabase || busy) return
    setBusy(true)
    setMessage("Opening Google…")
    try {
      const result = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: window.location.origin + "/dashboard",
          queryParams: { prompt: "select_account" },
        },
      })
      if (result.error || !result.data.url) {
        setMessage("Could not start Google sign-in. Check the Google provider in Supabase.")
      } else {
        setMessage("")
      }
    } catch {
      setMessage("Could not reach Supabase. Check your connection and try again.")
    } finally {
      setBusy(false)
    }
  }

  async function submit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || !supabase) return
    const form = event.currentTarget
    const data = new FormData(form)
    const read = (key: string) => String(data.get(key) ?? "")
    const name = read("name").trim()
    const email = read("email").trim()
    const password = read("password")
    const issue = checkForm(name, password, read("confirm"), register)
    if (issue) return setMessage(issue)
    setBusy(true)
    setMessage("")
    try {
      const result = register
        ? await supabase.auth.signUp({ email, password, options: {
            data: { display_name: name },
            emailRedirectTo: window.location.origin + "/dashboard",
          } })
        : await supabase.auth.signInWithPassword({ email, password })
      if (result.error) setMessage(authMessage(result.error.code))
      else if (register && !result.data.session) {
        form.reset()
        setShow(false)
        setMessage("Check your inbox and spam folder for the confirmation link. If you already have an account, sign in.")
      }
    } catch {
      setMessage("Connection failed. Check your internet connection and try again.")
    } finally {
      setBusy(false)
    }
  }

  return <Panel title={register ? "Create your account" : "Welcome back"}>
    <p className="text-sm leading-6 text-zinc-400">Use your own account here. Only enter dummy data in the practice challenges.</p>
    {register && <p className="text-sm text-violet-200">Next, verify your account, set up Google Authenticator and enter your date of birth to finish registration.</p>}
    <button type="button" disabled={busy} onClick={googleLogin}
      className="flex w-full items-center justify-center gap-3 rounded-xl bg-white px-4 py-3 font-medium text-zinc-900 hover:bg-zinc-100 disabled:opacity-60">
      Continue with Google
    </button>
    <div className="flex items-center gap-3 text-xs text-zinc-400">
      <span className="h-px flex-1 bg-white/15"/>or use email<span className="h-px flex-1 bg-white/15"/>
    </div>
    <form className="space-y-4 text-sm" onSubmit={submit}>
      {register && <label className="block">Display name<input className={field} name="name" required maxLength={60} autoComplete="nickname"/></label>}
      <label className="block">Email<input name="email" type="email" required className={field} autoComplete="email"/></label>
      <div className="relative">
        <label className="block">Password<input className={field+" pr-14"} type={show ? "text" : "password"} name="password"
          autoComplete={register ? "new-password" : "current-password"} required minLength={register ? 8 : 1}/></label>
        <button type="button" className="absolute right-3 bottom-3 text-zinc-300" onClick={() => setShow(!show)}
          aria-label={show ? "Hide password" : "Show password"}>{show ? <EyeOff size={20}/> : <Eye size={20}/>}</button>
      </div>
      {!register && <Link to="/forgot-password" className="block text-right text-violet-300 hover:underline">Forgot password?</Link>}
      {register && <label className="block">Confirm password<input className={field} name="confirm" autoComplete="new-password" type="password" required/></label>}
      {register && <p className="text-zinc-400">Choose a unique password of at least 8 characters.</p>}
      <button disabled={busy} className={button}>{busy ? <Loading label="Please wait…" /> : register ? "Create account" : "Log in"}</button>
      <p role="status" className="text-violet-200">{message}</p>
    </form>
    <Link className="block text-center text-sm text-violet-300" to={register ? "/login" : "/register"}>
      {register ? "Already registered? Log in" : "New to QArena? Create an account"}
    </Link>
    <p className="text-center text-sm text-zinc-400">Need help? <a className="text-violet-300 underline" href="mailto:qarenatest@gmail.com">Email support</a></p>
  </Panel>
}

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

export default function AccountPages() {
  const user = useAccount()
  const location = useLocation()
  const pathname = location.pathname.toLowerCase().replace(/\/+$/, "")
  const { search, hash } = location
  const failed = new URLSearchParams(search).has("error") || new URLSearchParams(hash.slice(1)).has("error")
  if (!supabase) return <Panel title="Setup needed">Check the project URL and publishable key in .env.local, then restart Vite.</Panel>
  if (user === undefined) return <Panel title="Checking session…"><span role="status"><Loading label="Checking session…" block /></span></Panel>
  if (!user && failed) return <Panel title="Sign-in was not completed"><Link to="/login">Return to login and try again.</Link></Panel>
  if (user) {
    if (pathname !== "/dashboard") return <Navigate replace to="/dashboard"/>
    return <Profile key={user.id} id={user.id} name={displayName(user.user_metadata?.display_name ?? user.user_metadata?.full_name ?? user.user_metadata?.name)} email={user.email ?? ""}/>
  }
  if (pathname === "/dashboard") return <Navigate replace to="/login"/>
  return <Credentials key={pathname} register={pathname === "/register"}/>
}
