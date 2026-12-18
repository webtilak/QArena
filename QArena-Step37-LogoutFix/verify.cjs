// Run in the project root with Node 24. No network or database writes.
const fs=require('node:fs'),assert=require('node:assert/strict')
const read=file=>fs.readFileSync('frontend/src/'+file,'utf8')
const js=file=>require('node:module').stripTypeScriptTypes(read(file)).replace(/^import .*$/gm,'').replaceAll('export ','')
const destination=Function(js('features/access.ts')+';return destination')()
for(const path of ['/dashboard','/challenges','/challenges/login','/challenges/registration','/challenges/calculator','/challenges/cart','/challenges/exam','/profile','/leaderboard','/unknown'])assert.equal(destination(path,false),'/login')
for(const path of ['/','/login','/register','/LOGIN/'])assert.equal(destination(path,true),'/dashboard')
for(const path of ['/','/login','/register'])assert.equal(destination(path,false),null)
for(const path of ['/dashboard','/profile','/leaderboard','/challenges/calculator'])assert.equal(destination(path,true),null)
assert(!read('features/ChallengeLab.tsx').includes('localStorage'))
assert(read('App.tsx').includes('pages/PublicHome'))
assert(!read('pages/AccountPages.tsx').includes('window.location.replace("/")'))
const expression=read('App.tsx').split('const redirect = ')[1].split('const authError')[0]
const route=Function('user','pathname','loggingOut','destination','return '+expression)
assert.equal(route(null,'/dashboard',true,destination),'/')
assert.equal(route(null,'/dashboard',false,destination),'/login')
assert.equal(route(null,'/',true,destination),null)
assert.equal(route(null,'/challenges/cart',false,destination),'/login')
assert.equal(route({id:'qa'},'/dashboard',true,destination),null)
assert(read('pages/Home.tsx').includes('<WebsiteSupport'))
assert(!read('Members.tsx').includes('PublicHome'))
assert.equal(destination('/challenges/unknown',false),'/login')
let authEvent,cleanup,ready,closed=false
const client={auth:{onAuthStateChange(cb){authEvent=cb;return {data:{subscription:{unsubscribe(){closed=true}}}}},getUser(){return new Promise(resolve=>{ready=resolve})}}}
const state=[]
const useState=initial=>{const k=state.length;state.push(initial);return [initial,v=>state[k]=v]}
const hook=Function('supabase','useState','useEffect','createContext','window',js('features/useAccount.ts')+';return useVerifiedAccount')(client,useState,fn=>{cleanup=fn()},()=>null,globalThis)
hook()
const wait=()=>new Promise(r=>setTimeout(r,5))
async function verify(){
 const user={id:'tester'}
 authEvent('INITIAL_SESSION',null);assert.equal(state[0],null)
 authEvent('SIGNED_IN',{user});assert.equal(state[0],undefined);await wait()
 authEvent('SIGNED_OUT',null);ready({data:{user}});await wait();assert.equal(state[0],null)
 authEvent('SIGNED_IN',{user});await wait();ready({data:{user}});await wait();assert.equal(state[0],user)
 authEvent('SIGNED_OUT',null);assert.equal(state[0],null)
 authEvent('SIGNED_IN',{user:{id:'anon',is_anonymous:true}});assert.equal(state[0],null)
 authEvent('SIGNED_IN',{user});await wait();ready({data:{user:null},error:{status:503}});await wait();assert.deepEqual(state,[undefined,true])
 cleanup();assert(closed)
 console.log('PASS routes, verification, logout during verification, guest rejection and network failure')
}
verify().catch(e=>{console.error(e);process.exit(1)})
