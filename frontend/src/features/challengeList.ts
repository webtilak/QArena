import { challenges } from "../data/challenges"
import { labProgress, recommendedLab, type AttemptScore } from "./labProgress"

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

const max=labs.reduce((total,lab)=>total+lab.max_xp,0)

export function challengeList(entries:AttemptScore[]|null){
  const stats=entries===null?null:{...labProgress(labs,entries),max}
  const nextId=stats && entries ? recommendedLab(stats.labs,entries) : undefined
  const cards=catalog.map(c=>{
    const progress=stats?.labs.find(l=>l.id===c.slug)
    const status=!progress?"":progress.done?"Completed":progress.bugs?"In progress":"Not started"
    const action=!progress?"Open":progress.done?"Review":progress.bugs?"Resume":"Start"
    return {...c,progress,status,action}
  })
  return {cards,stats,next:cards.find(c=>c.slug===nextId)}
}

export function filterCards(cards:ReturnType<typeof challengeList>["cards"], filters:typeof emptyFilters){
  const query=filters.search.trim().toLowerCase()
  return cards.filter(c=>
    (filters.difficulty==="All"||filters.difficulty===c.difficulty)
    && (!filters.category||filters.category===c.category)
    && (!filters.status||filters.status===c.status)
    && [c.title,c.description,c.category].some(field=>field.toLowerCase().includes(query))
  )
}
