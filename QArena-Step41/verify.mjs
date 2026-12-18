import { readFileSync } from "node:fs"
import { stripTypeScriptTypes } from "node:module"
import assert from "node:assert/strict"

const source=name=>readFileSync("frontend/src/features/"+name+".ts","utf8")
const url=js=>"data:text/javascript;base64,"+Buffer.from(js).toString("base64")
const js=stripTypeScriptTypes(source("reportData")).replace(/from "\.\/(labs|calculator|exam|cart)"/g,(_,name)=>
  'from "'+url(stripTypeScriptTypes(source(name)))+'"')
const {blank,filterRows,formatReport,paginate,csv}=await import(url(js))
const row={id:"abcdef12-1234-4567-8123-456789123456",challenge_id:"calculator",title:"Divide by zero",
  severity:"High",priority:"P2",actual:"Infinity",steps:'  =1+2, "quoted"\nnext line',rule:"zero",
  created_at:"2026-12-18T18:30:00.000Z",verified_at:"2026-12-18T18:32:00.000Z"}
const first=formatReport(row,"Calculator",20)
const second=formatReport({...row,challenge_id:"login",title:"Missing email",rule:"email",priority:"P1",verified_at:null,created_at:"2026-12-18T18:29:59Z"},"Login")
assert.equal(first.expected,"Show an error for division by zero")
assert.equal(first.day,"2026-12-19")
assert.equal(second.day,"2026-12-18")
assert.equal(second.status,"Unverified")
assert.equal(second.xp,0)
assert.equal(formatReport({...row,rule:"unknown"},"Calculator").expected,"Unavailable")
const match=f=>filterRows([first,second],{...blank,...f})
assert.deepEqual(match({search:"  bUg-abcdef12 ",challenge:"calculator",severity:"High",priority:"P2",from:first.day,to:first.day}),[first])
assert.deepEqual(match({search:"EMAIL"}),[second])
assert.deepEqual(match({from:first.day,to:second.day}),[])
assert.deepEqual(match({priority:"P3"}),[])
assert.equal(paginate(Array(12).fill(first),1).length,10)
assert.equal(paginate(Array(12).fill(first),2).length,2)
const data=csv(match({challenge:"calculator"}))
assert.ok(data.includes("\"'  =1+2, \"\"quoted\"\"\nnext line\""))
assert.ok(!data.includes("Missing email"))
assert.equal(csv(Array(12).fill(first)).split("\r\n").length,13)
console.log("Report checks passed: rule mapping, dates, filters, pagination and CSV.")
