import type { Lab } from "./labs"

export const products = [
  { name: "Notebook", price: 100 },
  { name: "Desk mat", price: 300 },
  { name: "Headphones", price: 800 },
]
export const rewards = { points: 30, bonus: 10 }
export const money = (value: number) => "₹" + value.toFixed(2)

export function checkout(q: number[], code: string) {
  const items = q.reduce((n, qty) => n + qty, 0)
  let subtotal = products.reduce((sum, p, i) => sum + p.price * (q[i] ?? 0), 0)
  const coupon = code.trim().toUpperCase()
  let rate = coupon === "SAVE10" ? 0.1 : 0
  let taxRate = 0.05
  let delivery = subtotal >= 1000 || !items ? 0 : 50
  let rule = "ok"
  let status = "Checkout accepted"
  // Inject at most one training defect per checkout.
  if (!items) rule = "empty"
  else if (q.some(n => n > 5)) rule = "limit"
  else if (coupon === "OLD20") { rule = "expired"; rate = 0.2 }
  else if (coupon && !rate) { rule = "invalid"; status = "Coupon rejected" }
  else if (rate && subtotal >= 1000) { rule = "discount"; rate = 0.15 }
  else if (rate) { rule = "tax"; taxRate = 0.1 }
  else if (subtotal === 1000) { rule = "threshold"; delivery = 50 }
  else if (subtotal < 1000 && q.filter(Boolean).length > 1) { rule = "delivery"; delivery = 100 }
  else if (q[1] === 3) { rule = "subtotal"; subtotal -= 300 }
  const discount = subtotal * rate
  const tax = (subtotal - discount) * taxRate
  const total = subtotal - discount + tax + delivery
  return { rule, status, subtotal, discount, tax, delivery, total }
}

export const cart: Lab = {
  storage: "qarena.cart.reports.v1",
  defects: ["empty","limit","expired","discount","tax","threshold","delivery","subtotal"],
  rules: {
    empty: "Block checkout for an empty cart",
    limit: "Block more than five units of any product",
    expired: "Reject expired coupons",
    discount: "Apply exactly 10% off with SAVE10",
    tax: "Apply 5% demo GST to discounted goods",
    threshold: "Give free delivery at the ₹1,000 boundary",
    delivery: "Charge delivery only once per order",
    subtotal: "Include every unit in the subtotal",
    invalid: "Reject an unknown coupon",
    ok: "The checkout is correct",
  },
  simulate(data) {
    const q = products.map((_, i) => Number(data.get("qty" + i)))
    const code = String(data.get("coupon") ?? "")
    const result = checkout(q, code)
    const {rule, status, subtotal, discount, tax, delivery, total} = result
    const actual = [status, "Units " + q.join("/"), "Coupon " + (code.trim() || "none"),
      "Subtotal " + money(subtotal), "Discount " + money(discount), "GST " + money(tax),
      "Delivery " + money(delivery), "Total " + money(total)].join(" · ")
    return {rule, actual}
  },
}
