// Run from the QArena repository root with Node.js.
const fs = require('node:fs')
const file = 'automation-testing/src/test/java/qarena/LabPage.java'
const old = fs.readFileSync(file, 'utf8')
const wait = 'page.locator("#qa-screen[hidden] ~ #root:not([inert]) main form").first().waitFor();'
if (old.includes(wait)) {
  console.log('Step 32 already applied.')
  process.exit(0)
}
const navigate = /\bpage\.navigate\(\s*"\/challenges\/"\s*\+\s*\w+\s*\);/g
if ((old.match(navigate) || []).length !== 1) {
  console.error('Unexpected LabPage.open method. No changes made. Share LabPage.java for review.')
  process.exit(1)
}
const nl = old.includes('\r\n') ? '\r\n' : '\n'
const result = old.replace(/([ \t]*)\bpage\.navigate\(\s*"\/challenges\/"\s*\+\s*\w+\s*\);([ \t]*\})?/, (match, ws, end) => {
  const call = match.slice(ws.length).split(';')[0] + ';'
  return (end ? nl + '        ' : ws) + call + nl +
    '        // Wait for the practice form to become interactive before filling fields.' + nl +
    '        ' + wait + (end ? nl + '    }' : '')
})
if (!result.includes(wait)) throw Error('No changes made')
fs.writeFileSync(file, result)
console.log('Step 32 applied to ' + file)
