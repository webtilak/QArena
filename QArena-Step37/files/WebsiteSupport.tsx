import { useState } from "react"
import { Mail, Copy } from "lucide-react"
import { publicSupportEmail } from "./publicSupport"
import "./website-support.css"

const address = (import.meta.env.VITE_SUPPORT_EMAIL || publicSupportEmail).trim()
const subject = "QArena website issue"
const body = [
  "Page where I noticed the issue:",
  "Device and browser:",
  "Steps to reproduce:",
  "What I expected:",
  "What happened instead:",
  "",
  "Please leave out passwords, login codes and other sensitive information.",
].join("\r\n")

export default function WebsiteSupport() {
  const [notice, setNotice] = useState("")
  if (!/^[a-z0-9._+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(address)) return null
  const href = "mailto:" + address + "?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(body)
  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(address)
      setNotice("Email address copied.")
    } catch {
      setNotice("Select the email address above and copy it manually.")
    }
  }
  return (
    <section id="support" aria-labelledby="support-heading" className="qa-support">
      <div className="qa-support-panel">
        <div className="qa-mail-icon" aria-hidden="true"><Mail size={30} /></div>
        <div>
          <h2 id="support-heading">Found a problem with QArena?</h2>
          <p>Tell us which page you were on and what went wrong. For bugs inside a practice challenge, use the report form in that lab.</p>
          <div className="qa-contact-line">
            <a href={href}>{address}</a>
            <button type="button" onClick={copyEmail} aria-label="Copy support email address"><Copy size={16} aria-hidden="true" />Copy</button>
          </div>
          <span role="status">{notice}</span>
        </div>
        <a href={href} className="qa-email-action">Email support <span aria-hidden="true">↗</span></a>
      </div>
    </section>
  )
}
