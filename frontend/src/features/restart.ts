import type { User } from "@supabase/supabase-js"

export type Review = { user: string; session: string; factor: string; at: number }

export function pendingPrimary(user: User) {
  if (!user.id || user.is_anonymous !== false || !Array.isArray(user.factors) || user.factors.length !== 1) return
  const f = user.factors[0]
  if (f?.status === "unverified" && f.factor_type === "totp" && f.friendly_name === "Primary device" &&
      typeof f.id === "string" && f.id.trim() && f.id === f.id.trim()) return f.id
}

export function eligibleClaims(c: Record<string, unknown>, id: string, now: number) {
  return !!id && c.sub === id && c.role === "authenticated" && c.aud === "authenticated" &&
    c.is_anonymous === false && c.aal === "aal1" && typeof c.session_id === "string" &&
    !!c.session_id.trim() && typeof c.exp === "number" && c.exp > now / 1000
}

export function unchanged(review: Review, current: Review) {
  return review.user === current.user && review.session === current.session &&
    review.factor === current.factor && current.at >= review.at && current.at - review.at < 120000
}
