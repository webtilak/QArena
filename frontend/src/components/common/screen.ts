// Each blocking component registers before paint. Only the shared screen animates.
const overlay = document.getElementById("qa-screen")
const content = document.getElementById("root")
const pending = new Set<HTMLElement>()
const reduce = window.matchMedia("(prefers-reduced-motion: reduce)")
let ready = false
let dismissed = false
let timer = 0
let watchdog = 0
let earliestHide = performance.now() + (reduce.matches ? 0 : 800)

function hide() {
  window.clearTimeout(timer)
  window.clearTimeout(watchdog)
  if (overlay) overlay.hidden = true
  if (content) content.inert = false
}

// Escape or a slow connection leaves one plain status in the page.
function fallback() {
  const first = pending.values().next().value
  for (const node of pending) node.hidden = node !== first
}

function dismiss() {
  dismissed = pending.size > 0
  hide()
  fallback()
}

function sync() {
  window.clearTimeout(timer)
  if (pending.size) {
    if (dismissed || !overlay) return fallback()
    if (overlay.hidden) {
      overlay.hidden = false
      if (content) content.inert = true
      earliestHide = performance.now() + (reduce.matches ? 0 : 240)
      watchdog = window.setTimeout(dismiss, 10000)
    }
  } else if (ready) {
    // Allow session checks to hand off to page reads in the same React commit.
    timer = window.setTimeout(() => {
      dismissed = false
      hide()
    }, Math.max(0, earliestHide - performance.now()))
  }
}

if (content && overlay && !overlay.hidden) content.inert = true
watchdog = window.setTimeout(dismiss, 10000)
window.addEventListener("keydown", event => {
  if (event.key === "Escape" && overlay && !overlay.hidden) dismiss()
})

export function appMounted() {
  document.getElementById("qa-slow-start")?.remove()
  ready = true
  sync()
}

export function beginRead(node: HTMLElement, caption?: string) {
  node.hidden = true
  const opening = overlay?.hidden
  pending.add(node)
  sync()
  if (overlay && !overlay.hidden) {
    const message = document.getElementById("qa-screen-message")
    if (message) message.textContent = caption ?? "Loading QArena…"
    if (caption && opening && !reduce.matches) {
      earliestHide = Math.max(earliestHide, performance.now() + 850)
    }
  }
  return () => {
    pending.delete(node)
    sync()
  }
}
