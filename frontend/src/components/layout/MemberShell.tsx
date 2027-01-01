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
  const opener = useRef<HTMLButtonElement>(null)
  const closer = useRef<HTMLButtonElement>(null)
  const sidebar = useRef<HTMLElement>(null)
  const [expanded,setExpanded] = useState(false)
  const path = pathname.toLowerCase().replace(/\/+$/,"")
  const selected = items.find(([url])=>url===path) ?? items[1]
  function open() {
    const dialog = drawer.current
    if (!dialog || dialog.open) return
    // Touch browsers do not always focus the trigger before opening a dialog.
    opener.current?.focus({preventScroll:true})
    dialog.showModal()
    setExpanded(true)
    closer.current?.focus()
  }
  function close() { drawer.current?.close() }
  function toggle() {
    try {localStorage.setItem("qa.nav.compact",compact?"0":"1")} catch { /* optional preference */ }
    setCompact(!compact)
  }
  useEffect(()=>{
    const desktop=window.matchMedia("(min-width: 1024px)")
    // A hidden control can lose focus before the media query change event.
    let last: Element | null = null
    function remember(event: Event) {
      last = event.target instanceof Element
        ? event.target.closest(".qm-side, #qm-collapse, #qm-open, .qm-drawer") : null
    }
    function resize() {
      if (desktop.matches) {
        const transfer = drawer.current?.open || last === opener.current
        drawer.current?.close()
        if (transfer) sidebar.current?.querySelector<HTMLElement>('[aria-current="page"]')?.focus()
      } else if (last === sidebar.current || last?.id === "qm-collapse") {
        opener.current?.focus({preventScroll:true})
      }
    }
    document.addEventListener("focusin",remember)
    document.addEventListener("pointerdown",remember)
    desktop.addEventListener("change",resize)
    return ()=>{
      document.removeEventListener("focusin",remember)
      document.removeEventListener("pointerdown",remember)
      desktop.removeEventListener("change",resize)
    }
  },[])
  useEffect(()=>{ drawer.current?.close() },[key])
  function navigation(mobile=false) {
    const links = items.map(([url,title,Icon],i)=><div key={url} className={i===5?"qm-account-group":""}>
        {(i===0||i===5)&&<small>{i===0?"Practice":"Personal"}</small>}
        <Link to={url} title={title} aria-label={title} onClick={close} aria-current={selected[0]===url?"page":undefined}>
          <Icon size={18} aria-hidden="true"/><span>{title}</span>
        </Link>
      </div>)
    return <nav className="qm-nav" aria-label={mobile?"Mobile navigation":"Member navigation"}>
      <div className="qm-brand"><Link to="/dashboard" onClick={close} aria-label="QArena dashboard"><i><Bug size={21}/></i><span>QA<b>rena</b></span></Link>
        {mobile && <button ref={closer} aria-label="Close navigation" onClick={close}><X size={21}/></button>}
      </div>
      {mobile ? <div className="qm-drawer-links" tabIndex={-1} onFocus={event=>{
        // Keep the outline visible when a link sits just past the scroll edge.
        if (event.target.matches("a")) {
          event.target.scrollIntoView({block:"nearest",behavior:"instant"})
        }
      }}>{links}</div> : links}
    </nav>
  }
  return <div className={"qm-app"+(compact?" qm-compact":"")}>
    <a className="qm-skip" href="#qm-content" onClick={event=>{
      event.preventDefault()
      const target = document.getElementById("qm-content")
      target?.focus({preventScroll:true})
      target?.scrollIntoView({block:"start",behavior:"instant"})
    }}>Skip to content</a>
    <aside ref={sidebar} className="qm-side">{navigation()}</aside>
    <dialog ref={drawer} id="qm-navigation" className="qm-drawer"
      onClose={event=>setExpanded(event.currentTarget.open)} aria-label="Navigation" onClick={e=>{if(e.target===e.currentTarget)close()}}>{navigation(true)}</dialog>
    <div className="qm-work">
      <header className="glass-navbar qm-top">
        <button id="qm-collapse" aria-label={compact?"Expand sidebar":"Collapse sidebar"} aria-expanded={!compact} onClick={toggle}><PanelLeft size={19}/></button>
        <button ref={opener} id="qm-open" aria-label="Open navigation" aria-haspopup="dialog"
          aria-controls="qm-navigation" aria-expanded={expanded} onClick={open}><Menu size={21}/></button>
        <strong>{selected[1]}</strong>
      </header>
      <div id="qm-content" tabIndex={-1}>{children}</div>
    </div>
  </div>
}
