import {
  Bug,
  ArrowRight,
  Code2,
  Trophy,
} from "lucide-react"

import { motion } from "motion/react"

function App() {
  return (
    <main className="min-h-screen bg-background text-white">

      <div className="mx-auto max-w-7xl px-6">

        {/* Navbar */}

        <nav className="flex items-center justify-between py-6">

          <div className="flex items-center gap-3">

            <div className="rounded-xl bg-primary p-2">
              <Bug size={26} />
            </div>

            <h1 className="text-2xl font-bold">
              QA<span className="text-primary">rena</span>
            </h1>

          </div>

          <a
            href="#features"
            className="rounded-xl bg-primary px-5 py-2.5
            font-medium transition hover:bg-violet-500"
          >
            Explore
          </a>

        </nav>

        {/* Hero Section */}

        <section
          className="flex min-h-[75vh] flex-col
          items-center justify-center py-16 text-center"
        >

          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7 }}
          >

            <div
              className="inline-flex items-center gap-2
              rounded-full border border-violet-500/30
              bg-violet-500/10 px-4 py-2 text-sm
              text-violet-300"
            >
              <Bug size={16} />
              Software Testing Playground
            </div>

            <h2
              className="mt-8 text-5xl font-bold
              tracking-tight md:text-7xl"
            >
              Learn. Test.
              <br />

              <span
                className="bg-linear-to-r from-violet-400
                to-indigo-400 bg-clip-text text-transparent"
              >
                Master QA.
              </span>
            </h2>

            <p
              className="mx-auto mt-6 max-w-xl
              text-lg leading-8 text-muted"
            >
              Practice software testing, discover hidden bugs,
              master automation and prepare for your next
              QA engineering interview.
            </p>

            <a
              href="#features"
              className="mt-8 inline-flex items-center
              gap-3 rounded-xl bg-primary px-7 py-4
              font-semibold transition hover:bg-violet-500"
            >
              Explore Challenges
              <ArrowRight size={20} />
            </a>

          </motion.div>

        </section>

        {/* Features */}

        <section
          id="features"
          className="grid gap-6 pb-20 md:grid-cols-3"
        >

          <div className="rounded-2xl border border-border bg-card p-7">

            <Bug className="mb-4 text-violet-400" size={32} />

            <h3 className="text-xl font-semibold">
              Bug Hunting
            </h3>

            <p className="mt-3 text-muted">
              Discover intentionally introduced defects
              and improve your manual testing skills.
            </p>

          </div>

          <div className="rounded-2xl border border-border bg-card p-7">

            <Code2 className="mb-4 text-blue-400" size={32} />

            <h3 className="text-xl font-semibold">
              Automation Lab
            </h3>

            <p className="mt-3 text-muted">
              Practice Playwright automation with
              interactive web elements.
            </p>

          </div>

          <div className="rounded-2xl border border-border bg-card p-7">

            <Trophy className="mb-4 text-yellow-400" size={32} />

            <h3 className="text-xl font-semibold">
              Leaderboard
            </h3>

            <p className="mt-3 text-muted">
              Complete challenges, earn XP and
              track your testing progress.
            </p>

          </div>

        </section>

      </div>

    </main>
  )
}

export default App