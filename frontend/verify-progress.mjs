import {evidence} from "./src/features/evidence.ts"
import assert from "node:assert/strict"
function collect(id,obj){
  const data=new FormData()
  for(const [k,v] of Object.entries(obj))data.set(k,v)
  return evidence(id,data)
}
const fields={email:"person@example.com",password:"Demo1234",name:"Sample",phone:"0123456789",dob:"2000-01-01",gender:"Sample",confirm:"Demo1234"}
for(const id of ["login","registration"]) {
  const facts = collect(id,fields)
  assert.ok(Object.values(facts).every(v=>typeof v==="boolean"))
}
assert.equal(collect("registration",fields).terms,false)
assert.equal(collect("registration",fields).ready,true)
assert.deepEqual(collect("calculator",{left:"5",right:"10",operation:"−"}),{a:5,b:10,op:"−"})
assert.equal(collect("cart",{coupon:" save10 "}).coupon,"SAVE10")
assert.deepEqual(collect("exam",fields),{})
console.log("7 evidence checks passed")
