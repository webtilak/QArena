import assert from "node:assert/strict"
import {readWithDeadline} from "./src/features/readWithDeadline.ts"

// Exercise timeout and late arrivals without a real 12-second delay.
const timers = new Map()
let sequence = 0
globalThis.window = {
  setTimeout(fn, ms) {
    assert.equal(ms, 12000)
    timers.set(++sequence, fn)
    return sequence
  },
  clearTimeout(id) { timers.delete(id) }
}
const flush = () => new Promise(resolve => setImmediate(resolve))
const events = []
function start() {
  const pending = Promise.withResolvers()
  let signal
  const cancel = readWithDeadline(s => {
    signal = s
    return pending.promise
  }, data => events.push(data), () => events.push("failed"))
  return {...pending, signal, cancel}
}
const slow = start()
timers.get(sequence)()
assert.equal(slow.signal.aborted, true)
assert.deepEqual(events, ["failed"])
const retry = start()
retry.resolve("fresh")
await flush()
slow.resolve("stale")
await flush()
assert.deepEqual(events, ["failed", "fresh"])
assert.equal(timers.size, 0)

const closed = start()
closed.cancel()
assert.equal(closed.signal.aborted, true)
assert.equal(timers.size, 0)
closed.reject(new Error("aborted"))
await flush()
assert.deepEqual(events, ["failed", "fresh"])

const broken = start()
broken.reject(new Error("network"))
await flush()
assert.equal(broken.signal.aborted, true)
assert.equal(timers.size, 0)
assert.deepEqual(events, ["failed", "fresh", "failed"])
console.log("PASS report timeout, retry, late response, cancellation and failure cleanup")

const { reportPages } = await import("./src/features/reportPages.ts")
const page = (data,count=null) => ({data,count,error:null})
const collect = (load,controller=new AbortController()) =>
  reportPages(controller.signal,load,row=>row)
assert.deepEqual(await collect(async()=>page([],0)),[])
const ids = Array.from({length:10001},(_,i)=>String(i))
for (const cap of [1, 400, 1000]) {
  let calls=0
  const result=await collect(async (from,to,options)=>{
    assert.equal(to,from+999)
    assert.deepEqual(options,calls++===0?{count:"exact"}:{})
    return page(ids.slice(from,from+cap), from===0?ids.length:null)
  })
  assert.deepEqual(result,ids)
  assert.equal(calls,Math.ceil(ids.length/cap))
}
for (const bad of [page([],2),page(["a"],2),page(["b","c"],2),{error:true,data:null}]) {
  await assert.rejects(collect(async from=>from?bad:page(["a"],2)))
}
await assert.rejects(collect(async()=>page(["a"])))
const stopped = new AbortController()
let reads=0
await assert.rejects(collect(async()=>{
  reads++
  stopped.abort()
  return page(["a"],2)
},stopped),{name:"AbortError"})
assert.equal(reads,1)
console.log("PASS report paging, 10001 rows, capped responses, partial failures and abort")
