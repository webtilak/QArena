import type { Lab } from "./labs"

export const calculator: Lab = {
  storage: "qarena.calculator.reports.v1",
  defects: ["sum", "difference", "product", "fraction", "zero"],
  rules: {
    sum: "Add the signed values without changing either sign",
    difference: "Keep the sign of the subtraction result",
    product: "Multiply both numbers, including zero",
    fraction: "Keep fractional digits in the quotient",
    zero: "Show an error for division by zero",
    input: "Request two whole numbers in range",
    correct: "The displayed result is correct",
  },
  simulate(data) {
    const left = String(data.get("left") ?? "").trim()
    const right = String(data.get("right") ?? "").trim()
    const op = String(data.get("operation"))
    const a = Number(left)
    const b = Number(right)
    const invalid = { rule: "input", actual: "Enter two whole numbers from −999 to 999." }
    if (![left, right].every(v => /^[+-]?[0-9]+$/.test(v) && Math.abs(Number(v)) <= 999)) return invalid

    // Keep the five teaching defects isolated from ordinary calculations.
    function show(value: number, rule = "correct") {
      const result = Number(value.toFixed(4))
      const rhs = b < 0 ? "(" + b + ")" : String(b)
      return { rule, actual: [a, op, rhs, "=", result].join(" ") }
    }
    switch (op) {
      case "+": return b < 0 ? show(a - b, "sum") : show(a + b)
      case "−": return a < b ? show(b - a, "difference") : show(a - b)
      case "×": return b === 0 && a !== 0 ? show(a, "product") : show(a * b)
      case "÷":
        if (b === 0) return show(0, "zero")
        return a % b !== 0 ? show(Math.trunc(a / b), "fraction") : show(a / b)
      default: return invalid
    }
  },
}
