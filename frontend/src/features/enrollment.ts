import type { User } from "@supabase/supabase-js"

type Member = Pick<User, "id" | "is_anonymous" | "factors">

// Starting a new setup must never discard another tab's pending factor.
export function enrollmentState(shown: Member, current: Member, backup: boolean) {
  if (!shown.id || shown.id !== current.id || shown.is_anonymous || current.is_anonymous)
    return "changed"
  const rows = current.factors ?? []
  if (rows.some(f => f.factor_type === "totp" && f.status === "unverified")) return "pending"
  if (rows.some(f => !f.id || f.factor_type !== "totp" || f.status !== "verified")) return "changed"
  const before = (shown.factors ?? []).filter(f => f.factor_type === "totp" && f.status === "verified")
  if (rows.length !== (backup ? 1 : 0) || rows.length !== before.length) return "changed"
  if (backup && (rows[0].id !== before[0].id || rows[0].friendly_name !== before[0].friendly_name))
    return "changed"
  return "ready"
}
