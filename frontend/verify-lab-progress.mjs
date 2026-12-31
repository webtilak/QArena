import assert from "node:assert/strict"
import {summarize} from "./src/features/analyticsData.ts"
import {labProgress, recommendedLab} from "./src/features/labProgress.ts"
import {challenges} from "./src/data/challenges.ts"

const labs = challenges.filter(c=>c.available).map(c=>({
  id:c.path.split("/").at(-1),bug_count:c.bugs,max_xp:c.xp
}))
let seed = 63
function random(n) {
  seed = (Math.imul(1664525,seed)+1013904223)>>>0
  return seed % n
}
for(let i=0;i<256;i++){
  const entries = labs.flatMap(({id,bug_count}) =>
    Array.from({length:i===0?0:i===1?bug_count:random(bug_count+1)},()=>({
      challenge_id:id, xp:random(60)+1,
      verified_at:new Date(Date.UTC(2026,0,1+random(5))).toISOString()
    })))
  if(i%7===0) entries.push({challenge_id:"retired",xp:10,verified_at:"2025-01-01T00:00:00Z"})
  const copy = structuredClone(entries)
  const expected = summarize({labs,entries,details:[]})
  const result = labProgress(labs,entries)
  assert.deepEqual(result.labs,expected.labs)
  assert.equal(result.completed,expected.completed)
  assert.equal(result.xp,expected.xp)
  assert.equal(recommendedLab(result.labs,entries),expected.next?.id)
  assert.deepEqual(entries,copy)
}
console.log("PASS 256 progress comparisons including ties, completion and retired challenges")
