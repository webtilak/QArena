import assert from "node:assert/strict"
import { summarize } from "../src/features/analyticsData.ts"
import { login, registration } from "../src/features/labs.ts"

// Model verified XP transactions locally. No Supabase connection or browser storage.
export function checkChallengeProgress(lab, reports, id, { points, bonus }, maxXp) {
  assert.deepEqual(reports.map(r => r.rule).sort(), [...lab.defects].sort())
  const labs = [login, registration, lab].map(item => ({
    id: item.storage.split(".")[1],
    bug_count: item.defects.length,
    max_xp: item === lab ? maxXp : 100
  }))
  assert.deepEqual(labs.map(item => item.id), ["login", "registration", id])

  const now = Date.UTC(2026, 11, 1)
  const entries = reports.map(({ rule }, i) => ({
    report_id: rule,
    challenge_id: id,
    verified_at: new Date(now - reports.length + i).toISOString(),
    xp: points + (i + 1 === lab.defects.length ? bonus : 0)
  }))
  for (const count of [0, entries.length - 1, entries.length]) {
    const result = summarize({ labs, entries: entries.slice(0, count), details: [] }, now)
    const current = result.labs.find(item => item.id === id)
    const complete = count === entries.length
    assert.equal(current.bugs, count)
    assert.equal(current.done, complete)
    assert.equal(current.xp, complete ? maxXp : count * points)
    assert.equal(result.xp, current.xp)
    for (const other of result.labs.filter(item => item.id !== id)) {
      assert.equal(other.bugs, 0, other.id)
      assert.equal(other.xp, 0, other.id)
    }
  }
}
