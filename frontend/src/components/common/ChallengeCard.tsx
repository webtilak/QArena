import "./challenge-depth.css"
import { labModels } from "./labModels"

import {
  Bug,
  ArrowRight,
  Trophy,
  Lock,
} from "lucide-react"

import { Link } from "react-router-dom"

import type { Challenge } from "@/data/challenges"

interface Props {
  challenge: Challenge
}

const difficultyStyles = {
  Easy: "bg-emerald-500/10 text-emerald-400",
  Medium: "bg-yellow-500/10 text-yellow-400",
  Hard: "bg-red-500/10 text-red-400",
}

function ChallengeCard({ challenge }: Props) {

  const model = labModels[challenge.id]

  return (
    <article
      className="arena-depth group flex flex-col rounded-2xl
      border border-white/10 bg-[#111114]
      p-6 transition-colors duration-300
      hover:border-violet-500/50"
    >

      {/* Icon and difficulty */}

      <div className="flex items-center justify-between">

        <div className="arena-tile" aria-hidden="true">
          {model ? <img src={model} width="108" height="108" alt="" loading="lazy" /> : <Bug size={36} />}
        </div>

        <span
          className={`rounded-full px-3 py-1
          text-xs font-medium
          ${difficultyStyles[challenge.difficulty]}`}
        >
          {challenge.difficulty}
        </span>

      </div>

      {/* Challenge information */}

      <div className="mt-3 flex-1">

        <p className="text-xs text-violet-400">
          {challenge.category}
        </p>

        <h3
          className="font-heading mt-2
          text-xl font-bold text-white"
        >
          {challenge.title}
        </h3>

        <p className="mt-3 text-sm leading-6 text-zinc-400">
          {challenge.description}
        </p>

      </div>

      {/* Challenge statistics */}

      <div
        className="mt-6 flex items-center
        justify-between border-t
        border-white/10 pt-5"
      >

        <div
          className="flex items-center gap-2
          text-sm text-zinc-400"
        >
          <Bug size={17} />
          {challenge.bugs} Bugs
        </div>

        <div
          className="flex items-center gap-2
          text-sm text-yellow-400"
        >
          <Trophy size={17} />
          {challenge.xp} XP
        </div>

      </div>

      {/* Challenge button */}

      {challenge.available ? (

        <Link
          to={challenge.path}
          className="mt-6 flex items-center
          justify-center gap-2 rounded-xl
          arena-start py-3 text-sm
          font-semibold transition"
        >
          Start Challenge

          <ArrowRight size={17} />
        </Link>

      ) : (

        <button
          disabled
          className="mt-6 flex items-center
          justify-center gap-2 rounded-xl
          bg-white/5 py-3 text-sm
          text-zinc-500 disabled:cursor-not-allowed"
        >
          <Lock size={15} />
          Coming Soon
        </button>

      )}

    </article>
  )
}

export default ChallengeCard