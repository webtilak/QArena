import assert from "node:assert/strict"
import {cleanLink,levelFor,validateFile} from "./src/features/profileTools.ts"
for (const [xp,n] of [[0,1],[20,1],[99,1],[100,2],[249,2],[250,3],[499,3],[500,4],[949,4],[950,5]]) assert.equal(levelFor(xp).number,n)
assert.equal(levelFor(20).progress,20)
assert.equal(levelFor(950).progress,100)
assert.equal(cleanLink("https://github.com/test-user/","github"),"https://github.com/test-user")
assert.equal(cleanLink("https://linkedin.com/in/qa-user","linkedin"),"https://www.linkedin.com/in/qa-user")
assert.equal(cleanLink("","github"),"")
assert.throws(()=>cleanLink("https://example.com/a","github"))
assert.throws(()=>cleanLink("http://linkedin.com/in/b","linkedin"))
assert.throws(()=>validateFile("image/png",5242881))
assert.throws(()=>validateFile("image/svg+xml",100))
assert.doesNotThrow(()=>validateFile("image/jpeg",5242880))
console.log("20 profile checks passed")
import { thumbnail } from "./src/features/profileTools.ts"
let closed = 0
let crop
globalThis.createImageBitmap = async ()=>({width:600,height:400,close(){closed++}})
globalThis.document = {createElement:()=>({
  getContext:()=>({fillRect(){},drawImage(_img,...args){crop=args}}),
  toDataURL:()=> "data:image/jpeg;base64,AAAA"
})}
for (const type of ["image/png","image/webp","image/jpeg"]) {
  await thumbnail({type,size:1024})
  assert.deepEqual(crop,[100,0,400,400,0,0,192,192])
}
assert.equal(closed,3)
console.log("Simulated canvas crop and cleanup checks passed")
