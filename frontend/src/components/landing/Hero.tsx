import { motion } from "motion/react"

import {
  ArrowRight,
  Bug,
  CheckCircle2,
  Code2,
  Target,
} from "lucide-react"

import { Link } from "react-router-dom"

function Hero() {
  return (
    <section
      className="relative flex min-h-[85vh]
      items-center justify-center overflow-hidden"
    >

      {/* Background glow */}

      <div
        className="pointer-events-none absolute
        top-0 left-1/2 h-150 w-150
        -translate-x-1/2 rounded-full
        bg-violet-600/15 blur-[150px]"
      />

      {/* Background grid */}

      <div
        className="pointer-events-none absolute
        inset-0 opacity-[0.035]"
        style={{
          backgroundImage: `
            linear-gradient(
              white 1px,
              transparent 1px
            ),
            linear-gradient(
              90deg,
              white 1px,
              transparent 1px
            )
          `,
          backgroundSize: "60px 60px",
        }}
      />

      {/* Hero content */}

      <div
        className="relative z-10 mx-auto
        max-w-5xl px-6 py-24 text-center"
      >

        <motion.div
          initial={{ opacity: 0, y: 25 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >

          <div
            className="inline-flex items-center
            gap-2 rounded-full border
            border-violet-500/25 bg-violet-500/10
            px-4 py-2 text-sm text-violet-300"
          >

            <span
              className="h-2 w-2 animate-pulse
              rounded-full bg-violet-400"
            />

            Interactive QA Practice Platform

          </div>

        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 35 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: 0.7,
            delay: 0.15,
          }}
          className="font-heading mt-8
          text-5xl leading-[1.08] font-bold
          tracking-tight text-white
          sm:text-6xl md:text-7xl lg:text-8xl"
        >

          Think Like a Tester.

          <br />

          <span className="gradient-text">
            Find What Others Miss.
          </span>

        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 25 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: 0.6,
            delay: 0.3,
          }}
          className="mx-auto mt-7 max-w-2xl
          text-base leading-8 text-zinc-400
          md:text-lg"
        >
          Discover hidden bugs, practice real-world
          testing scenarios and build the skills
          to become a confident QA engineer.
        </motion.p>

        {/* Buttons */}

        <motion.div
          initial={{ opacity: 0, y: 25 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: 0.6,
            delay: 0.45,
          }}
          className="mt-10 flex flex-col
          items-center justify-center
          gap-4 sm:flex-row"
        >

          <Link
            to="/challenges"
            className="group flex items-center
            justify-center gap-3 rounded-xl
            bg-violet-600 px-7 py-4
            font-semibold text-white
            shadow-lg shadow-violet-600/25
            transition-all duration-300
            hover:-translate-y-1
            hover:bg-violet-500"
          >

            <Bug size={20} />

            Start Bug Hunting

            <ArrowRight
              size={18}
              className="transition-transform
              group-hover:translate-x-1"
            />

          </Link>

          <Link
            to="/leaderboard"
            className="flex items-center
            justify-center gap-3 rounded-xl
            border border-white/15
            bg-white/5 px-7 py-4
            font-medium text-white
            transition-all duration-300
            hover:bg-white/10"
          >

            <Target size={20} />

            View Leaderboard

          </Link>

        </motion.div>

        {/* Skills */}

        <div
          className="mt-14 flex flex-wrap
          items-center justify-center gap-8
          text-sm text-zinc-400"
        >

          <div className="flex items-center gap-2">
            <CheckCircle2
              size={17}
              className="text-emerald-400"
            />
            Manual Testing
          </div>

          <div className="flex items-center gap-2">
            <Code2
              size={17}
              className="text-blue-400"
            />
            Automation
          </div>

          <div className="flex items-center gap-2">
            <Bug
              size={17}
              className="text-violet-400"
            />
            Bug Reporting
          </div>

        </div>

      </div>

    </section>
  )
}

export default Hero