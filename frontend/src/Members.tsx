import { Routes, Route, Navigate } from "react-router-dom"
import Navbar from "@/components/layout/Navbar"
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

export default function Members() {
  return <>
    <Navbar />
    <Routes>
      <Route path="/dashboard" element={<AccountPages />} />
      <Route path="/challenges" element={<Challenges />} />
      <Route path="/challenges/login" element={<LoginChallenge />} />
      <Route path="/challenges/registration" element={<RegistrationChallenge />} />
      <Route path="/challenges/calculator" element={<CalculatorChallenge />} />
      <Route path="/challenges/cart" element={<CartChallenge />} />
      <Route path="/challenges/exam" element={<ExamChallenge />} />
      <Route path="/leaderboard" element={<Leaderboard />} />
      <Route path="/profile" element={<Profile />} />
      {import.meta.env.DEV && <Route path="/db-check" element={<DatabaseCheck />} />}
      <Route path="*" element={<Navigate replace to="/dashboard" />} />
    </Routes>
  </>
}
