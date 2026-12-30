import { useLayoutEffect } from "react"
import { appMounted } from "./components/common/screen"

export default function RouteFailure() {
  useLayoutEffect(appMounted, [])
  return <main role="alert" className="mx-auto max-w-lg p-10 text-white">
    <h1 className="text-2xl font-bold">This page could not load</h1>
    <p className="my-4">Check your connection. If you just submitted a report, check its status before submitting again.</p>
    <button className="rounded-lg bg-violet-600 px-4 py-2" onClick={() => window.location.reload()}>Reload page</button>
  </main>
}
