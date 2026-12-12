import { useState } from "react"

import {
  Bug,
  Menu,
  X,
  ArrowUpRight,
} from "lucide-react"

import { Link, NavLink } from "react-router-dom"

import {
  motion,
  AnimatePresence,
} from "motion/react"

const navLinks = [
  {
    name: "Home",
    path: "/",
  },
  {
    name: "Challenges",
    path: "/challenges",
  },
  {
    name: "Leaderboard",
    path: "/leaderboard",
  },
  {
    name: "Dashboard",
    path: "/dashboard",
  },
]

function Navbar() {

  const [isOpen, setIsOpen] = useState(false)

  return (
    <header
      className="glass-navbar sticky top-0 z-50
      border-b border-white/10"
    >

      <nav
        className="mx-auto flex h-20 max-w-7xl
        items-center justify-between px-6 lg:px-10"
      >

        {/* Logo */}

        <Link
          to="/"
          onClick={() => setIsOpen(false)}
          className="flex items-center gap-2.5"
        >

          <motion.div
            whileHover={{
              rotate: -12,
              scale: 1.08,
            }}
            className="flex h-10 w-10 items-center
            justify-center rounded-xl bg-linear-to-br
            from-violet-500 to-indigo-600
            shadow-lg shadow-violet-500/20"
          >
            <Bug size={24} color="white" />
          </motion.div>

          <span
            className="font-heading text-2xl
            font-bold tracking-tight text-white"
          >
            QA<span className="text-violet-400">rena</span>
          </span>

        </Link>

        {/* Desktop navigation */}

        <div className="hidden items-center gap-8 lg:flex">

          {navLinks.map((link) => (

            <NavLink
              key={link.path}
              to={link.path}
              end={link.path==="/"}
              className={({ isActive }) =>
                `relative py-2 text-sm font-medium
                transition-colors duration-300 ${
                  isActive
                    ? "text-violet-400"
                    : "text-zinc-400 hover:text-white"
                }`
              }
            >

              {({ isActive }) => (
                <>
                  {link.name}

                  {isActive && (
                    <motion.div
                      layoutId="activeNavbar"
                      className="absolute right-0 bottom-0
                      left-0 h-0.5 rounded-full
                      bg-violet-500"
                    />
                  )}
                </>
              )}

            </NavLink>

          ))}

        </div>

        {/* Authentication buttons */}

        <div className="hidden items-center gap-5 lg:flex">

          <Link
            to="/login"
            className="text-sm font-medium text-zinc-300
            transition hover:text-white"
          >
            Log in
          </Link>

          <Link
            to="/register"
            className="flex items-center gap-2
            rounded-xl bg-violet-600 px-5 py-2.5
            text-sm font-semibold text-white
            shadow-lg shadow-violet-600/20
            transition-all duration-300
            hover:-translate-y-0.5
            hover:bg-violet-500"
          >
            Get Started

            <ArrowUpRight size={17} />
          </Link>

        </div>

        {/* Mobile menu button */}

        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          aria-label="Toggle navigation"
          aria-expanded={isOpen}
          aria-controls="mobile-navigation"
          className="rounded-lg p-2 text-white
          transition hover:bg-white/10 lg:hidden"
        >

          {isOpen ? (
            <X size={26} />
          ) : (
            <Menu size={26} />
          )}

        </button>

      </nav>

      {/* Mobile navigation */}

      <AnimatePresence>

        {isOpen && (

          <motion.div
            id="mobile-navigation"
            initial={{
              opacity: 0,
              height: 0,
            }}
            animate={{
              opacity: 1,
              height: "auto",
            }}
            exit={{
              opacity: 0,
              height: 0,
            }}
            transition={{
              duration: 0.3,
            }}
            className="overflow-hidden border-t
            border-white/10 bg-arena-surface lg:hidden"
          >

            <div className="flex flex-col gap-4 p-6">

              {navLinks.map((link) => (

                <NavLink
                  key={link.path}
                  to={link.path}
                  onClick={() => setIsOpen(false)}
                  className={({ isActive }) =>
                    `rounded-lg px-4 py-3 text-sm ${
                      isActive
                        ? "bg-violet-500/10 text-violet-400"
                        : "text-zinc-300 hover:bg-white/5"
                    }`
                  }
                >
                  {link.name}
                </NavLink>

              ))}

              <Link
                to="/login"
                onClick={() => setIsOpen(false)}
                className="rounded-xl border
                border-white/10 py-3 text-center"
              >
                Log in
              </Link>

              <Link
                to="/register"
                onClick={() => setIsOpen(false)}
                className="rounded-xl bg-violet-600
                py-3 text-center font-semibold"
              >
                Get Started
              </Link>

            </div>

          </motion.div>

        )}

      </AnimatePresence>

    </header>
  )
}

export default Navbar