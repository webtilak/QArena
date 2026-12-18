const fs=require('node:fs')
const dir='frontend/src/components/common/'
const files=['frontend/src/pages/Profile.tsx',dir+'Loading.tsx',dir+'screen.ts']
const old=files.map(f=>fs.readFileSync(f,'utf8'))
let [p,l,s]=old.map(t=>t.replaceAll('\r\n','\n'))
if(!fs.readFileSync('frontend/index.html','utf8').includes('id="qa-screen"')) throw Error('Install the full-screen loader from Step 31 first.')
if(!p.includes('import Loading from')) p='import Loading from "@/components/common/Loading"\n'+p
if(!p.includes('Saving profile…')) {
 p=p.replace(/>(?:<Loading label="Restoring account…" block \/>|Restoring account…)<\/p>/,'><Loading label="Loading your profile…" block foreground /></p>')
 .replace(/>(?:<Loading label="Loading your profile and badges…" block \/>|Loading your profile and badges…)<\/p>/,'><Loading label="Loading your profile…" block foreground /></p>')
 .replace('const [busy,setBusy] = useState(false)','const [activity,setActivity] = useState<"photo" | "save" | null>(null)\n  const busy = activity !== null')
 .replace('if (!file) return\n    setBusy(true)','if (!file || busy) return\n    setActivity("photo")')
 .replace('    setBusy(true)\n    notify("")','    notify("")')
 .replace('      const result = await supabase.from("profiles")','      setActivity("save")\n      const result = await supabase.from("profiles")')
 .replaceAll('setBusy(false)','setActivity(null)')
 .replace(/\{busy\?(?:<Loading label="Working…" \/>|"Working…"):"Save changes"\}/,'{activity === "save" ? "Saving…" : "Save changes"}')
 .replace('        <fieldset disabled={busy}', '        {activity && <div role="status"><Loading block foreground label={activity === "save" ? "Saving profile…" : "Preparing photo…"} /></div>}\n        <fieldset disabled={busy}')
}
if(!l.includes('foreground?: boolean')) {
 l=l.replace(/export default function Loading\([^\n]+/, 'export default function Loading({ label, block = false, leaderboard = false, foreground = false }: { label: string; block?: boolean; leaderboard?: boolean; foreground?: boolean }) {')
 .replace(/beginRead\(fallback.current(?:, leaderboard)?\)/,'beginRead(fallback.current, foreground || leaderboard ? label : undefined)')
 .replace(/\}, \[block(?:, leaderboard)?\]\)/,'}, [block, foreground, leaderboard, label])')
}
if(!s.includes('caption?: string')) {
 s=s.replace(/beginRead\(node: HTMLElement(?:, leaderboard = false)?\)/,'beginRead(node: HTMLElement, caption?: string)')
 .replace(/  pending.add\(node\)\n  sync\(\)\n(?:  if \(overlay && !overlay.hidden\) \{[^]*?\n  \}\n)?  return \(\) => \{/, `  const opening = overlay?.hidden
  pending.add(node)
  sync()
  if (overlay && !overlay.hidden) {
    const message = document.getElementById("qa-screen-message")
    if (message) message.textContent = caption ?? "Loading QArena…"
    if (caption && opening && !reduce.matches) {
      earliestHide = Math.max(earliestHide, performance.now() + 850)
    }
  }
  return () => {`)
}
if(p.split('block foreground').length!==4 || p.includes('setBusy(') || !p.includes('setActivity("photo")') || !p.includes('setActivity("save")') || p.includes('Working…') || !l.includes('foreground || leaderboard ? label') || !l.includes('foreground?: boolean') || !s.includes('caption ??') || !s.includes('caption?: string') || s.includes('leaderboard = false')) throw Error('Unexpected file version. No changes made. Check Steps 31 or 34.')
;[p,l,s].forEach((src,i)=>{
 const result=old[i].includes('\r\n')?src.replaceAll('\n','\r\n'):src
 if(result!==old[i])fs.writeFileSync(files[i],result)
})
console.log('Step 35 ready. Profile loading, photo preparation and saving use the shared screen.')
