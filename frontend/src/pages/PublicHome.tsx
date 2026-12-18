import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { Bug, Menu, X } from "lucide-react"
import Home from "./Home"

const sections = [
  ["Challenge previews", "previews"],
  ["How it works", "how-it-works"],
  ["Support", "support"],
] as const

export default function PublicHome() {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    // Hash links may arrive before session restoration and lazy loading finish.
    const target = window.location.hash.slice(1)
    if (sections.some(([, id]) => target === id)) {
      document.getElementById(target)?.scrollIntoView({behavior:"instant"})
    }
  }, [])
  return <>
    <header onKeyDown={event=>{if(event.key==="Escape" && open){setOpen(false);document.getElementById("public-toggle")?.focus()}}} className="sticky top-0 z-50 border-b border-white/10 bg-[#070709]">
      <nav aria-label="Public navigation" className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-2 px-3 sm:px-6 lg:px-10">
        <a href="#top" aria-label="QArena home" className="flex items-center gap-2 font-heading text-xl font-bold sm:text-2xl" onClick={()=>setOpen(false)}>
          <span className="grid size-8 place-items-center rounded-xl bg-linear-to-br from-violet-500 to-indigo-600 sm:size-10"><Bug aria-hidden="true" size={22}/></span>
          <span>QA<span className="text-violet-400">rena</span></span>
        </a>
        <div className="hidden items-center gap-7 text-sm text-zinc-300 lg:flex">
          {sections.map(([name,id])=><a key={id} className="hover:text-violet-300" href={"#"+id}>{name}</a>)}
        </div>
        <div className="flex shrink-0 items-center gap-2 text-xs sm:gap-5 sm:text-sm">
          <Link className="py-3 hover:text-violet-300" to="/login">Log in</Link>
          <Link className="rounded-xl bg-violet-600 px-3 py-3 font-semibold hover:bg-violet-500 sm:px-5" to="/register">Get started</Link>
          <button id="public-toggle" type="button" aria-label="Toggle navigation" aria-expanded={open} aria-controls="public-links" className="grid h-11 w-9 place-items-center lg:hidden" onClick={()=>setOpen(!open)}>
            {open ? <X size={20}/> : <Menu size={20}/>}
          </button>
        </div>
      </nav>
      <div id="public-links" hidden={!open} className="absolute inset-x-0 top-full max-h-[calc(100dvh-5rem)] overflow-y-auto border-b border-white/10 bg-[#0d0c12] px-5 py-2 lg:hidden">
        {sections.map(([name,id])=><a key={id} className="block py-3" onClick={()=>setOpen(false)} href={"#"+id}>{name}</a>)}
      </div>
    </header>
    <Home />
  </>
}
