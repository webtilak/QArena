import assert from "node:assert/strict"
import { verifiedApps } from "./src/features/authenticatorDevices.ts"

const primary = { id: "p", friendly_name: "Primary device", factor_type: "totp", status: "verified" }
const backup = { ...primary, id: "b", friendly_name: "Backup device" }
const pending = { ...primary, id: "u", status: "unverified" }
const phone = { ...primary, id: "t", factor_type: "phone" }
const factors = Object.freeze([backup, pending, phone, primary])
const ids = user => verifiedApps(user).map(f => f.id)
assert.deepEqual(ids({}), [])
assert.deepEqual(ids({ factors }), ["p", "b"])
assert.equal(factors[0].id, "b")
assert.deepEqual(ids({ factors: [backup] }), ["b"])
assert.deepEqual(ids({ factors: [pending, phone] }), [])
assert.deepEqual(ids({ factors: [{ ...primary, friendly_name: " Primary DEVICE " }, backup] }), ["p", "b"])
const other = { ...primary, id: "x", friendly_name: "Other" }
const unnamed = { ...primary, id: "z", friendly_name: undefined }
assert.deepEqual(ids({ factors: [other, backup, primary] }), ["p", "b", "x"])
assert.deepEqual(ids({ factors: [unnamed, other] }), ["x", "z"])
assert.deepEqual(ids({ factors: [other, unnamed] }), ["x", "z"])
assert.deepEqual(ids({ factors: [primary, backup] }), ["p", "b"])
assert.deepEqual(ids({ factors: [{ ...primary, id: "a" }, primary] }), ["a", "p"])
console.log("11 authenticator filtering and ordering checks passed")
