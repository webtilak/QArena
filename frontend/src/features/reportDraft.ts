// Only report fields belong in the draft. Never persist practice inputs or captured evidence.
export const emptyDraft={title:"",steps:"",severity:"",priority:"",expected:"",description:"",conditions:"",module:"",environment:""}
export type Draft=typeof emptyDraft
export function draftKey(owner:string,lab:string){
  return "qarena.report.v1."+encodeURIComponent(owner)+":"+encodeURIComponent(lab)
}
export function readDraft(key:string):Draft{
  try{
    const record=JSON.parse(sessionStorage.getItem(key)??"null")
    const draft={...emptyDraft}
    for(const field of Object.keys(draft) as (keyof Draft)[]){
      if(typeof record?.[field]==="string")draft[field]=record[field].slice(0,field==="steps"?1500:field==="description"?800:field==="conditions"?400:120)
    }
    return draft
  }catch{return emptyDraft}
}
export function storeDraft(key:string,draft:Draft){
  try{
    const {title,steps,severity,priority,expected,description,conditions,module,environment}=draft
    if(title||steps||severity||priority||expected||description||conditions||module||environment)
      sessionStorage.setItem(key,JSON.stringify({title,steps,severity,priority,expected,description,conditions,module,environment}))
    else sessionStorage.removeItem(key)
    return true
  }catch{return false}
}
