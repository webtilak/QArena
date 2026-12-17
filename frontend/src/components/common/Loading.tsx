import { useLayoutEffect, useRef } from "react"
import { beginRead } from "./screen"
import "./loading.css"

export default function Loading({ label, block = false, leaderboard = false, foreground = false }: { label: string; block?: boolean; leaderboard?: boolean; foreground?: boolean }) {
  const fallback = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    if (block && fallback.current) return beginRead(fallback.current, foreground || leaderboard ? label : undefined)
    return undefined
  }, [block, foreground, leaderboard, label])
  if (block) return <span hidden ref={fallback}>{label}</span>
  return (
    <span className="qa-loading">
      <span aria-hidden="true" className="qa-loading-wheel" />
      <span>{label}</span>
    </span>
  )
}
