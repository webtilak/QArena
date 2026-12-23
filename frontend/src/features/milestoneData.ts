import { summarize, type Challenge, type Entry } from "./analyticsData"
type Badge = {id:string; title:string}
type Award = {achievement_id:string; awarded_at:string}
type Goal = {description:string; count:number; target:number}

export function collection(entries:Entry[], challenges:Challenge[], streaks:{days_active:number}[], catalog:Badge[], awards:Award[]){
  const {xp,labs,completed:finished}=summarize({entries,labs:challenges,details:[]})
  const bugs=labs.reduce((n,lab)=>n+lab.bugs,0)
  const attempted=labs.filter(lab=>lab.bugs>0).length
  const longest=streaks.reduce((n,s)=>Math.max(n,Number(s.days_active)),0)
  const goals=new Map<string,Goal>([
    ["first",{description:"Get your first report verified.",count:bugs,target:1}],
    ["five",{description:"Get five reports verified across any challenges.",count:bugs,target:5}],
    ["one_lab",{description:"Find every defect in one challenge.",count:finished,target:1}],
    ["streak3",{description:"Complete daily practice or get a new report verified on each of three consecutive days (IST).",count:longest,target:3}],
    ["all_round",{description:"Get a report verified in each of the five challenges.",count:attempted,target:5}],
    ["complete",{description:"Find every defect in all five challenges.",count:finished,target:5}]
  ])
  const dates=new Map(awards.map(a=>[a.achievement_id,a.awarded_at]))
  const order=[...goals.keys()]
  const badges=catalog.map(b=>{
    const date=dates.get(b.id)
    const goal=goals.get(b.id)
    const count=goal ? date ? goal.target : Math.min(goal.count,goal.target) : 0
    return {...b,date,goal,count}
  }).sort((a,b)=>order.indexOf(a.id)-order.indexOf(b.id))
  return {badges,xp}
}
