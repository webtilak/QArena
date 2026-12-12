import ChallengeLab from "../features/ChallengeLab"
import { registration } from "../features/labs"

const field = "mt-2 block w-full min-w-0 rounded-xl border border-white/15 bg-[#09090c] p-3 text-white focus:outline-violet-400"

export default function RegistrationChallenge() {
  return (
    <ChallengeLab lab={registration} title="Registration Form" category="Form testing"
      button="Test Registration" requirements={<>
        <li>Full name cannot be empty or only spaces.</li>
        <li>Email must contain @. Mobile must contain exactly 10 digits.</li>
        <li>Passwords must match and contain at least 8 characters.</li>
        <li>Enter a past birth date and choose a gender option.</li>
        <li>Accept the demo terms before registration.</li>
        <li>Valid data should succeed. No account is created.</li>
      </>}>
      <p className="text-sm text-violet-300">Start with the sample values. Reset restores them.</p>
      <div className="grid gap-4 text-sm sm:grid-cols-2">
        <label>Full name<input className={field} name="name" defaultValue="Sam Example"/></label>
        <label>Email<input className={field} name="email" defaultValue="sam@example.com"/></label>
        <label>Mobile<input className={field} name="phone" inputMode="numeric" defaultValue="0000000000"/></label>
        <label>Date of birth<input className={field} name="dob" type="date" defaultValue="2000-01-01"/></label>
        <label>Password<input className={field} type="password" autoComplete="new-password" name="password" defaultValue="Demo1234"/></label>
        <label>Confirm password<input className={field} type="password" autoComplete="new-password" name="confirm" defaultValue="Demo1234"/></label>
        <label>Gender<select className={field} name="gender" defaultValue="Prefer not to say">
          <option value="">Select an option</option>
          <option>Woman</option><option>Man</option><option>Non-binary</option><option>Prefer not to say</option>
        </select></label>
        <label className="flex items-center gap-2"><input type="checkbox" name="terms" defaultChecked className="size-4 accent-violet-500"/>I accept the demo terms</label>
      </div>
    </ChallengeLab>
  )
}
