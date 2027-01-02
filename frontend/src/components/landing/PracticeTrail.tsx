import { useEffect, useRef, useState } from "react"
import { Link } from "react-router-dom"
import inspect from "../../assets/arena/inspect.webp"
import report from "../../assets/arena/report.webp"
import award from "../../assets/arena/award.webp"
import { followSteps } from "./journey"
import "./trail.css"

export default function PracticeTrail() {
  const trail = useRef<HTMLElement>(null)
  const [answer, setAnswer] = useState(0)
  useEffect(() => {
    if (trail.current) return followSteps(trail.current)
    return undefined
  }, [])
  return (
    <section className="qa-trail" id="how-it-works" ref={trail} aria-labelledby="trail-title">
      <div className="trail-heading">
        <p>How it works</p>
        <h2 id="trail-title">From first test to <span>first bug.</span></h2>
      </div>
      <div className="trail-grid">
        <div className="trail-scene" aria-hidden="true">
          <div className="trail-halo" />
          <div className="trail-wheel"><i /><i /></div>
          <div className="trail-models">
            <img src={inspect} width="640" height="640" alt="" loading="lazy" />
            <img src={report} width="640" height="640" alt="" loading="lazy" />
            <img src={award} width="640" height="640" alt="" loading="lazy" />
          </div>
          <div className="trail-spark"><i /><i /></div>
        </div>
        <div className="trail-list">
          <div className="trail-step">
            <img src={inspect} width="640" height="640" alt="" loading="lazy" />
            <small>01 / Test</small>
            <h3>Can you spot the bug?</h3>
            <p>A cart shows two tickets at ₹150 each. There are no fees or discounts. The total shown is ₹250.</p>
            <div className="trail-try">
              <strong>What should the total be?</strong>
              <div className="trail-options">
                {[250, 300, 350].map(value => (
                  <button key={value} type="button" aria-pressed={answer === value}
                    onClick={() => setAnswer(value)}>₹{value}</button>
                ))}
              </div>
              <div role="status">{answer === 300 ? "Correct. The cart is ₹50 short." : answer ? "Try multiplying the ticket price by two." : "Practice example · No XP awarded"}</div>
            </div>
          </div>
          <div className="trail-step">
            <img src={report} width="640" height="640" alt="" loading="lazy" />
            <small>02 / Report</small>
            <h3>Make it easy to reproduce.</h3>
            <p>Give the next tester the exact steps, then compare what you expected with what you saw.</p>
            <div className="trail-note">
              <strong>Cart total is too low for two tickets</strong>
              <p>Add one ₹150 ticket. Change the quantity to 2. Check the total.</p>
              <div><span>Expected <b>₹300</b></span><span>Actual <b>₹250</b></span></div>
            </div>
          </div>
          <div className="trail-step">
            <img src={award} width="640" height="640" alt="" loading="lazy" />
            <small>03 / Progress</small>
            <h3>Earn XP for your findings.</h3>
            <p>Choose a lab and submit a report. Each new confirmed bug earns XP. Sign in to save your progress across devices.</p>
            <Link to="/challenges/cart">Try the cart challenge <span aria-hidden="true">→</span></Link>
          </div>
        </div>
      </div>
    </section>
  )
}
