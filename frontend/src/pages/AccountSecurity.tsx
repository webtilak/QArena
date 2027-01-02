import DeviceHelp from "./DeviceHelp"
import { Authenticator, VerifiedApps } from "./Authenticator"
import { useRef, useState, type SyntheticEvent } from "react"
import { supabase } from "../lib/supabase"
import { useAccount } from "../features/useAccount"
import { passwordIssue, passwordMessage, signInMethods } from "../features/securitySettings"

type Props={busy:boolean;setBusy:(value:boolean)=>void;setDirty:(value:boolean)=>void}
export default function AccountSecurity({busy,setBusy,setDirty}:Props){
  const user=useAccount()
  const [open,show]=useState(false)
  const [codeNeeded,requireCode]=useState(false)
  const [notice,tell]=useState("")
  const [success,done]=useState(false)
  const locked=useRef(false)
  if(!user)return null
  const methods=signInMethods(user)
  const owner=user.id
  function reset(){
    show(false)
    requireCode(false)
    setDirty(false)
    tell("")
  }
  async function requestCode(){
    if(!supabase)return
    const {error}=await supabase.auth.reauthenticate()
    requireCode(true)
    tell(error?"Couldn’t send the verification code. Wait a moment and try again.":"Enter the verification code sent to your account, then submit again.")
  }
  async function change(form:HTMLFormElement,resend=false){
    if(!supabase||locked.current||busy||!methods.password)return
    const values=new FormData(form)
    const value=(name:string)=>String(values.get(name)??"")
    const current=value("current"),next=value("next"),nonce=value("nonce").trim()
    if(!resend){
      const issue=passwordIssue(current,next,value("confirm"))
      if(issue)return tell(issue)
      if(codeNeeded&&!nonce)return tell("Enter the verification code.")
    }
    locked.current=true
    setBusy(true)
    tell("")
    try{
      const session=await supabase.auth.getUser()
      const member=session.data.user
      if(session.error||!member||member.id!==owner||!signInMethods(member).password){
        tell("Sign in again before changing your password.")
        return
      }
      if(resend){await requestCode();return}
      const {data,error}=await supabase.auth.updateUser({
        current_password:current,password:next,...(codeNeeded?{nonce}:{})
      })
      if(error?.code==="reauthentication_needed"){await requestCode();return}
      if(error){
        if(error.code==="reauthentication_not_valid")requireCode(true)
        tell(passwordMessage(error.code))
        return
      }
      if(data.user?.id!==owner){tell("Couldn’t confirm the change. Sign in again.");return}
      form.reset()
      reset()
      done(true)
    }catch{tell("Unable to confirm the request. Check your connection and try again.")}
    finally{locked.current=false;setBusy(false)}
  }
  function submit(e:SyntheticEvent<HTMLFormElement>){
    e.preventDefault()
    void change(e.currentTarget)
  }
  return <section className="qs-card qs-security">
    <h2>Account &amp; security</h2>
    <dl>
      <div><dt>Registered email</dt><dd>{user.email||"Unavailable"}</dd></div>
      <div><dt>Sign-in methods</dt><dd>{methods.label}</dd></div>
    </dl>
    <h3>Two-step verification</h3>
    <p>Use a code from a verified authenticator app when you sign in.</p>
    <VerifiedApps user={user}/>
    {!open && <Authenticator user={user} backup/>}
    {!open && <DeviceHelp key={user.id} user={user} setBusy={setBusy}/>}
    <h3>Password</h3>
    {methods.google&&<p>Your Google password is managed in <a href="https://myaccount.google.com/security" target="_blank" rel="noopener noreferrer">Google Account security ↗</a>.</p>}
    {!methods.password&&!methods.google&&<p>Manage your password with your sign-in provider.</p>}
    {methods.password&&!open&&<button type="button" className="qs-primary" disabled={busy} onClick={()=>{done(false);show(true)}}>Change password</button>}
    {success&&<p role="status">Password updated.</p>}
    {methods.password&&open&&<form onSubmit={submit} onInput={()=>{setDirty(true);tell("")}}>
      <p>Choose a unique password with at least 8 characters.</p>
      <input type="hidden" name="username" autoComplete="username" value={user.email??""}/>
      <fieldset disabled={busy}>
        <label>Current password<input required name="current" type="password" autoComplete="current-password"/></label>
        <label>New password<input required minLength={8} name="next" type="password" autoComplete="new-password"/></label>
        <label>Confirm new password<input required minLength={8} name="confirm" type="password" autoComplete="new-password"/></label>
        {codeNeeded&&<div>
          <label>Verification code<input required name="nonce" autoComplete="one-time-code" inputMode="numeric"/></label>
          <button type="button" className="qs-link" onClick={e=>{const form=e.currentTarget.form;if(form)void change(form,true)}}>Send a new code</button>
        </div>}
        <div className="qs-actions">
          <button className="qs-primary">{busy?"Please wait…":"Update password"}</button>
          <button className="qs-secondary" type="button" onClick={reset}>Cancel</button>
        </div>
      </fieldset>
      {notice&&<p role="status">{notice}</p>}
    </form>}
  </section>
}
