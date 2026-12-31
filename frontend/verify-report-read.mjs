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

const { readPages, readRange } = await import("./src/features/readPages.ts")
const page = (data,count=null) => ({data,count,error:null})
const collect = (load,controller=new AbortController()) =>
  readPages(controller.signal,load,row=>row)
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

// History should fetch just the current page, even when the API caps each response.
for (const count of [0,1,9,10,11,20,21,23,10001]) {
  for (const cap of [1,4,10,1000]) {
    for (const start of [0,10,20,10000].filter(n=>n===0 || n<count)) {
      const source = ids.slice(0,count)
      const expected = source.slice(start,start+10)
      const calls = []
      const result = await readRange(new AbortController().signal, async (from,to,options)=>{
        assert.equal(to,start+9)
        assert.deepEqual(options,from===start?{count:"exact"}:{})
        calls.push(from)
        return page(source.slice(from,Math.min(from+cap,to+1)),from===start?count:null)
      },row=>row,start,10)
      assert.deepEqual(result,{rows:expected,hasNext:start+10<count})
      assert.deepEqual(calls,Array.from({length:Math.max(1,Math.ceil(expected.length/cap))},(_,i)=>start+i*cap))
    }
  }
}
const range = (load, start=10, limit=10)=>readRange(new AbortController().signal,load,row=>row,start,limit)
await assert.rejects(range(async()=>page(ids.slice(0,11),50)))
await assert.rejects(range(async from=>from===10?page(["a"],30):page([])))
await assert.rejects(range(async from=>from===10?page(["a"],30):page(["a"])))
await assert.rejects(range(async()=>page(["a"])))
for (const [from,size] of [[-1,10],[0,0],[1.5,10],[0,Infinity]]) {
  await assert.rejects(range(async()=>page([],0),from,size),RangeError)
}
console.log("PASS bounded history reads, exact boundaries, capped pages and incomplete results")
