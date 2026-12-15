import assert from "node:assert/strict"
import {cart,checkout,rewards} from "./src/features/cart.ts"
import {assess,loadReports,login,registration} from "./src/features/labs.ts"
const storage=new Map()
Object.defineProperty(globalThis,"localStorage",{value:{getItem:k=>storage.get(k)},configurable:true})
const reports=[]
for(const [qty,code,rule] of [
  [[0,0,0],"","empty"], [[6,0,0],"","limit"], [[1,0,0],"OLD20","expired"],
  [[0,0,2],"SAVE10","discount"], [[1,0,0],"save10","tax"], [[2,0,1],"","threshold"],
  [[1,1,0],"","delivery"], [[0,3,0],"","subtotal"]
]){
  const data=new FormData()
  qty.forEach((q,i)=>data.set("qty"+i,String(q)))
  data.set("coupon",code)
  const r=cart.simulate(data)
  assert.equal(r.rule,rule)
  assert.ok(assess(cart,r,"ok",reports))
  assert.equal(assess(cart,r,rule,reports),"")
  reports.push({...r,title:"Example",steps:"Check",severity:"Medium",priority:"P2"})
  assert.match(assess(cart,r,rule,reports),/Already/)
}
storage.set(cart.storage,JSON.stringify(reports))
assert.equal(loadReports(cart).length*rewards.points+rewards.bonus,250)
assert.equal(loadReports(login).length+loadReports(registration).length,0)
assert.equal(checkout([1,0,0],"").total,155)
assert.equal(checkout([0,0,2],"").total,1680)
assert.equal(checkout([1,0,0],"xyz").status,"Coupon rejected")
console.log("Cart checks passed")
