const fs = require('node:fs')
const path = require('node:path')
const read = name => fs.readFileSync(path.join(__dirname,'icons',name))
const file = 'frontend/index.html'
const original = fs.readFileSync(file,'utf8')
const marker = '<!-- QArena icons v33 -->'
const svg = read('qarena.svg').toString().trim().replace('<svg ', '<svg width="72" height="72" aria-hidden="true" ')
const png = read('qarena-32.png').toString('base64')
const links = marker + '\n    <link rel="icon" type="image/x-icon" href="/favicon.ico?v=33" />\n    <link rel="icon" type="image/png" sizes="32x32" href="data:image/png;base64,' + png + '" />\n    <link rel="apple-touch-icon" href="/qarena-touch.png?v=33" />'
let html = original
if (!original.includes(marker)) {
  html = original.replace(/^[ \t]*<link\b[^>]*rel=["'](?:icon|shortcut icon|apple-touch-icon)["'][^>]*>\s*$/gmi,'')
    .replace('<title>',links+'\n    <title>')
    .replace(/<img\s+src="\/qarena\.svg"[^>]*>/,()=>svg)
    .replace('#qa-screen img {','#qa-screen .qa-orb > svg {')
  if (original.includes('\r\n')) html = html.replace(/\r?\n/g,'\r\n')
}
if (![marker,'id="qa-screen"', 'class="qa-orb"', '#qa-screen .qa-orb > svg', 'data:image/png;base64,' + png, 'viewBox="0 0 64 64"', 'qa-revolve'].every(x=>html.includes(x))) {
  throw Error('Expected the Step 31 loader in frontend/index.html. No files changed.')
}
fs.mkdirSync('frontend/public',{recursive:true})
for (const name of ['favicon.ico','qarena-32.png','qarena-touch.png','qarena.svg']) {
  const target = 'frontend/public/'+name
  if (!fs.existsSync(target)) fs.writeFileSync(target,read(name))
  else if (!fs.readFileSync(target).equals(read(name))) console.warn('Kept existing '+target)
}
if (html!==original) fs.writeFileSync(file,html)
console.log('Step 33 ready. Embedded the tab icon and startup logo. Check the build before pushing.')
