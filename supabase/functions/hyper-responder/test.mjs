import assert from "node:assert/strict"
import { registerHooks } from "node:module"
let serve, keys, selected
globalThis.Deno = {
  serve: fn => { serve = fn },
  env: { get: name => ({SUPABASE_URL:project, SUPABASE_PUBLISHABLE_KEYS:keys})[name] }
}
globalThis.mockClient = (url,key) => {
  selected = [url,key]
  return {auth:{
    getClaims:async()=>({data:{claims:base}}),
    getUser:async()=>({data:{user:{id:id(3),is_anonymous:false,factors:[p,b]}}})
  }}
}
registerHooks({resolve(name,ctx,next){
  if(name === "npm:@supabase/supabase-js@2.121.0")
    return {shortCircuit:true,url:"data:text/javascript,export const createClient=globalThis.mockClient"}
  return next(name,ctx)
}})
globalThis.fetch = () => { throw Error("Network disabled") }
const {check,project} = await import("./index.ts")
const id = n => "00000000-0000-4000-8000-" + String(n).padStart(12, "0")
const p = {id:id(1),factor_type:"totp",status:"verified",friendly_name:"Primary device"}
const b = {...p,id:id(2),friendly_name:"Backup device"}
const base = {iss:project+"/auth/v1",role:"authenticated",aud:"authenticated",sub:id(3),
  session_id:id(4),exp:Math.floor(Date.now()/1000)+300,aal:"aal2",is_anonymous:false}
const origin = "http://localhost:5173"
let count = 0
async function run(name, status, state, opts={}, calls="CU") {
  let seen = ""
  const request = new Request("https://example.invalid/device-check"+(opts.query??""),{
    method:opts.method??"GET",headers:{origin:opts.origin??origin,authorization:opts.auth??"Bearer fixture"}})
  const response = await check(request,opts.project??project,()=>({
    async getClaims(token) {
      seen += token==="fixture"?"C":"!"
      return {data:{claims:{...base,...opts.claims}},error:opts.claimError}
    },
    async getUser(token) {
      seen += token==="fixture"?"U":"!"
      if (opts.fail) throw Error("private details")
      return {data:{user:{id:id(3),is_anonymous:false,factors:[p,b],...opts.user}},error:opts.userError}
    }
  }))
  assert.equal(response.status,status,name)
  assert.equal(seen,calls,name)
  assert.equal(response.headers.get("cache-control"),"no-store")
  assert.equal(response.headers.get("access-control-allow-origin"),opts.origin?null:origin)
  if(status===204) assert.equal(await response.text(),"")
  else assert.deepEqual(await response.json(),{state},name)
  console.log("PASS",name)
  count++
}
await run("preflight",204,null,{method:"OPTIONS"},"")
await run("wrong origin",403,"denied",{origin:"https://example.invalid"},"")
await run("write method",405,"denied",{method:"POST"},"")
await run("caller-supplied account",400,"denied",{query:"?user=other"},"")
await run("wrong project",503,"unavailable",{project:"https://other.invalid"},"")
await run("no bearer",401,"session",{auth:""},"")
await run("claims rejected",401,"session",{claimError:true},"C")
for(const [field,value] of Object.entries({sub:"",session_id:null,iss:"other",exp:1,role:"anon",aud:"other",aal:"aal1",is_anonymous:true}))
  await run("reject "+field,["aal","is_anonymous"].includes(field)?403:401,"session",{claims:{[field]:value}},"C")
await run("different user",401,"session",{user:{id:id(5)}})
await run("anonymous user",401,"session",{user:{is_anonymous:true}})
await run("user rejected",401,"session",{userError:true})
await run("connection error",503,"unavailable",{fail:true})
for(const [name,factors,state] of [
  ["primary first",[p,b],"pair"],["backup first",[b,p],"pair"],
  ["single",[p],"single"],["empty",[],"review"],["missing",undefined,"review"],
  ["duplicate IDs",[p,{...b,id:p.id}],"review"],["ambiguous labels",[p,{...p,id:b.id}],"review"],
  ["third factor",[p,b,{...p,id:id(6)}],"review"],["invalid entry",[p,null],"review"],
  ["other type",[p,{...b,factor_type:"phone"}],"review"],
  ["unknown status",[p,{...b,status:"unknown"}],"review"],
  ["pending",[p,{...b,status:"unverified"}],"pending"]
]) await run(name,200,state,{user:{factors}})
console.log(count+" offline handler checks passed. Mock Auth only.")
const a="sb_publishable_fixtureA", z="sb_publishable_fixtureZ"
for(const [title,config,expected] of [
  ["reported name",{sb_publishable:a},a],
  ["default name",{default:z},z],
  ["reported name preferred",{sb_publishable:a,default:z},a],
  ["invalid named value",{sb_publishable:"",default:z}],
  ["unrecognized name",{unknown:a}],
  ["missing setting",undefined],
  ["invalid JSON","{"],
  ["wrong key type",{default:"sb_secret_fixture"}],
  ["prefix only",{default:"sb_publishable_"}]
]){
  keys=typeof config==="string"?config:JSON.stringify(config)
  selected=undefined
  const res=await serve(new Request("https://example.invalid/device-check",
    {headers:{origin,authorization:"Bearer fixture"}}))
  assert.equal(res.status,expected?200:503,title)
  assert.deepEqual(await res.json(),{state:expected?"pair":"unavailable"})
  assert.deepEqual(selected,expected?[project,expected]:undefined)
  count++
  console.log("PASS",title)
}
console.log(count+" offline checks passed. Mock Auth and runtime only.")
