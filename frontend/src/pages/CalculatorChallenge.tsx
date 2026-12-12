import ChallengeLab from "../features/ChallengeLab"
import { calculator } from "../features/calculator"

const input = "mt-2 w-full rounded-xl border border-white/15 bg-black/40 p-3 text-center font-mono text-2xl text-white focus:outline-violet-400"

export default function CalculatorChallenge() {
  return (
    <ChallengeLab lab={calculator} title="Calculator" category="Logic testing"
      button="Calculate" requirements={<>
        <li>Enter two whole numbers from −999 to 999. Reject empty fields and decimal inputs.</li>
        <li>Apply the selected operation in order, keeping the correct sign.</li>
        <li>Show division results rounded to four decimal places when needed. Division by zero must show an error.</li>
        <li>Include the expression and correct result in your reproduction steps.</li>
      </>}>
      <div className="grid grid-cols-2 gap-4">
        <label className="min-w-0 text-sm">First number
          <input name="left" type="text" className={input} defaultValue="12" />
        </label>
        <label className="min-w-0 text-sm">Second number
          <input name="right" type="text" className={input} defaultValue="3" />
        </label>
      </div>
      <fieldset>
        <legend className="mb-2 text-sm">Operation</legend>
        <div className="grid grid-cols-4 gap-2">
          {[["+", "Add"], ["−", "Subtract"], ["×", "Multiply"], ["÷", "Divide"]].map(([sign, label]) => (
            <label key={sign} className="cursor-pointer">
              <input className="peer sr-only" type="radio" name="operation"
                value={sign} defaultChecked={sign === "+"} aria-label={label}/>
              <span aria-hidden="true" className="block rounded-xl border border-white/15 py-2 text-center text-2xl peer-checked:border-violet-400 peer-checked:bg-violet-500/25 peer-focus-visible:ring-2 peer-focus-visible:ring-white">
                {sign}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <p className="text-sm text-zinc-400">Predict the answer before you calculate. Reset restores 12 + 3.</p>
    </ChallengeLab>
  )
}
