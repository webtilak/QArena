export interface Challenge {
  id: number
  title: string
  description: string
  difficulty: "Easy" | "Medium" | "Hard"
  bugs: number
  xp: number
  category: string
  path: string
  available: boolean
}

export const challenges: Challenge[] = [
  {
    id: 1,
    title: "Login Validation",
    description:
      "Test login functionality and discover hidden validation defects.",
    difficulty: "Easy",
    bugs: 5,
    xp: 100,
    category: "Functional Testing",
    path: "/challenges/login",
    available: true,
  },
  {
    id: 2,
    title: "Registration Form",
    description:
      "Identify input validation and registration form defects.",
    difficulty: "Easy",
    bugs: 5,
    xp: 100,
    category: "Form Testing",
    path: "/challenges/registration",
    available: false,
  },
  {
    id: 3,
    title: "Calculator",
    description:
      "Verify mathematical operations and discover calculation errors.",
    difficulty: "Easy",
    bugs: 5,
    xp: 100,
    category: "Logic Testing",
    path: "/challenges/calculator",
    available: false,
  },
  {
    id: 4,
    title: "E-commerce Cart",
    description:
      "Test product quantities, discounts and checkout calculations.",
    difficulty: "Medium",
    bugs: 8,
    xp: 250,
    category: "E-commerce Testing",
    path: "/challenges/cart",
    available: false,
  },
  {
    id: 5,
    title: "Online Examination",
    description:
      "Test examination timers, answer saving and session recovery.",
    difficulty: "Hard",
    bugs: 7,
    xp: 400,
    category: "System Testing",
    path: "/challenges/exam",
    available: false,
  },
]