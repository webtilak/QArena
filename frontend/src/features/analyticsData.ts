export type Challenge = { id: string; title: string; difficulty: string; bug_count: number; max_xp: number }
export type Entry = { report_id: string; challenge_id: string; verified_at: string; xp: number }
export type Detail = { id: string; title: string }
export type Dataset = { labs: Challenge[]; entries: Entry[]; details: Detail[] }

const day = 86400000
// IST is UTC + 05:30 year-round. Use calendar days rather than elapsed 24-hour periods.
const ist = (time: number) => Math.floor((time + 19800000) / day)
const dayLabel = new Intl.DateTimeFormat("en-IN",{timeZone:"UTC",day:"numeric",month:"short"})
const order = ["login","registration","calculator","cart","exam"]
export function summarize(data: Dataset, now = Date.now()) {
  const dated = data.entries.map(entry => ({entry,time:Date.parse(entry.verified_at)}))
    .sort((a,b) => b.time-a.time)
  const entries = dated.map(row => row.entry)
  const byDay = new Map<number, {bugs:number; xp:number}>()
  for (const {entry,time} of dated) {
    const key = ist(time)
    const totals = byDay.get(key) ?? {bugs:0,xp:0}
    totals.bugs++
    totals.xp += Number(entry.xp)
    byDay.set(key,totals)
  }
  const sum = (rows: Entry[]) => rows.reduce((n,t) => n + Number(t.xp),0)
  const labs = [...data.labs].sort((a,b) => order.indexOf(a.id)-order.indexOf(b.id)).map(lab => {
    const rows = entries.filter(t => t.challenge_id === lab.id)
    return {...lab, bugs: rows.length, xp: sum(rows), done: rows.length >= lab.bug_count,
      percent: Math.round(100*rows.length/lab.bug_count)}
  })
  const completed = labs.filter(l => l.done).length
  const next = entries.map(t => labs.find(l => l.id === t.challenge_id && !l.done)).find(Boolean)
    ?? labs.find(l => !l.done)
  const today = ist(now)
  let streak = 0
  for (let d = byDay.has(today) ? today : today-1; byDay.has(d); d--) streak++
  const days = Array.from({length:14},(_,i) => {
    const d = today - 13 + i
    const totals = byDay.get(d)
    return { label: dayLabel.format(d*day), bugs: totals?.bugs ?? 0, xp: totals?.xp ?? 0 }
  })
  return { labs, completed, next, streak, days, entries, xp: sum(entries),
    max: labs.reduce((n,l) => n+Number(l.max_xp),0), total: labs.reduce((n,l) => n+Number(l.bug_count),0),
    completion: labs.length ? Math.round(100*completed/labs.length) : 0 }
}
