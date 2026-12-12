# QArena Part 9
Requires the Part 8 ChallengeLab and labs.ts files. Copy the contents of this folder into frontend, merging src with the existing folder. No existing source files need to be replaced.

Add to src/App.tsx alongside the other imports

    import CalculatorChallenge from "@/pages/CalculatorChallenge"

Inside Routes add

    <Route path="/challenges/calculator" element={<CalculatorChallenge />} />

In src/data/challenges.ts set available to true on the Calculator entry only. Leave Login and Registration enabled.

From frontend run node verify-calculator.mjs with Node 24, then npm run build and npm run dev. The verification file contains the answers. Try the demo first if you want to discover them yourself.

Start with 12 + 3. Reset should restore that expression and clear the observation. Compare results to your own calculations. Each distinct confirmed defect earns 20 local XP. Check that repeat submissions give no extra points and that the two earlier challenges retain their scores in the same browser profile and origin.
