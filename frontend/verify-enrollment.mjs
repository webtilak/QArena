import assert from "node:assert/strict"
import { enrollmentState } from "./src/features/enrollment.ts"

const verified = { id:"primary", friendly_name:"Primary device", factor_type:"totp", status:"verified" }
const pending = { ...verified, id:"setup", status:"unverified" }
const member = (...factors) => ({id:"fixture", factors})
const first = member()
const second = member(verified)
let checks = 0
function test(expected, shown, current, backup=false) {
  const before = structuredClone({shown,current})
  assert.equal(enrollmentState(shown,current,backup), expected)
  assert.deepEqual({shown,current},before)
  checks++
}
test("ready",first,first)
test("ready",first,{id:first.id})
test("ready",second,second,true)
test("pending",first,member(pending))
test("pending",second,member(verified,pending),true)
test("pending",second,member(pending,verified),true)
test("pending",first,member(pending,{...pending,id:"other"}))
test("changed",first,{...first,id:"switched"})
test("changed",first,{...first,is_anonymous:true})
test("changed",{...first,is_anonymous:true},first)
test("changed",first,second)
test("changed",second,first,true)
test("changed",first,first,true)
test("changed",second,second)
test("changed",second,member(verified,verified),true)
test("changed",second,member({...verified,id:"another"}),true)
test("changed",second,member({...verified,friendly_name:"renamed"}),true)
test("changed",first,member({...pending,status:"unknown"}))
test("changed",first,member({...verified,factor_type:"phone"}))
test("changed",second,member({...verified,id:""}),true)
test("ready",member(pending),first)
console.log(checks, "enrollment checks passed")
