import assert from "node:assert/strict"
import {calculator as lab} from "./src/features/calculator.ts"
import {login,registration,assess,loadReports} from "./src/features/labs.ts"
const storage = new Map()
Object.defineProperty(globalThis,"localStorage",{value:{getItem:k=>storage.get(k)},configurable:true})
assert.equal(new Set([lab.storage,login.storage,registration.storage]).size,3)
function run(left,operation,right){
  const data = new FormData()
  for(const [k,v] of Object.entries({left,operation,right})) data.set(k,String(v))
  return lab.simulate(data)
}
const reports=[]
for (const [a,op,b,rule] of [[8,"+",-2,"sum"],[3,"−",5,"difference"],[7,"×",0,"product"],[7,"÷",2,"fraction"],[7,"÷",0,"zero"]]){
  const r=run(a,op,b)
  assert.equal(r.rule,rule)
  assert.ok(assess(lab,r,"correct",reports))
  assert.equal(assess(lab,r,rule,reports),"")
  reports.push({...r,title:"Test",severity:"Medium",priority:"P2",steps:r.actual})
  assert.match(assess(lab,r,rule,reports),/Already/)
}
storage.set(lab.storage,JSON.stringify(reports))
assert.equal(loadReports(lab).length*20,100)
assert.equal(loadReports(login).length+loadReports(registration).length,0)
for(const [a,op,b,n] of [[12,"+",3,15],[-999,"+",999,0],[7,"−",-3,10],[-6,"×",3,-18],[12,"÷",3,4],[0,"×",0,0]]){
  const r=run(a,op,b)
  assert.equal(r.rule,"correct")
  assert.ok(r.actual.endsWith("= "+n))
  assert.ok(assess(lab,r,"sum",[]))
}
for(const v of ["", " ", "2.5","1e2",1000,-1000]){
  assert.equal(run(v,"+",1).rule,"input")
  assert.equal(run(1,"+",v).rule,"input")
}
console.log("Calculator checks passed")
