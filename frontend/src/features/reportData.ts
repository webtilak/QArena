import { login, registration, type Lab } from "./labs"
import { calculator } from "./calculator"
import { cart } from "./cart"
import { exam } from "./exam"

const labs = new Map<string,Lab>([login,registration,calculator,cart,exam].map(lab=>[lab.storage.split(".")[1]!,lab]))
export function expectedLabel(lab:string,key:string){
  const rules=labs.get(lab)?.rules
  return rules&&Object.prototype.hasOwnProperty.call(rules,key)?rules[key]:key
}
export type SavedReport = {
  id:string; title:string; severity:string; priority:string; steps:string; actual:string
  rule:string; challenge_id:string; created_at:string; verified_at:string|null
}
export function formatReport(row:SavedReport, challenge:string, xp:number | undefined) {
  const rules = labs.get(row.challenge_id)?.rules
  const expected = rules && Object.prototype.hasOwnProperty.call(rules,row.rule) ? rules[row.rule] : undefined
  const day = new Date(Date.parse(row.created_at)+19800000).toISOString().slice(0,10)
  return {...row,day,challenge,expected:expected || "Unavailable",xp:xp ?? (row.verified_at ? null : 0),
    code:"BUG-"+row.id.slice(0,8).toUpperCase(),status:row.verified_at?"Verified":"Unverified"}
}
export type Row=ReturnType<typeof formatReport>
export const blank={search:"",severity:"",priority:"",challenge:"",from:"",to:""}
export function filterRows(rows:Row[],f:typeof blank) {
  const term=f.search.trim().toLowerCase()
  return rows.filter(r=>(!f.severity||f.severity===r.severity)&&(!f.priority||f.priority===r.priority)
    &&(!f.challenge||f.challenge===r.challenge_id)&&(!f.from||r.day>=f.from)&&(!f.to||r.day<=f.to)
    &&[r.title,r.id,r.code,r.challenge,r.steps,r.actual,r.expected].some(v=>v.toLowerCase().includes(term)))
}
export const pageSize=10
export function paginate(rows:Row[],page:number){
  return rows.slice((page-1)*pageSize,page*pageSize)
}
function cell(value:string|number|null){
  const s=String(value??"")
  const safe=/^\s*[=+@-]|^[\t\r\n]/.test(s)?"'"+s:s
  return '"'+safe.replaceAll('"','""')+'"'
}
export function csv(rows:Row[]){
  const headings=["Bug ID","Report UUID","Defect title","Challenge","Severity","Priority","Status","Submitted (IST)","Steps","Expected (current rule)","Actual","XP"]
  return "\uFEFF"+[headings,...rows.map(r=>[r.code,r.id,r.title,r.challenge,r.severity,r.priority,r.status,r.day,r.steps,r.expected,r.actual,r.xp])]
    .map(row=>row.map(cell).join(",")).join("\r\n")
}
