import { useState } from "react"

import { Search } from "lucide-react"

import ChallengeCard from "@/components/common/ChallengeCard"

import { challenges } from "@/data/challenges"

const filters = ["All", "Easy", "Medium", "Hard"]

function Challenges() {

  const [filter, setFilter] = useState("All")

  const [search, setSearch] = useState("")

  const filteredChallenges = challenges.filter(
    (challenge) => {

      const matchesDifficulty =
        filter === "All" ||
        challenge.difficulty === filter

      const matchesSearch =
        challenge.title
          .toLowerCase()
          .includes(search.trim().toLowerCase())

      return matchesDifficulty && matchesSearch
    }
  )

  return (
    <main
      className="mx-auto min-h-screen
      max-w-7xl px-6 py-16"
    >

      <div className="mb-10">

        <p className="text-sm text-violet-400">
          BUG HUNTING ARENA
        </p>

        <h1
          className="font-heading mt-3
          text-4xl font-bold md:text-5xl"
        >
          Testing Challenges
        </h1>

        <p className="mt-4 text-zinc-400">
          Select a challenge and start finding defects.
        </p>

      </div>

      {/* Search and filters */}

      <div
        className="mb-10 flex flex-col
        justify-between gap-5 lg:flex-row"
      >

        <div className="difficulty-filters flex flex-wrap gap-3">

          {filters.map((item) => (

            <button
              key={item}
              onClick={() => setFilter(item)}
              aria-pressed={filter === item}
              className={`rounded-xl px-5 py-2.5
              text-sm transition ${
                filter === item
                  ? "bg-violet-600 text-white"
                  : "border border-white/10 text-zinc-400 hover:bg-white/5"
              }`}
            >
              {item}
            </button>

          ))}

        </div>

        <div className="relative">

          <Search
            size={18}
            className="absolute top-3.5 left-4
            text-zinc-500"
          />

          <input
            type="search"
            placeholder="Search challenges..."
            aria-label="Search challenges"
            value={search}
            onChange={(event) =>
              setSearch(event.target.value)
            }
            className="w-full rounded-xl border
            border-white/10 bg-white/5 py-3
            pr-4 pl-11 text-sm text-white
            outline-none focus:border-violet-500
            lg:w-80"
          />

        </div>

      </div>

      <p
        aria-live="polite"
        className="mb-5 text-sm text-zinc-300"
      >
        {filteredChallenges.length} {filteredChallenges.length === 1 ? "challenge" : "challenges"} found
      </p>

      <div
        className="grid grid-cols-1 gap-6
        md:grid-cols-2 lg:grid-cols-3"
      >

        {filteredChallenges.map((challenge) => (

          <ChallengeCard
            key={challenge.id}
            challenge={challenge}
          />

        ))}

      </div>

      {filteredChallenges.length === 0 && (

        <div className="py-20 text-center">

          <h2 className="text-xl font-semibold">
            No challenges found
          </h2>

          <p className="mt-3 text-zinc-400">
            Try another search or difficulty level.
          </p>

          <button
            onClick={() => {
              setFilter("All")
              setSearch("")
            }}
            className="mt-5 text-violet-400"
          >
            Clear Filters
          </button>

        </div>

      )}

    </main>
  )
}

export default Challenges