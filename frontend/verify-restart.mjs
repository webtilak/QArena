import assert from "node:assert/strict"
import { pendingPrimary, eligibleClaims, unchanged } from "./src/features/restart.ts"

const row = {id:"a", factor_type:"totp", status:"unverified", friendly_name:"Primary device"}
const user = {id:"u", is_anonymous:false, factors:[row]}
const claims = {sub:"u", session_id:"s", aal:"aal1", exp:500, is_anonymous:false, role:"authenticated", aud:"authenticated"}
const review = {user:"u", session:"s", factor:"a", at:1000}
let count = 0
function check(actual, expected) {
  assert.equal(actual, expected)
  count++
}
check(pendingPrimary(user),"a")
for (const change of [{id:""}, {is_anonymous:true}, {is_anonymous:undefined}, {factors:undefined},
  {factors:[]}, {factors:[row,row]}, {factors:[row,{...row,status:"verified"}]}])
  check(pendingPrimary({...user,...change}),undefined)
for (const change of [{id:" "},{id:null},{factor_type:"phone"},{status:"verified"},{status:"unknown"},
  {friendly_name:"Backup device"},{friendly_name:"Primary device "}])
  check(pendingPrimary({...user,factors:[{...row,...change}]}),undefined)
check(eligibleClaims(claims,"u",1000),true)
for (const change of [{sub:"other"},{session_id:" "},{aal:"aal2"},{exp:1},{role:"anon"},{aud:"other"},{is_anonymous:true}])
  check(eligibleClaims({...claims,...change},"u",1000),false)
check(unchanged(review,{...review,at:120999}),true)
for (const change of [{user:"v"},{session:"t"},{factor:"b"},{at:999},{at:121000}])
  check(unchanged(review,{...review,...change}),false)
console.log(count,"restart checks passed")
