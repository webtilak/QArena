import WebsiteSupport from "@/components/landing/WebsiteSupport"
import PracticeTrail from "@/components/landing/PracticeTrail"
import Hero from "@/components/landing/Hero"

import ChallengePreview from "@/components/landing/ChallengePreview"

function Home() {
  return (
    <main>

      <Hero />

      <ChallengePreview />
      <PracticeTrail />
      <WebsiteSupport />

    </main>
  )
}

export default Home