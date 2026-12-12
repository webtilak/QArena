import ChallengeLab from "../features/ChallengeLab"
import { login } from "../features/labs"

const field = "mt-2 block w-full rounded-xl border border-white/15 bg-[#09090c] p-3 text-white focus:outline-violet-400"

export default function LoginChallenge() {
  return (
    <ChallengeLab lab={login} title="Login Validation" category="Functional testing"
      button="Test Login" requirements={<>
            <li>Both fields are required. Identify each missing field correctly.</li>
            <li>Email must include @. Password must have at least 8 characters.</li>
            <li>Only the demo pair below should succeed.</li>
      </>}>
          <div className="rounded-xl bg-violet-500/10 p-4 text-sm leading-7">
            <strong className="text-violet-300">Demo credentials</strong>
            <p>tester@example.com</p><p>Demo1234</p>
          </div>
          <label className="block">Email<input className={field} name="email" type="text"/></label>
          <label className="block">Password<input className={field} name="password" type="password" autoComplete="new-password"/></label>
    </ChallengeLab>
  )
}
