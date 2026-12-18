const fs=require('node:fs')
const board='frontend/src/pages/Leaderboard.tsx',common='frontend/src/components/common/', screen=common+'screen.ts', loading=common+'Loading.tsx'
const read=p=>fs.readFileSync(p,'utf8')
let b=read(board),s=read(screen),l=read(loading)
if(!b.includes('import Loading from')) b='import Loading from "@/components/common/Loading"\n'+b
b=b.replace('>Checking session…</p>', '><Loading label="Checking session…" block /></p>')
 .replace('error || "Loading standings…"','error || <Loading label="Loading standings…" block />')
 .replace(/<Loading label="(?:Checking session|Loading standings)…" block \/>/g,'<Loading label="Loading leaderboard…" block leaderboard />')
l=l.replace('{ label, block = false }: { label: string; block?: boolean }','{ label, block = false, leaderboard = false }: { label: string; block?: boolean; leaderboard?: boolean }')
 .replace('beginRead(fallback.current)','beginRead(fallback.current, leaderboard)').replace('}, [block])','}, [block, leaderboard])')
if(!s.includes('performance.now() + 850')) s=s.replace('beginRead(node: HTMLElement)', 'beginRead(node: HTMLElement, leaderboard = false)')
 .replace('  pending.add(node)\n  sync()'.replaceAll('\n',s.includes('\r\n')?'\r\n':'\n'),`  pending.add(node)
  sync()
  if (overlay && !overlay.hidden) {
    const message = document.getElementById("qa-screen-message")
    if (message) message.textContent = leaderboard ? "Loading leaderboard…" : "Loading QArena…"
    if (leaderboard && !reduce.matches) {
      earliestHide = Math.max(earliestHide, performance.now() + 850)
    }
  }`)
if(b.split('block leaderboard />').length!==3 || !l.includes('beginRead(fallback.current, leaderboard)') || !l.includes('leaderboard?: boolean') || !s.includes('performance.now() + 850') || !s.includes('node: HTMLElement, leaderboard = false')) throw Error("Unrecognized loader version. No edits made. Check Step 31.")
require('./repair.cjs')
for(const [file,src] of [[board,b],[screen,s],[loading,l]]) {
 const orig=read(file)
 const out=src.replace(/\r?\n/g,orig.includes('\r\n')?'\r\n':'\n')
 if(out!==orig)fs.writeFileSync(file,out)
}
console.log('Step 34 ready. Leaderboard session and standings use one branded loader.')
