import assert from "node:assert/strict"
import {replacementCheck} from "./src/features/authenticatorDevices.ts"

const p = Object.freeze({id:"p", friendly_name:"Primary device", status:"verified", factor_type:"totp"})
const b = {...p, id:"b", friendly_name:"Backup device"}
const pending = {...p, id:"pending", status:"unverified"}
const phone = {...p, id:"sms", factor_type:"phone"}
const member = (...factors) => ({id:"owner", factors:Object.freeze(factors)})
const shown = member(b,p)
let count = 0
function test(status, current, target="p", before=shown, level="aal2", otherId) {
  assert.deepEqual(replacementCheck(before,current,level,target),otherId ? {status,otherId} : {status})
  count++
}
test("pair",member(p,b),"p",shown,"aal2","b")
test("pair",shown,"b",shown,"aal2","p")
test("pair",member(b,phone,p),"p",shown,"aal2","b")
test("session",{...shown,id:"different"})
test("session",{...shown,is_anonymous:true})
test("session",shown,"p",shown,"aal1")
test("session",shown,"p",shown,null)
test("pending",member(b,p,pending))
test("changed",member(p))
test("changed",member(b,{...p,id:"new"}))
test("changed",member(b,{...p,friendly_name:"Renamed"}))
test("changed",shown,"unknown")
test("changed",member())
test("single",member(p),"p",member(p))
test("single",member(b),"b",member(b))
for (const invalid of [member(p,p),member(p,{...b,id:"p"}),member(p,b,{...b,id:"third"}),
  member(p,{...b,friendly_name:"Other"}),member(p,{...b,id:""})]) test("review",invalid,"p",invalid)
console.log(count,"read-only replacement checks passed")
