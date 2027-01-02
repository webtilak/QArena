import assert from "node:assert/strict"
import { validBirthday } from "./src/features/birthday.ts"

const today = "2026-12-28"
const valid = ["0001-01-01", "0099-12-31", "2000-02-29", "2024-02-29", "2025-04-30", today]
const invalid = [
  "", " ", "2025-1-01", "01/02/2000", "2025-01-01 ", "0000-01-01",
  "2025-00-01", "2025-13-01", "2025-01-00", "2025-01-32", "2025-04-31",
  "1900-02-29", "2025-02-29", "2025-02-30", "2026-12-29", "2099-01-01",
]
for (const value of valid) assert.equal(validBirthday(value, today), true, value)
for (const value of invalid) assert.equal(validBirthday(value, today), false, value)
console.log(`${valid.length + invalid.length} birthday checks passed`)
