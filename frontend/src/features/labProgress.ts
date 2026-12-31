import type { Challenge, Entry } from "./analyticsData"

export type Score = Pick<Entry, "challenge_id" | "xp">
export type Lab = Pick<Challenge, "id" | "bug_count">

// Progress cards and badge goals need totals, without dashboard charts or streaks.
export function labProgress<T extends Lab>(catalog: T[], entries: Score[]) {
  const totals = new Map<string, {bugs:number; xp:number}>()
  let xp = 0
  for (const entry of entries) {
    const score = Number(entry.xp)
    xp += score
    const group = totals.get(entry.challenge_id) ?? {bugs:0, xp:0}
    group.bugs++
    group.xp += score
    totals.set(entry.challenge_id, group)
  }
  const labs = catalog.map(lab => {
    const group = totals.get(lab.id) ?? {bugs:0, xp:0}
    return {...lab, ...group, done:group.bugs >= lab.bug_count,
      percent:Math.round(100 * group.bugs / lab.bug_count)}
  })
  return {labs, xp, completed:labs.filter(lab=>lab.done).length}
}

export type AttemptScore = Score & Pick<Entry, "verified_at">

export function recommendedLab(labs: {id:string;done:boolean}[], entries: AttemptScore[]) {
  const unfinished = new Set(labs.filter(lab=>!lab.done).map(lab=>lab.id))
  let next = labs.find(lab=>!lab.done)?.id
  let latest = -Infinity
  for (const entry of entries) {
    if (!unfinished.has(entry.challenge_id)) continue
    const time = Date.parse(entry.verified_at)
    // Preserve input order when two verifications have the same timestamp.
    if (time > latest) {
      latest = time
      next = entry.challenge_id
    }
  }
  return next
}
