type Inventory = "pair" | "single" | "pending" | "review"
type Local = Inventory | "session" | "changed"
type Reply = { response?: {status:number}; error: unknown; data: unknown }

// The endpoint reports inventory only. The account and exact factor IDs
// must still match the local snapshot before a challenge can start.
export function reconcileInventory(local: Local, reply: Reply): Local | "unavailable" | "limited" {
  if (local === "session" || local === "changed") return local
  const status = reply.response?.status
  if (status === 401 || status === 403) return "session"
  if (status === 429) return "limited"
  const body = reply.data
  if (reply.error || status !== 200 || !body || typeof body !== "object" ||
      Array.isArray(body) || Object.keys(body).length !== 1 || !("state" in body)) return "unavailable"
  const state = body.state
  if (state === "pending" || state === "review") return state
  if (state !== "single" && state !== "pair") return "unavailable"
  return local === state ? local : "changed"
}
