type Page<T> = { data: T[] | null; count: number | null; error: unknown }

// The API may return fewer rows than requested even when more are available.
// Count once, then advance by the actual page length in a stable, unique order.
export async function reportPages<T>(
  signal: AbortSignal,
  fetchPage: (from: number, to: number, options: { count?: "exact" }) => PromiseLike<Page<T>>,
  key: (row: T) => string
) {
  const rows: T[] = []
  const seen = new Set<string>()
  let total: number | null = null
  do {
    signal.throwIfAborted()
    const {data, count, error} = await fetchPage(rows.length, rows.length + 999,
      total === null ? {count: "exact"} : {})
    signal.throwIfAborted()
    if (error || !data) throw new Error("Report query failed")
    if (total === null) total = count
    if (total == null || !Number.isSafeInteger(total) || total < rows.length + data.length ||
        (!data.length && rows.length < total)) throw new Error("Incomplete report result")
    for (const row of data) {
      const id = key(row)
      if (!id || seen.has(id)) throw new Error("Unstable report order")
      seen.add(id)
      rows.push(row)
    }
  } while (rows.length < total)
  return rows
}
