# Launch Test Checklist — Manual QA

For the intern doing pre-launch manual testing. **Target launch: 2 days from 2026-06-29.**

Setup:
```bash
git pull origin main
cd shelfsnap
npm install            # picks up the new sharp devDep + thumbnail script
npm run dev            # predev auto-runs the thumbnail builder once
```

Open http://localhost:3000.

---

## P0 — must work or we don't launch

These are the user journeys money flows through. If any of them break, stop and escalate.

### 1. Sign up + sign in
- [ ] Sign up with a new email (use a real address — Supabase sends a confirm email)
- [ ] Click the confirmation link, land on the app
- [ ] Sign out, sign back in
- [ ] Try Google sign-in too (separate browser profile)

### 2. Templates browse
- [ ] `/templates` page loads in **under 2 seconds** with images visible (not grey skeletons)
- [ ] Open Network tab in DevTools, hard-refresh (Ctrl+Shift+R), confirm template card images are `~20-30 KB .webp` files, not multi-MB `.png`
- [ ] Scroll to the bottom — more templates load automatically
- [ ] Search box filters templates instantly
- [ ] Click a template card — opens the editor in <2 seconds

### 3. Editor — open and edit a template
- [ ] Canvas fits the viewport when you open it (no need to manually zoom out)
- [ ] You can scroll the canvas vertically to see the product grid below the hero
- [ ] Hero image is sharp, products render with prices
- [ ] Change a price on one product — saves locally, doesn't lose other state
- [ ] Click Save — status changes to "Saved" (or "Saved locally" if you're offline)

### 4. Editor — change colors
- [ ] Open the Colors panel
- [ ] Color picker should be a **compact swatch panel**, not a giant Chrome eyedropper reticle
- [ ] Change "Footer background color" to yellow — footer text should auto-flip to dark
- [ ] Change "Footer background color" to dark blue — footer text should auto-flip to white
- [ ] Manually change "Footer text color" to red — should stay red even if you change bg afterward
- [ ] Change "Grid color" to a different shade — grid background updates
- [ ] Click the reset/restore button — colors snap back to template defaults

### 5. Editor — export a flyer
- [ ] Export panel → Download PNG. File downloads in <10 seconds.
- [ ] Open the PNG — no watermark for paid users, watermark visible for free/trial users
- [ ] Try WhatsApp / Print export buttons

### 6. Basket
- [ ] Go to `/baskets`, click "New Basket"
- [ ] Add 5+ products
- [ ] **Try to leave WITHOUT naming the basket** — a dialog opens with an inline "Basket name" input field (you should be able to type into it). Type a name, click "Save and leave" — should save and navigate.
- [ ] Create another basket, name it, save normally
- [ ] Edit the saved basket, change a price, save again
- [ ] Delete a basket

### 7. Billing / plans
- [ ] `/billing` shows Free / Growth / Pro plans with correct prices
- [ ] Free plan limits visible (1 template/month, 1 watermarked export/month)
- [ ] Pro yearly highlighted as "best value"
- [ ] "Upgrade via WhatsApp" CTA works (opens wa.me/...)

---

## P1 — should work, log issue if broken

### 8. Language switcher
- [ ] Editor language toggle: English / हिन्दी / मराठी
- [ ] Marathi templates show in the browse list when मराठी is selected
- [ ] Marathi flyer exports correctly with Devanagari text rendered

### 9. AI Lab (Pro feature)
- [ ] `/ai-lab` is gated for Free users (shows upgrade CTA)
- [ ] For a Pro account: enter a prompt, generate a flyer
- [ ] Daily generation cap is enforced (try 11 quick generations on a fresh trial)

### 10. Inventory + product lookup
- [ ] `/inventory` — upload a CSV of products
- [ ] In the editor, "Add product" → search the inventory — your CSV items appear
- [ ] Product lookup also shows ImageBank suggestions

### 11. My Flyers
- [ ] `/flyers` lists all your saved flyers
- [ ] Click one — opens in editor with all state restored (zones, products, palette)
- [ ] Delete a flyer — disappears from the list

### 12. Screenshot guard (deterrent)
- [ ] On `/studio/*` and `/flyers` previews, the page resists right-click "Save image as…"
- [ ] Selection of canvas elements is blocked

---

## Browser matrix
Test the **P0 checklist** in each:
- [ ] Chrome desktop (Windows)
- [ ] Edge desktop (Windows)
- [ ] Chrome on Android
- [ ] Safari on iPhone (at minimum, sign-up + browse templates + open a flyer)

---

## Bugs to log
For any failure, create a GitHub issue with:
1. Browser + OS
2. URL where it happened
3. What you did (steps)
4. What you expected
5. What actually happened
6. Screenshot or screen recording
7. DevTools console errors (if any)

---

## What's intentionally NOT in this release

Document these so users / support don't get surprised:
- **Razorpay payments**: still off; upgrades go via manual WhatsApp + SQL flow
- **Some Supabase-hosted templates may not have hero images in the bucket yet**: their cards fall back to the original URL chain; not blocking
- **Footer secondary-color extraction from hero**: still uses family-default secondary, not the hero's actual contrasting color (Codex prompt drafted in `docs/codex-prompt-footer-default-color.md`, not yet implemented)

---

## Emergency rollback

If something breaks badly at launch:
1. On GitHub, find commit `baf94e7 Add subscription access control...` (the commit before today's stack landed)
2. `git revert <merge-commit-sha-of-this-PR>` and push
3. Or in Vercel: redeploy the previous green build via the dashboard

Quicker triage path: many issues are pre-launch state in localStorage. Tell the user to clear site data (DevTools → Application → Clear storage) and reload before assuming the code is broken.
