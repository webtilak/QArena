export function checkForm(name: string, password: string, confirmation: string, register: boolean) {
  if (!register) return ""
  if (!name.trim() || name.trim().length > 60) return "Enter a display name of 1 to 60 characters."
  if (password.length < 8) return "Use at least 8 characters."
  if (password !== confirmation) return "The passwords do not match."
  return ""
}

export function displayName(value: unknown) {
  return typeof value === "string" && value.trim() && value.trim().length <= 60
    ? value.trim() : "QA tester"
}

export function authMessage(code?: string) {
  switch (code) {
    case "email_not_confirmed": return "Confirm your email before signing in."
    case "invalid_credentials": return "Check your email and password."
    case "email_address_not_authorized": return "For this demo, use your project team email or configure custom SMTP."
    case "over_email_send_rate_limit":
    case "over_request_rate_limit": return "Too many requests. Please wait and try again."
    case "weak_password": return "Use a stronger password that meets your project settings."
    default: return "Could not complete the request. Check the details and your Supabase Auth settings."
  }
}
