import { attachParallax } from "./parallax"
import { useEffect, useRef, useState, type PointerEvent } from "react"
import { ArrowUpRight, ChevronLeft, ChevronRight } from "lucide-react"
import { Link } from "react-router-dom"
import { challenges } from "@/data/challenges"
import { labModels } from "../common/labModels"
import dock from "../../assets/arena/dock.webp"
import robot from "../../assets/arena/scout.webp"
import "./scout.css"

const exhibits = [
  { title: "QA Scout", image: robot, path: "" },
  ...challenges.filter(lab => lab.available && labModels[lab.id]).map(lab => ({
    title: lab.title, image: labModels[lab.id]!, path: lab.path,
  })),
]

function track(event: PointerEvent<HTMLDivElement>) {
  if (event.pointerType !== "mouse" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
  const el = event.currentTarget
  const rect = el.getBoundingClientRect()
  el.style.setProperty("--aim-x", String((event.clientX - rect.left) / rect.width - .5))
  el.style.setProperty("--aim-y", String((event.clientY - rect.top) / rect.height - .5))
}

function center(event: PointerEvent<HTMLDivElement>) {
  event.currentTarget.style.removeProperty("--aim-x")
  event.currentTarget.style.removeProperty("--aim-y")
}

export default function Scout() {
  const stage = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (stage.current) return attachParallax(stage.current)
    return undefined
  }, [])

  const [index, setIndex] = useState(0)
  const item = exhibits[index]!
  const move = (step: number) => setIndex(i => (i + step + exhibits.length) % exhibits.length)
  return (
    <div className="qa-viewer" role="group" aria-label="Meet Scout and explore the labs">
      <div ref={stage} className="qa-stage" aria-hidden="true" onPointerMove={track}
        onPointerLeave={center} onPointerCancel={center}>
        <div className="qa-dial" />
        <div className="qa-rings"><i /><i /></div>
        <img className="qa-base" src={dock} alt="" draggable={false} width="960" height="960" />
        <div key={item.image} className="qa-float">
          <img className={index ? "qa-object" : "qa-robot"} src={item.image} alt="" draggable={false} />
        </div>
        <div className="qa-orbit"><i /><i /></div>
        <span className="qa-key qa-code-key">&lt;/&gt;</span>
        <span className="qa-key qa-pass-key">✓</span>
      </div>
      <div className="qa-switch">
        <button type="button" aria-label="Previous model" onClick={() => move(-1)}><ChevronLeft size={18} /></button>
        <div aria-live="polite" aria-atomic="true">
          {item.path ? <Link to={item.path}>{item.title}<ArrowUpRight size={15} aria-hidden="true" /></Link> : item.title}
        </div>
        <button type="button" aria-label="Next model" onClick={() => move(1)}><ChevronRight size={18} /></button>
      </div>
    </div>
  )
}
