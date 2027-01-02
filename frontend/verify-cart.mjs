import assert from "node:assert/strict"
import {cart,checkout,rewards} from "./src/features/cart.ts"
import { assess } from "./src/features/labs.ts"
import { checkChallengeProgress } from "./tests/challenge-progress.mjs"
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
checkChallengeProgress(cart, reports, "cart", rewards, 250)
assert.equal(checkout([1,0,0],"").total,155)
assert.equal(checkout([0,0,2],"").total,1680)
assert.equal(checkout([1,0,0],"xyz").status,"Coupon rejected")
console.log("Cart checks passed")
