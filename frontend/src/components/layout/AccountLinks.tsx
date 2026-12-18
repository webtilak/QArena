import Loading from "@/components/common/Loading"
import { Link } from "react-router-dom"
import { useAccount } from "../../features/useAccount"

export default function AccountLinks({ close }: { close?: () => void }) {
  const user = useAccount()
  const style = "rounded-xl bg-violet-600 px-5 py-2.5 text-center text-sm font-semibold text-white hover:bg-violet-500"
  if (user === undefined) return <span className="text-sm"><Loading label="Checking session…" /></span>
  if (user) return <Link className={style} onClick={close} to="/profile">My account</Link>
  return <>
    <Link to="/login" className="text-center text-sm text-zinc-300" onClick={close}>Log in</Link>
    <Link to="/register" className={style} onClick={close}>Get Started</Link>
  </>
}
