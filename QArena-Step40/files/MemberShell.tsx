import { useEffect, useRef, useState, type ReactNode } from "react"
import { Link, useLocation } from "react-router-dom"
import { Award, Bug, ChevronDown, CircleHelp, FileText, LayoutDashboard, Menu, PanelLeft, Trophy, UserRound, X, Layers } from "lucide-react"
import { useAccount } from "../../features/useAccount"
import "./member.css"

const items = [
  ["/dashboard","Dashboard",LayoutDashboard],
  ["/challenges","Challenges",Layers],
  ["/dashboard#reports","My reports",FileText],
  ["/leaderboard","Leaderboard",Trophy],
  ["/dashboard#milestones","Milestones",Award],
  ["/profile","My account",UserRound],
  ["/profile#support","Support",CircleHelp],
] as const

export default function MemberShell({children}:{children:ReactNode}) {
  const {pathname,hash,key} = useLocation()
  const user = useAccount()
  const [compact,setCompact] = useState(()=>{
    try { return localStorage.getItem("qa.nav.compact")==="1" } catch { return false }
  })
  const [open,setOpen] = useState(false)
  const menu = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const drawer = useRef<HTMLDialogElement>(null)
  const path = pathname.toLowerCase().replace(/\/+$/,"")
  const selected = items.find(([url])=>url===path+hash) ?? items.find(([url])=>url===path) ?? items[1]
  function close() { drawer.current?.close(); setOpen(false) }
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
  useEffect(()=>{
    if (!open) return
    function away(e:PointerEvent | FocusEvent) {
      if(e.target instanceof Node && !menu.current?.contains(e.target))setOpen(false)
    }
    document.addEventListener("pointerdown",away)
    document.addEventListener("focusin",away)
    return ()=>{ document.removeEventListener("pointerdown",away); document.removeEventListener("focusin",away) }
  },[open])
  useEffect(()=>{
    close()
    if(!["#reports","#milestones","#support"].includes(hash))return
    // The destination can mount after its account data arrives.
    const observer = new MutationObserver(jump)
    function jump() {
      const target=document.getElementById(hash.slice(1))
      if(!target || document.getElementById("root")?.inert)return
      observer.disconnect()
      target.scrollIntoView({block:"start",behavior:"instant"})
      target.focus({preventScroll:true})
    }
    observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:["inert"]})
    jump()
    return ()=>observer.disconnect()
  },[key,hash])
  function navigation(mobile=false) {
    return <nav className="qm-nav" aria-label={mobile?"Mobile navigation":"Member navigation"}>
      <div className="qm-brand"><Link to="/dashboard" onClick={close} aria-label="QArena dashboard"><i><Bug size={21}/></i><span>QA<b>rena</b></span></Link>
        {mobile && <button aria-label="Close navigation" onClick={close}><X size={21}/></button>}
      </div>
      {items.map(([url,title,Icon],i)=><div key={url} className={i===5?"qm-account-group":""}>
        {(i===0||i===5)&&<small>{i===0?"Practice":"Account"}</small>}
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
        <div ref={menu} className="qm-menu" onKeyDown={e=>{if(e.key==="Escape"){setOpen(false);trigger.current?.focus()}}}>
          <button ref={trigger} aria-label="Account menu" aria-expanded={open} onClick={()=>setOpen(!open)}>
            <i><UserRound size={17}/></i><span>My account</span><ChevronDown size={15}/>
          </button>
          {open && <div className="qm-pop">
            <small>{user?.email}</small>
            <Link to="/profile" onClick={close}><UserRound size={16}/>My account</Link>
            <Link to="/profile#support" onClick={close}><CircleHelp size={16}/>Support</Link>
          </div>}
        </div>
      </header>
      {children}
    </div>
  </div>
}
