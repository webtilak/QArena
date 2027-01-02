import assert from "node:assert/strict"
import { reconcileInventory } from "./src/features/deviceInventory.ts"

let checks = 0
function verify(expected, local, data, status = 200, error = null) {
  assert.equal(reconcileInventory(local, { data, response: {status}, error }), expected)
  checks++
}
const pair = {state:"pair"}
for (const state of ["pair","single","pending","review"]) verify(state, state, {state})
for (const state of ["session","changed"]) verify(state, state, pair)
for (const state of ["pending","review"]) verify(state, "pair", {state})
verify("changed", "single", pair)
verify("changed", "pair", {state:"single"})
for (const status of [401,403]) verify("session","pair",pair,status)
verify("limited","pair",pair,429)
for (const status of [204,404,500,503]) verify("unavailable","pair",pair,status)
for (const data of [null, [], "pair", {}, {state:"unknown"}, {state:"pair",extra:true}])
  verify("unavailable","pair",data)
verify("unavailable","pair",pair,200,Error("offline"))
assert.equal(reconcileInventory("pair",{error:Error("timeout"),data:null}),"unavailable")
console.log(checks + 1, "device inventory checks passed")
