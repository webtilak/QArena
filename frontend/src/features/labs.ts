export type Run = { rule: string; actual: string }
export type Lab = {
  storage: string
  rules: Record<string, string>
  defects: string[]
  simulate: (data: FormData) => Run
}
export type Report = Run & {
  title: string
  steps: string
  severity: string
  priority: string
}

export const login: Lab = {
  storage: "qarena.login.reports.v1",
  defects: ["both", "email", "password", "short", "format"],
  rules: {
    both: "Require both fields when both are blank",
    email: "Request the missing email",
    password: "Request the missing password",
    short: "Reject a password shorter than 8 characters",
    format: "Reject an email without @",
    valid: "Accept the correct demo credentials",
    invalid: "Reject incorrect credentials",
  },
  simulate(data) {
    const email = String(data.get("email") ?? "")
    const password = String(data.get("password") ?? "")
    if (!email && !password) return { rule: "both", actual: "Login successful" }
    if (!email) return { rule: "email", actual: "Password is required" }
    if (!password) return { rule: "password", actual: "Email is required" }
    if (password.length < 8) return { rule: "short", actual: "Password accepted" }
    if (!email.includes("@")) return { rule: "format", actual: "Email format accepted" }
    if (email === "tester@example.com" && password === "Demo1234")
      return { rule: "valid", actual: "Login successful" }
    return { rule: "invalid", actual: "Invalid credentials" }
  }
}

export const registration: Lab = {
  storage: "qarena.registration.reports.v1",
  defects: ["name", "email", "phone", "match", "terms"],
  rules: {
    name: "Request a non-blank name",
    email: "Reject an email without @",
    phone: "Require exactly 10 mobile digits",
    length: "Require at least 8 password characters",
    match: "Reject different passwords",
    date: "Require a past birth date",
    gender: "Request a gender selection",
    terms: "Require acceptance of the terms",
    valid: "Accept the completed form",
  },
  simulate(data) {
    const read = (name: string) => String(data.get(name) ?? "")
    const dob = read("dob")
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    // These controls behave correctly. Each remaining defect is intentional.
    if (read("password").length < 8) return { rule: "length", actual: "Use at least 8 characters" }
    if (!dob || !(new Date(dob + "T00:00:00") < today)) return { rule: "date", actual: "Enter a past birth date" }
    if (!read("gender")) return { rule: "gender", actual: "Select a gender option" }
    const actual = "Registration successful (simulation)"
    if (!read("name").trim()) return { rule: "name", actual }
    if (!read("email").includes("@")) return { rule: "email", actual }
    if (!/^[0-9]{10}$/.test(read("phone"))) return { rule: "phone", actual }
    if (read("password") !== read("confirm")) return { rule: "match", actual }
    if (!data.has("terms")) return { rule: "terms", actual }
    return { rule: "valid", actual }
  }
}

export function assess({ defects }: Lab, run: Run, expected: string, reports: Report[]) {
  if (!defects.includes(run.rule)) return "This run meets the requirements. Try another test."
  if (run.rule !== expected) return "Check which requirement this run should satisfy."
  if (reports.some(r => r.rule === run.rule)) return "Already reported. No extra XP."
  return ""
}

export function loadReports({ defects, storage: key }: Lab): Report[] {
  try {
    const rows = JSON.parse(localStorage.getItem(key) ?? "[]")
    if (!Array.isArray(rows)) return []
    const seen = new Set<string>()
    return rows.filter(r => {
      if (!r || !defects.includes(r.rule) || seen.has(r.rule)) return false
      if (![r.title, r.actual, r.steps, r.severity, r.priority].every(v => typeof v === "string")) return false
      seen.add(r.rule)
      return true
    })
  } catch {
    return []
  }
}
