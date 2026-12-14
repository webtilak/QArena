export function evidence(lab: string, data: FormData): Record<string, unknown> {
  const v = (key: string) => String(data.get(key) ?? "")
  const email = v("email")
  const pass = v("password")
  if (lab === "login") return { blank: !email, empty: !pass, short: pass.length < 8, bad: !email.includes("@") }
  if (lab === "registration") {
    const today = new Date()
    today.setHours(0,0,0,0)
    return {
      ready: pass.length >= 8 && !!v("gender") && new Date(v("dob")+"T00:00:00") < today,
      name: !!v("name").trim(), email: email.includes("@"), phone: /^[0-9]{10}$/.test(v("phone")),
      match: pass === v("confirm"), terms: data.has("terms"),
    }
  }
  if (lab === "calculator") return { a: Number(v("left")), b: Number(v("right")), op: v("operation") }
  if (lab === "cart") return { a: Number(v("qty0")), b: Number(v("qty1")), c: Number(v("qty2")), coupon: v("coupon").trim().toUpperCase() }
  return {}
}
