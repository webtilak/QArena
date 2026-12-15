# QArena · Cart
Merge the files into frontend. Only src/features/ChallengeLab.tsx replaces a Step 8 file. Preserve any custom edits first. Keep labs.ts and all existing pages.

In src/App.tsx add the import and route in their respective sections.

    import CartChallenge from "@/pages/CartChallenge"

    <Route path="/challenges/cart" element={<CartChallenge />} />

In src/data/challenges.ts change available to true on the E-commerce Cart entry. Keep eight bugs and 250 XP.

Run node verify-cart.mjs with Node 24, then npm run build and npm run dev. Open the cart from Challenges. The script contains spoilers.

Check that one notebook costs ₹155 including demo tax and delivery. Try changing one condition at a time. Test checkout freezes the observation for the report. Editing quantities or coupon requires another checkout. Reset clears the cart, keeping confirmed reports. The simulator shows one intentional issue at a time. Use fictional data only.

Scoring uses 30 per unique case plus 10 on completion. Earlier labs keep 20 per case and their existing storage keys. Report validation compares the selected rule with the simulated run. Free text, severity and priority are for practice.
