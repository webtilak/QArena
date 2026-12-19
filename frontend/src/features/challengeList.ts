import { challenges } from "../data/challenges"
import { summarize, type Entry } from "./analyticsData"

export const emptyFilters={search:"",difficulty:"All",category:"",status:""}
export const categories=[...new Set(challenges.map(c=>c.category))]
export const statuses=["Not started","In progress","Completed"] as const

// The route slug is the database challenge ID. The numeric ID selects the artwork.
const catalog=challenges.filter(c=>c.available).map(c=>({
  ...c,slug:c.path.slice("/challenges/".length)
}))
const labs=catalog.map(c=>({
  id:c.slug,title:c.title,difficulty:c.difficulty,bug_count:c.bugs,max_xp:c.xp
}))

export function challengeList(entries:Entry[]|null, filters:typeof emptyFilters){
  const stats=entries===null?null:summarize({labs,entries,details:[]})
  const cards=catalog.map(c=>{
    const progress=stats?.labs.find(l=>l.id===c.slug)
    const status=!progress?"":progress.done?"Completed":progress.bugs?"In progress":"Not started"
    const action=!progress?"Open":progress.done?"Review":progress.bugs?"Resume":"Start"
    return {...c,progress,status,action}
  })
  const query=filters.search.trim().toLowerCase()
  const visible=cards.filter(c=>
    (filters.difficulty==="All"||filters.difficulty===c.difficulty)
    && (!filters.category||filters.category===c.category)
    && (!filters.status||filters.status===c.status)
    && [c.title,c.description,c.category].some(field=>field.toLowerCase().includes(query))
  )
  const next=cards.find(c=>c.slug===stats?.next?.id)
  return {visible,next,stats}
}
