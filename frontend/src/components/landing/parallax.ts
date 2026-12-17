// Only the decorative layers move. Measure their stationary parent to avoid feedback.
export function attachParallax(stage: HTMLElement) {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)")
  let frame = 0
  let visible = true

  function update() {
    frame = 0
    if (!visible || reduced.matches) return
    const { top, height } = stage.getBoundingClientRect()
    if (!height) return
    const compact = window.innerWidth < 1024
    const anchor = compact ? (window.innerHeight - height) / 2 : 145
    const progress = Math.max(-1, Math.min(1, (anchor - top) / height))
    const distance = Math.min(height * (compact ? .125 : .24), 134)
    stage.style.setProperty("--drift", (progress * distance).toFixed(2) + "px")
  }
  function schedule() {
    if (visible && !reduced.matches && !frame) frame = requestAnimationFrame(update)
  }
  function motionChanged() {
    if (reduced.matches) {
      stage.style.removeProperty("--drift")
      stage.style.removeProperty("--aim-x")
      stage.style.removeProperty("--aim-y")
    } else schedule()
  }

  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) visible = entry.isIntersecting
    schedule()
  }, { rootMargin: "120px" })
  observer.observe(stage)
  window.addEventListener("scroll", schedule, { passive: true })
  window.addEventListener("resize", schedule)
  reduced.addEventListener("change", motionChanged)
  schedule()
  return () => {
    observer.disconnect()
    window.removeEventListener("scroll", schedule)
    window.removeEventListener("resize", schedule)
    reduced.removeEventListener("change", motionChanged)
    cancelAnimationFrame(frame)
    stage.style.removeProperty("--drift")
  }
}
