import assert from "node:assert/strict"
import {exam,fresh,step,questions,rewards,seconds} from "./src/features/exam.ts"
import {assess,loadReports,login,registration} from "./src/features/labs.ts"
const begin=()=>step(fresh(),"start",1000)
const play=(...actions)=>actions.reduce((s,a)=>step(s,a,2000),begin())
const correct=questions.flatMap((q,i)=>[{go:i},{choose:q.answer}])
const cases=[
  ["next",play("next","next"),s=>s.index===3],
  ["flag",play({go:2},"flag"),s=>!s.flags[2]],
  ["clear",play({go:3},{choose:0},"clear"),s=>s.answers[3]===0],
  ["save",play({go:4},{choose:0},{choose:1}),s=>s.answers[4]===0],
  ["restore",play({go:1},{choose:1},"network","network"),s=>s.answers[1]===-1],
  ["blank",play("submit"),s=>s.finished],
  ["marks",play(...correct,"submit"),s=>s.score===4],
]
const rows=[]
for(const [rule,s,test] of cases){
  assert.ok(test(s))
  const data=new FormData()
  data.set("eventRule",s.events[0].rule)
  data.set("eventText",s.events[0].actual)
  const run=exam.simulate(data)
  assert.equal(run.rule,rule)
  assert.ok(assess(exam,run,"ok",rows))
  assert.equal(assess(exam,run,rule,rows),"")
  rows.push({...run,title:"Test",steps:"Steps",severity:"High",priority:"P2"})
  assert.match(assess(exam,run,rule,rows),/Already/)
}
Object.defineProperty(globalThis,"localStorage",{value:{getItem:k=>k===exam.storage?JSON.stringify(rows):null},configurable:true})
assert.equal(loadReports(exam).length*rewards.points+rewards.bonus,400)
assert.equal(loadReports(login).length+loadReports(registration).length,0)
assert.equal(seconds(begin()),120)
assert.equal(seconds(step(begin(),"tick",120999)),1)
assert.equal(step(begin(),"tick",121000).finished,true)
const offline=play("network",{choose:0},"submit")
assert.equal(offline.finished,false)
assert.equal(step(offline,"network",3000).answers[0],0)
const ended=step(offline,"tick",121000)
assert.equal(ended.score,1)
assert.equal(ended.finished,true)
assert.equal(step(ended,"start",122000),ended)
assert.equal(step(begin(),{choose:0},121000).score,0)
assert.equal(play("flag","flag").flags[0],false)
assert.equal(play({choose:0},"clear").answers[0],-1)
assert.ok(step(cases[0][1],"tick",121000).events.some(e=>e.rule==="next"))
console.log("Exam checks passed")
