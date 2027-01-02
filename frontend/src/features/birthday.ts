// Both values are calendar dates. Use UTC only for the exact round trip so
// local time zones cannot shift the day. The caller supplies today's IST date.
export function validBirthday(value: string, today: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value < "0001-01-01" || value > today) return false
  const date = new Date(value + "T00:00:00Z")
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}
