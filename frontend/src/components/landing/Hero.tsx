import { ArrowRight, Trophy } from "lucide-react"
import { Link } from "react-router-dom"
import { challenges } from "@/data/challenges"
import Scout from "./Scout"

const labs = challenges.filter(lab => lab.available)
const metrics = [
  [labs.length, "Practice labs"],
  [labs.reduce((total, lab) => total + lab.bugs, 0), "Hidden bugs"],
  [labs.reduce((total, lab) => total + lab.xp, 0), "Total XP"],
] as const

export default function Hero() {
  return (
    <section className="qa-hero">
      <div className="qa-wrap">
        <div className="qa-copy">
          <p className="qa-kicker">Interactive QA practice</p>
          <h1>Think Like a Tester.<br /><span>Find What<br />Others Miss.</span></h1>
          <p className="qa-intro">Test real-world scenarios, spot hidden bugs and write clear defect reports. Build your QA skills one challenge at a time.</p>
          <div className="qa-actions">
            <Link to="/challenges">Start Bug Hunting <ArrowRight size={18} /></Link>
            <Link to="/leaderboard"><Trophy size={17} />View Leaderboard</Link>
          </div>
          <dl className="qa-stats">
            {metrics.map(([count, label]) => <div key={label}><dt>{label}</dt><dd>{count}</dd></div>)}
          </dl>
          <a className="qa-tour" href="#how-it-works"><span aria-hidden="true">↓</span> How it works</a>
        </div>
        <Scout />
      </div>
    </section>
  )
}
