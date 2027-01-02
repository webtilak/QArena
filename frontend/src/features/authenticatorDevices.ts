import type { User } from "@supabase/supabase-js"

type Factor = NonNullable<User["factors"]>[number]

// Names are display hints only. Always select factors by their server IDs.
function rank(f: Factor) {
  const name = f.friendly_name?.trim().toLowerCase()
  if (name === "primary device") return 0
  if (name === "backup device") return 1
  return 2
}

export function verifiedApps(user: Pick<User, "factors">) {
  return (user.factors ?? [])
    .filter(f => f.factor_type === "totp" && f.status === "verified")
    .sort((a, b) => rank(a) - rank(b) || a.id.localeCompare(b.id))
}

type Member = Pick<User, "id" | "factors" | "is_anonymous">
type Check = { status: "pair"; otherId: string } |
  { status: "session" | "pending" | "changed" | "single" | "review" }

// Read-only guidance. A successful check never authorizes a change.
export function replacementCheck(shown: Member, current: Member, level: string | null, target: string): Check {
  if (!shown.id || current.id !== shown.id || shown.is_anonymous || current.is_anonymous || level !== "aal2")
    return { status: "session" }
  if (current.factors?.some(f => f.factor_type === "totp" && f.status !== "verified"))
    return { status: "pending" }
  const before = verifiedApps(shown)
  const after = verifiedApps(current)
  if (before.length !== after.length || after.some((f, i) =>
    f.id !== before[i].id || f.friendly_name !== before[i].friendly_name))
    return { status: "changed" }
  if (!target || !after.some(f => f.id === target)) return { status: "changed" }
  if (after.length === 1) return { status: "single" }
  if (after.length !== 2 || after.some(f => !f.id) || after[0].id === after[1].id ||
      rank(after[0]) !== 0 || rank(after[1]) !== 1) return { status: "review" }
  return { status: "pair", otherId: after[0].id === target ? after[1].id : after[0].id }
}
