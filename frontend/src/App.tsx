import { lazy, Suspense, useEffect, useLayoutEffect, useState } from "react"
import { Navigate, useLocation, useNavigationType } from "react-router-dom"
import { appMounted } from "./components/common/screen"
import Loading from "./components/common/Loading"
import { AccountContext, useVerifiedAccount, DeviceFeedback, type DeviceResult } from "./features/useAccount"
import { destination } from "./features/access"

import { recoveryPage, recoveryLink } from "./features/recovery"

const Security = lazy(() => import("./pages/Security"))
const PublicHome = lazy(() => import("./pages/PublicHome"))
const AccountPages = lazy(() => import("./pages/AccountPages"))
const Members = lazy(() => import("./Members"))

export default function App() {
  useLayoutEffect(appMounted, [])
  const { pathname, hash, search } = useLocation()
  const navigation = useNavigationType()
  const quiet = /^\/(profile|leaderboard)\/*$/i.test(pathname)
  const pending = (label:string) => quiet
    ? <p role="status" className="p-8 text-zinc-300">{label}</p>
    : <Loading label={label} block />
  const { user, failed, step } = useVerifiedAccount()
  useLayoutEffect(() => {
    if (navigation !== "POP" && !hash) window.scrollTo({top: 0, behavior: "instant"})
  }, [pathname, hash, navigation])
  useEffect(() => {
    // Recheck the session when Back restores a frozen document after logout.
    const resume = (event: PageTransitionEvent) => {
      if (event.persisted) window.location.reload()
    }
    window.addEventListener("pageshow", resume)
    return () => window.removeEventListener("pageshow", resume)
  }, [])
  // The verified account subtree remounts after MFA_CHALLENGE_VERIFIED.
  const [notice, report] = useState<DeviceResult | null>(null)
  useEffect(() => {
    if (!notice) return
    const id = window.setTimeout(() => report(null), 20000)
    return () => window.clearTimeout(id)
  }, [notice])
  const result = user && notice?.owner === user.id && pathname === "/profile" ? notice : null
  const redirect = destination(pathname, !!user)
  const authError = new URLSearchParams(search).has("error") || new URLSearchParams(hash.slice(1)).has("error")
  return <div id="top" className="min-h-screen bg-arena-background text-white">
    {failed ? <main className="mx-auto max-w-md px-6 py-24 text-center" role="alert">
      <h1 className="text-2xl font-bold">Couldn’t verify your session</h1>
      <p className="my-4">Check your connection and try again.</p>
      <button className="rounded-xl bg-violet-600 px-5 py-3" onClick={()=>window.location.reload()}>Try again</button>
    </main> : user === undefined ? pending("Checking session…")
      : recoveryPage || (user && step !== "ready") || (!user && pathname === "/forgot-password")
        ? <Suspense fallback={pending("Checking account…")}>
            <Security user={user} key={recoveryPage ? "reset" : user?.id} step={step} recovery={recoveryPage} validLink={recoveryLink}/>
          </Suspense>
      : !user && authError && pathname !== "/login" ? <Navigate replace to="/login?error=signin" />
      : redirect ? <Navigate replace to={redirect} />
      : <AccountContext.Provider value={user}>
          <DeviceFeedback.Provider value={{result, report}}>
          <Suspense fallback={pending("Opening QArena…")}>
            {user ? <Members key={user.id}/> : /^\/+$/u.test(pathname) ? <PublicHome /> : <AccountPages />}
          </Suspense>
          </DeviceFeedback.Provider>
        </AccountContext.Provider>}
  </div>
}
