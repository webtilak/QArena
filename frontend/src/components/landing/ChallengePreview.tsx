import { Link } from "react-router-dom"
import { ArrowRight } from "lucide-react"

import ChallengeCard from "@/components/common/ChallengeCard"

import { challenges } from "@/data/challenges"

function ChallengePreview() {
  return (
    <section className="mx-auto max-w-7xl px-6 py-24">

      <div className="mb-14 text-center">

        <p
          className="text-sm font-semibold
          tracking-[0.2em] text-violet-400 uppercase"
        >
          Practice Arena
        </p>

        <h2
          className="font-heading mt-4 text-4xl
          font-bold text-white md:text-5xl"
        >
          Choose Your
          <span className="gradient-text">
            {" "}Challenge
          </span>
        </h2>

        <p
          className="mx-auto mt-5 max-w-xl
          leading-7 text-zinc-400"
        >
          Explore testing scenarios, discover defects
          and sharpen your quality assurance skills.
        </p>

      </div>

      <div
        className="grid grid-cols-1 gap-6
        md:grid-cols-2 lg:grid-cols-3"
      >

        {challenges.slice(0, 3).map((challenge) => (

          <ChallengeCard
            key={challenge.id}
            challenge={challenge}
          />

        ))}

      </div>

      <div className="mt-12 text-center">

        <Link
          to="/challenges"
          className="inline-flex items-center
          gap-2 rounded-xl border
          border-violet-500/40 px-6 py-3
          text-violet-400 transition
          hover:bg-violet-500/10"
        >
          View All Challenges
          <ArrowRight size={18} />
        </Link>

      </div>

    </section>
  )
}

export default ChallengePreview