import { lazy, Suspense, useLayoutEffect } from "react"
import { Navigate, useLocation, useNavigationType } from "react-router-dom"
import { appMounted } from "./components/common/screen"
import Loading from "./components/common/Loading"
import { AccountContext, useVerifiedAccount } from "./features/useAccount"
import { destination } from "./features/access"
import AccountPages from "@/pages/AccountPages"

const Members = lazy(() => import("./Members"))

export default function App() {
  useLayoutEffect(appMounted, [])
  const { pathname, hash, search } = useLocation()
  const navigation = useNavigationType()
  const { user, failed } = useVerifiedAccount()
  useLayoutEffect(() => {
    if (navigation !== "POP" && !hash) window.scrollTo({top: 0, behavior: "instant"})
  }, [pathname, hash, navigation])
  const redirect = destination(pathname, !!user)
  const authError = new URLSearchParams(search).has("error") || new URLSearchParams(hash.slice(1)).has("error")
  return <div className="min-h-screen bg-arena-background text-white">
    {failed ? <main className="mx-auto max-w-md px-6 py-24 text-center" role="alert">
      <h1 className="text-2xl font-bold">Couldn’t verify your session</h1>
      <p className="my-4">Check your connection and try again.</p>
      <button className="rounded-xl bg-violet-600 px-5 py-3" onClick={()=>window.location.reload()}>Try again</button>
    </main> : user === undefined ? <Loading label="Checking session…" block />
      : redirect ? <Navigate replace to={redirect === "/login" && authError ? "/login?error=signin" : redirect} />
      : <AccountContext.Provider value={user}>
          {user ? <Suspense fallback={<Loading label="Opening QArena…" block />}><Members key={user.id}/></Suspense> : <AccountPages />}
        </AccountContext.Provider>}
  </div>
}
