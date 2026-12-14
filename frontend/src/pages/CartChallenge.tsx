import { useState } from "react"
import ChallengeLab from "../features/ChallengeLab"
import { cart, checkout, money, products, rewards } from "../features/cart"

const empty = () => products.map(() => 0)
const control = "min-w-9 rounded-lg border border-white/15 px-2 py-1 hover:bg-violet-500/20 disabled:opacity-30"

export default function CartChallenge() {
  const [qty, setQty] = useState(empty)
  const [coupon, setCoupon] = useState("")
  const bill = checkout(qty, coupon)
  function change(index: number, delta: number) {
    setQty(old => old.map((n,i) => i === index ? Math.min(9, Math.max(0, n + delta)) : n))
  }

  return (
    <ChallengeLab lab={cart} title="E-commerce Cart" category="Checkout testing"
      difficulty="Medium" {...rewards} button="Test checkout"
      resetCart={() => { setQty(empty()); setCoupon("") }}
      requirements={<>
        <li>Checkout must reject an empty cart or more than 5 units of any one product. Use up to 9 units to test the limit.</li>
        <li>Subtotal equals the sum of each unit price multiplied by its quantity.</li>
        <li>SAVE10 gives 10% off goods. OLD20 has expired. Reject expired and unknown codes. Codes ignore case.</li>
        <li>Apply 5% simulated GST to goods after the discount. Delivery is tax-free.</li>
        <li>Charge ₹50 once per order. Delivery is free for a subtotal of ₹1,000 or more before discounts.</li>
        <li>Test checkout captures the current bill. No orders or payments are created.</li>
        <li>Each unique report earns 30 XP. Finish all eight for a 10 XP bonus.</li>
      </>}>
      <p className="text-xs uppercase tracking-widest text-violet-300">Desk shop · Practice cart</p>
      {products.map((p,i) => {
        const n = qty[i] ?? 0
        return <div key={p.name} className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
          <input type="hidden" name={"qty"+i} value={n}/>
          <div><strong>{p.name}</strong><p className="text-sm text-zinc-400">₹{p.price} each</p></div>
          <div className="flex items-center gap-2">
            {n === 0 ? <button type="button" className={control} onClick={() => change(i,1)} aria-label={"Add "+p.name}>+ Add</button> : <>
              <button type="button" className={control} onClick={() => change(i,-1)} aria-label={"Decrease "+p.name}>−</button>
              <span className="tabular-nums">{n}</span>
              <button type="button" className={control} disabled={n===9} onClick={() => change(i,1)} aria-label={"Increase "+p.name}>+</button>
              <button type="button" className="text-xs text-rose-300" onClick={() => change(i,-n)} aria-label={"Remove "+p.name}>Remove</button>
            </>}
          </div>
        </div>
      })}
      <label className="block text-sm">Coupon · applied automatically
        <input className="mt-2 w-full rounded-xl border border-white/15 bg-black/30 p-3" name="coupon" maxLength={20}
          placeholder="Optional code" value={coupon} onChange={e => setCoupon(e.target.value)}/>
      </label>
      <div className="space-y-2 rounded-xl bg-violet-500/10 p-4 text-sm tabular-nums">
        {Object.entries({Subtotal:bill.subtotal, Discount:-bill.discount, "Demo GST":bill.tax, Delivery:bill.delivery}).map(([label,value]) =>
          <div key={label} className="flex justify-between text-zinc-300"><span>{label}</span><span>{money(value)}</span></div>)}
        <div className="flex justify-between border-t border-white/15 pt-2 text-lg font-bold"><span>Total</span><span>{money(bill.total)}</span></div>
      </div>
    </ChallengeLab>
  )
}
