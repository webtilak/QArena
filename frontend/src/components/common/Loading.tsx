import { useLayoutEffect, useRef } from "react"
import { beginRead } from "./screen"
import "./loading.css"

export default function Loading({ label, block = false, leaderboard = false }: { label: string; block?: boolean; leaderboard?: boolean }) {
  const fallback = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    if (block && fallback.current) return beginRead(fallback.current, leaderboard)
    return undefined
  }, [block, leaderboard])
  if (block) return <span hidden ref={fallback}>{label}</span>
  return (
    <span className="qa-loading">
      <span aria-hidden="true" className="qa-loading-wheel" />
      <span>{label}</span>
    </span>
  )
}
