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
