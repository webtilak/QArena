// Each report view owns one read. Cleanup also covers transports that ignore abort.
export function reportRead<T>(
  load: (signal: AbortSignal) => Promise<T>,
  success: (value: T) => void,
  failure: () => void
) {
  const controller = new AbortController()
  const { signal } = controller
  function fail() {
    if (signal.aborted) return
    controller.abort()
    failure()
  }
  const deadline = window.setTimeout(fail, 12000)
  load(signal).then(value => {
    if (!signal.aborted) success(value)
  }, fail).finally(() => window.clearTimeout(deadline))
  return () => {
    window.clearTimeout(deadline)
    controller.abort()
  }
}
