import Support from "./pages/Support"
import Milestones from "./pages/Milestones"
import Reports from "./pages/Reports"
import { Routes, Route, Navigate, useLocation } from "react-router-dom"
import MemberShell from "@/components/layout/MemberShell"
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
  const location = useLocation()
  if (location.pathname === "/dashboard" && location.hash === "#reports") return <Navigate replace to="/reports" />
  if (location.pathname === "/dashboard" && location.hash === "#milestones") return <Navigate replace to="/milestones" />
  if (location.pathname === "/profile" && location.hash === "#support") return <Navigate replace to="/support" />
  return <MemberShell>
    <Routes>
      <Route path="/support" element={<Support />} />
      <Route path="/milestones" element={<Milestones />} />
      <Route path="/dashboard" element={<AccountPages />} />
      <Route path="/reports" element={<Reports />} />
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
  </MemberShell>
}
