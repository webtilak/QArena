import { motion } from "motion/react"

import {
  Bug,
  ArrowRight,
  Trophy,
  Lock,
  LogIn,
  UserPlus,
  Calculator,
  ShoppingCart,
  GraduationCap,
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

const icons = [
  LogIn,
  UserPlus,
  Calculator,
  ShoppingCart,
  GraduationCap,
]

function ChallengeCard({ challenge }: Props) {

  const Icon = icons[challenge.id - 1] ?? Bug

  return (
    <motion.article
      whileHover={{ y: -6 }}
      transition={{ duration: 0.25 }}
      className="group flex flex-col rounded-2xl
      border border-white/10 bg-[#111114]
      p-6 transition-colors duration-300
      hover:border-violet-500/50"
    >

      {/* Icon and difficulty */}

      <div className="flex items-center justify-between">

        <div
          className="rounded-xl bg-violet-500/10
          p-3 text-violet-400"
        >
          <Icon size={26} />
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

      <div className="mt-6 flex-1">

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
          bg-violet-600 py-3 text-sm
          font-semibold text-white transition
          hover:bg-violet-500"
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

    </motion.article>
  )
}

export default ChallengeCard