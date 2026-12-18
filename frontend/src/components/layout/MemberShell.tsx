import { useEffect, useRef, useState, type ReactNode } from "react"
import { Link, useLocation } from "react-router-dom"
import { Award, Bug, CircleHelp, FileText, LayoutDashboard, Menu, PanelLeft, Trophy, UserRound, X, Layers } from "lucide-react"
import "./member.css"

const items = [
  ["/dashboard","Dashboard",LayoutDashboard],
  ["/challenges","Challenges",Layers],
  ["/reports","My reports",FileText],
  ["/leaderboard","Leaderboard",Trophy],
  ["/milestones","Milestones",Award],
  ["/profile","My account",UserRound],
  ["/support","Support",CircleHelp],
] as const

export default function MemberShell({children}:{children:ReactNode}) {
  const {pathname,key} = useLocation()
  const [compact,setCompact] = useState(()=>{
    try { return localStorage.getItem("qa.nav.compact")==="1" } catch { return false }
  })
  const drawer = useRef<HTMLDialogElement>(null)
  const path = pathname.toLowerCase().replace(/\/+$/,"")
  const selected = items.find(([url])=>url===path) ?? items[1]
  function close() { drawer.current?.close() }
  function toggle() {
    try {localStorage.setItem("qa.nav.compact",compact?"0":"1")} catch { /* optional preference */ }
    setCompact(!compact)
  }
  useEffect(()=>{
    const desktop=window.matchMedia("(min-width: 1024px)")
    const resize=()=>{if(desktop.matches)drawer.current?.close()}
    desktop.addEventListener("change",resize)
    return ()=>desktop.removeEventListener("change",resize)
  },[])
  useEffect(()=>{ drawer.current?.close() },[key])
  function navigation(mobile=false) {
    return <nav className="qm-nav" aria-label={mobile?"Mobile navigation":"Member navigation"}>
      <div className="qm-brand"><Link to="/dashboard" onClick={close} aria-label="QArena dashboard"><i><Bug size={21}/></i><span>QA<b>rena</b></span></Link>
        {mobile && <button aria-label="Close navigation" onClick={close}><X size={21}/></button>}
      </div>
      {items.map(([url,title,Icon],i)=><div key={url} className={i===5?"qm-account-group":""}>
        {(i===0||i===5)&&<small>{i===0?"Practice":"Personal"}</small>}
        <Link to={url} title={title} aria-label={title} onClick={close} aria-current={selected[0]===url?"page":undefined}>
          <Icon size={18} aria-hidden="true"/><span>{title}</span>
        </Link>
      </div>)}
    </nav>
  }
  return <div className={"qm-app"+(compact?" qm-compact":"")}>
    <aside className="qm-side">{navigation()}</aside>
    <dialog ref={drawer} className="qm-drawer" aria-label="Navigation" onClick={e=>{if(e.target===e.currentTarget)close()}}>{navigation(true)}</dialog>
    <div className="qm-work">
      <header className="glass-navbar qm-top">
        <button id="qm-collapse" aria-label={compact?"Expand sidebar":"Collapse sidebar"} aria-expanded={!compact} onClick={toggle}><PanelLeft size={19}/></button>
        <button id="qm-open" aria-label="Open navigation" onClick={()=>drawer.current?.showModal()}><Menu size={21}/></button>
        <strong>{selected[1]}</strong>
      </header>
      {children}
    </div>
  </div>
}
