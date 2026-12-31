import { lazy, Suspense } from "react"
import { Routes, Route, Navigate, useLocation } from "react-router-dom"
import MemberShell from "@/components/layout/MemberShell"

const Dashboard = lazy(() => import("./pages/Dashboard"))

const Support = lazy(() => import("./pages/Support"))
const Milestones = lazy(() => import("./pages/Milestones"))
const Reports = lazy(() => import("./pages/Reports"))
const Challenges = lazy(() => import("@/pages/Challenges"))
const LoginChallenge = lazy(() => import("@/pages/LoginChallenge"))
const RegistrationChallenge = lazy(() => import("@/pages/RegistrationChallenge"))
const CalculatorChallenge = lazy(() => import("@/pages/CalculatorChallenge"))
const CartChallenge = lazy(() => import("@/pages/CartChallenge"))
const ExamChallenge = lazy(() => import("@/pages/ExamChallenge"))
const DatabaseCheck = import.meta.env.DEV ? lazy(() => import("@/pages/DatabaseCheck")) : null
const Leaderboard = lazy(() => import("@/pages/Leaderboard"))
const Profile = lazy(() => import("@/pages/Profile"))

export default function Members() {
  const location = useLocation()
  if (location.pathname === "/dashboard" && location.hash === "#reports") return <Navigate replace to="/reports" />
  if (location.pathname === "/dashboard" && location.hash === "#milestones") return <Navigate replace to="/milestones" />
  if (location.pathname === "/profile" && location.hash === "#support") return <Navigate replace to="/support" />
  return <MemberShell>
    <Suspense fallback={<p role="status" className="p-8">Opening page…</p>}>
    <Routes>
      <Route path="/support" element={<Support />} />
      <Route path="/milestones" element={<Milestones />} />
      <Route path="/dashboard" element={<Dashboard />} />
      <Route path="/reports" element={<Reports />} />
      <Route path="/challenges" element={<Challenges />} />
      <Route path="/challenges/login" element={<LoginChallenge />} />
      <Route path="/challenges/registration" element={<RegistrationChallenge />} />
      <Route path="/challenges/calculator" element={<CalculatorChallenge />} />
      <Route path="/challenges/cart" element={<CartChallenge />} />
      <Route path="/challenges/exam" element={<ExamChallenge />} />
      <Route path="/leaderboard" element={<Leaderboard />} />
      <Route path="/profile" element={<Profile />} />
      {DatabaseCheck && <Route path="/db-check" element={<DatabaseCheck />} />}
      <Route path="*" element={<Navigate replace to="/dashboard" />} />
    </Routes>
    </Suspense>
  </MemberShell>
}
