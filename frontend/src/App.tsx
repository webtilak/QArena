import { appMounted } from "./components/common/screen"
import { useLayoutEffect } from "react"
import { Routes, Route, Link, useLocation, useNavigationType } from "react-router-dom"

import Navbar from "@/components/layout/Navbar"
import Home from "@/pages/Home"
import Challenges from "@/pages/Challenges"
import LoginChallenge from "@/pages/LoginChallenge"
import RegistrationChallenge from "@/pages/RegistrationChallenge"
import CalculatorChallenge from "@/pages/CalculatorChallenge"
import CartChallenge from "@/pages/CartChallenge"
import ExamChallenge from "@/pages/ExamChallenge"
import DatabaseCheck from "@/pages/DatabaseCheck"
import AccountPages from "@/pages/AccountPages"
import Leaderboard from "@/pages/Leaderboard"
import Profile from "@/pages/Profile"


function ComingSoon({ title }: { title: string }) {
  return (
    <main className="py-32 text-center">

      <h1 className="text-4xl font-bold text-white">
        {title}
      </h1>

      <p className="mt-4 text-zinc-400">
        This page is under development.
      </p>

      <Link
        to="/"
        className="mt-6 inline-block text-violet-400"
      >
        Return Home
      </Link>

    </main>
  )
}

function App() {
  useLayoutEffect(appMounted, [])
  const { pathname, hash } = useLocation()
  const navigation = useNavigationType()

  useLayoutEffect(() => {
    // Leave history restoration and anchor links to the browser.
    if (navigation !== "POP" && !hash) {
      window.scrollTo({ top: 0, behavior: "instant" })
    }
  }, [pathname, hash, navigation])

  return (
    <div className="min-h-screen bg-arena-background text-white">

      <Navbar />

      <Routes>

        <Route path="/" element={<Home />} />


      {import.meta.env.DEV && (
        <Route
          path="/db-check"
          element={<DatabaseCheck />}
        />
      )}

      <Route
        path="/challenges"
        element={<Challenges />}
      />

      <Route
        path="/challenges/login"
        element={<LoginChallenge />}
      />

      <Route
        path="/challenges/registration"
        element={<RegistrationChallenge />}
      />

      <Route
        path="/challenges/calculator"
        element={<CalculatorChallenge />}
      />

      <Route
        path="/challenges/cart"
        element={<CartChallenge />}
      />

      <Route
        path="/challenges/exam"
        element={<ExamChallenge />}
      />

       <Route
          path="/leaderboard"
          element={<Leaderboard />}
        />

       <Route
          path="/login"
          element={<AccountPages />}
        />

        <Route
          path="/register"
          element={<AccountPages />}
        />

        <Route
          path="/dashboard"
          element={<AccountPages />}
        />

        <Route
          path="/profile"
          element={<Profile />}
        />

        <Route
          path="*"
          element={<ComingSoon title="404 — Page Not Found" />}
        />

      </Routes>

    </div>
  )
}

export default App