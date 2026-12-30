import {visible,validAlias} from "./src/features/rankings.ts"
import assert from "node:assert/strict"
const rows=Array.from({length:12},(_,i)=>({handle:"Tester_"+(i+1),points:i<2?100:100-i,place:i<2?1:i+1,bugs:1}))
const b={alias:"Tester_12",rows}
assert.equal(visible(b,"",1).mine.place,12)
assert.equal(visible(b,"",1).rows.length,10)
assert.equal(visible(b,"",2).rows.length,2)
assert.equal(visible(b," TESTER_12 ",1).rows[0].place,12)
assert.equal(visible(b,"none",1).rows.length,0)
assert.deepEqual(visible(b,"",1).top.map(r=>r.place),[1,1,3])
assert.equal(visible({rows:[],alias:null},"",1).mine,undefined)
assert.equal(visible(b,"",99).current,2)
assert.ok(validAlias("BugScout_17"))
assert.ok(!validAlias("ab"))
assert.ok(!validAlias("a@b.in"))
assert.ok(!validAlias("a".repeat(21)))
console.log("12 leaderboard helper checks passed")

import { isBoardPage } from "./src/features/rankings.ts"
const response = { ...visible(b,"",1), total:12, topCount:3, alias:b.alias }
assert.ok(isBoardPage(response))
assert.ok(isBoardPage({...response,...visible(b,"",2)}))
assert.ok(isBoardPage({...response,...visible(b,"none",1)}))
for (const bad of [null,{}, {...response,current:0}, {...response,rows}, {...response,top:[{}]},
  {...response,topCount:30}, {...response,mine:rows[0]}, {...response,alias:{}},
  {...response,rows:[null,...response.rows.slice(1)]}]) assert.equal(isBoardPage(bad),false)
console.log("12 paged response checks passed")
