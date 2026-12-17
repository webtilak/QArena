// Measure the static steps. The moving artwork never determines the scroll position.
export function followSteps(root: HTMLElement) {
  const rows = Array.from(root.querySelectorAll(".trail-step"))
  const reduce = matchMedia("(prefers-reduced-motion: reduce)")
  const desktop = matchMedia("(min-width: 850px) and (min-height: 600px)")
  let frame = 0
  let visible = true

  function paint() {
    frame = 0
    if (!visible || !rows.length) return
    const centers = rows.map(row => {
      const rect = row.getBoundingClientRect()
      return rect.top + rect.height / 2
    })
    const focus = innerHeight / 2 + (desktop.matches ? 42 : 0)
    const first = centers[0] ?? 0
    const last = centers[centers.length - 1] ?? first
    const phase = Math.min(1, Math.max(0, (focus - first) / Math.max(last - first, 1)))
    const active = centers.reduce((best, y, i) =>
      Math.abs(y - focus) < Math.abs((centers[best] ?? y) - focus) ? i : best, 0)
    root.dataset.step = String(active)
    if (reduce.matches) return
    const offset = (phase - .5) * (desktop.matches ? 156 : 58)
    root.style.setProperty("--travel", offset.toFixed(2) + "px")
    root.style.setProperty("--turn", (phase * 112 - 56).toFixed(2) + "deg")
    root.style.setProperty("--phase", String(phase))
  }
  function schedule() {
    if (!frame && visible) frame = requestAnimationFrame(paint)
  }
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) visible = entry.isIntersecting
    schedule()
  }, { rootMargin: "160px" })
  observer.observe(root)
  const resize = new ResizeObserver(schedule)
  for (const row of rows) resize.observe(row)
  window.addEventListener("scroll", schedule, { passive: true })
  window.addEventListener("resize", schedule)
  reduce.addEventListener("change", schedule)
  schedule()
  return () => {
    cancelAnimationFrame(frame)
    observer.disconnect()
    resize.disconnect()
    window.removeEventListener("scroll", schedule)
    window.removeEventListener("resize", schedule)
    reduce.removeEventListener("change", schedule)
  }
}
