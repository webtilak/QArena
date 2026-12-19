import type { User } from "@supabase/supabase-js"

export function signInMethods(user:User){
  const metadata=user.app_metadata
  const linked=Array.isArray(metadata?.providers)?metadata.providers:[]
  const names=new Set<string>()
  for(const p of [metadata?.provider,...linked,...(user.identities??[]).map(i=>i.provider)]){
    if(typeof p==="string" && p)names.add(p)
  }
  return {
    password:!!user.email && names.has("email"),
    google:names.has("google"),
    label:[...names].map(p=>p==="email"?"Email":p.charAt(0).toUpperCase()+p.slice(1)).join(" · ")||"Unavailable"
  }
}

export function passwordIssue(current:string,next:string,confirm:string){
  if(!current)return "Enter your current password."
  if(next.length<8)return "Use at least 8 characters."
  if(next!==confirm)return "The new passwords do not match."
  if(current===next)return "Choose a different password."
  return ""
}

export function passwordMessage(code?:string){
  switch(code){
    case "weak_password":return "Choose a stronger password that meets the account requirements."
    case "same_password":return "Choose a different password."
    case "invalid_credentials":
    case "invalid_password":
    case "current_password_invalid":
    case "incorrect_current_password":return "Check your current password and try again."
    case "reauthentication_not_valid":
    case "otp_expired":return "That code is invalid or expired. Try again or request a new code."
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":return "Too many requests. Wait a few minutes before trying again."
    case "session_not_found":
    case "session_expired":return "Your session expired. Sign in again."
    default:return "Couldn’t update the password. Check your current password and connection."
  }
}
