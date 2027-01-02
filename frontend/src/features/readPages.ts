type Page<T> = { data: T[] | null; count: number | null; error: unknown }
type FetchPage<T> = (from: number, to: number, options: { count?: "exact" }) => PromiseLike<Page<T>>

export async function readPages<T>(signal: AbortSignal, fetchPage: FetchPage<T>, key: (row: T) => string) {
  return (await readRange(signal, fetchPage, key)).rows
}

// The server may cap a request below the desired range. Count once and advance
// by the rows actually received, stopping at the end of this view's range.
export async function readRange<T>(
  signal: AbortSignal,
  fetchPage: FetchPage<T>,
  key: (row: T) => string,
  offset = 0,
  limit = Number.MAX_SAFE_INTEGER
) {
  if (!Number.isSafeInteger(offset) || offset < 0 || !Number.isSafeInteger(limit) || limit < 1)
    throw new RangeError("Invalid page range")
  const rows: T[] = []
  const seen = new Set<string>()
  let total: number | null = null
  do {
    signal.throwIfAborted()
    const from = offset + rows.length
    const size = Math.min(1000, limit - rows.length)
    const {data, count, error} = await fetchPage(from, from + size - 1,
      total === null ? {count: "exact"} : {})
    signal.throwIfAborted()
    if (error || !data) throw new Error("Page query failed")
    if (total === null) total = count
    if (total == null || !Number.isSafeInteger(total) || data.length > size ||
        total < from + data.length || (!data.length && from < total)) throw new Error("Incomplete result")
    for (const row of data) {
      const id = key(row)
      if (!id || seen.has(id)) throw new Error("Unstable page order")
      seen.add(id)
      rows.push(row)
    }
  } while (rows.length < limit && offset + rows.length < total)
  return {rows, hasNext: offset + rows.length < total}
}
