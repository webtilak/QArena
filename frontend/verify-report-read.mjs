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
