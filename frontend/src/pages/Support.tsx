import WebsiteSupport from "@/components/landing/WebsiteSupport"
import { Link } from "react-router-dom"

export default function Support() {
  return <main className="mx-auto max-w-5xl space-y-6 px-5 py-10 text-white">
    <div>
      <h1 className="font-heading text-4xl font-bold">Support</h1>
      <p className="mt-2 text-zinc-300">Get help with QArena or report a website issue.</p>
    </div>
    <WebsiteSupport account />
    <section className="rounded-2xl border border-white/10 bg-[#111115] p-5 sm:p-7">
      <h2 className="text-lg font-semibold">Found a bug in a practice challenge?</h2>
      <p className="mt-2 text-sm text-zinc-300">Submit it in the challenge’s report form so QArena can verify it and award XP.</p>
      <div className="mt-4 flex flex-wrap gap-5 text-sm text-violet-300">
        <Link to="/challenges">Open challenges →</Link>
        <Link to="/reports">Review my reports →</Link>
      </div>
    </section>
  </main>
}
