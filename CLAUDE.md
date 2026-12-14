# Dripcheck — project brief for Claude Code

## What this is
Dripcheck finds forgotten subscriptions and auto-debits in a bank statement.
The user drops in a CSV statement; everything runs **on the device** (no server,
no bank login, nothing uploaded). It ships as:
- a **web app / installable PWA** (deploy `dist/` to any static host), and
- an **Android app** via Capacitor (same code, wrapped).

Owner: Sreehari (also built a dental SLA printer app). Solo builder, India-based.

## Why this idea (research summary, Dec 2026)
- Forgotten subscriptions are one of the most-complained-about personal finance
  problems on Reddit (r/personalfinance), and finance is the category where people
  most often say they'd pay.
- About 7% of Reddit "I wish there was an app" posts ask for offline or
  privacy-first tools.
- The market is crowded (SubFind, Subcut, Subkept, SubSub, Subscription Killer…),
  mostly US-focused. Bank-linked trackers like Rocket Money don't work with Indian
  banks. **Our angle: India-first** — Indian bank CSV formats, UPI AutoPay / NACH /
  card e-mandate narrations, ₹ and lakh formatting, Indian services (JioHotstar,
  SonyLIV, ZEE5, Swiggy One, Cult.fit, Jio/Airtel recharges), and EMIs / SIPs /
  insurance kept apart from subscriptions.

## Commands
```bash
npm install
npm run dev       # local dev server
npm test          # vitest: engine tests (run after every engine change)
npm run build     # type-check + production build to dist/ (includes PWA service worker)
npm run preview   # serve the built app
npm run android   # build + sync + open Android Studio (after `npx cap add android`)
```

## Architecture
```
src/lib/pdf.ts        PDF → CSV text (then parseStatement). Positioned text → lines → rows
                      grouped by vertical gaps (Axis: narration wraps above the date;
                      HDFC: below). Header gives money columns; balances, totals, footers
                      skipped. PdfPasswordError for locked files. pdfjs-browser.ts lazy-loads
                      pdf.js + its worker (precached by the PWA, no CDN).
src/lib/fixtures/     Made-up PDFs copying real layouts; rebuild: python3 scripts/make-pdf-fixtures.py
src/lib/statement.ts  CSV → Txn[]. Finds the header row after bank preamble, detects
                      columns (Date / Narration / Withdrawal / Deposit / Amount / Dr-Cr),
                      parses dd/mm/yy, dd-MMM-yyyy, ISO dates, lakh commas, Dr/Cr suffixes.
                      Convention: Txn.amount > 0 = money OUT.
src/lib/merchants.ts  Narration → merchant key + name. KNOWN list of services (regex),
                      `subscription: false` for EMI/SIP/insurance. cleanNarration() strips
                      UPI handles, refs, card numbers, bank/gateway names.
src/lib/detect.ts     Groups by merchant, clusters by amount (±15%), also tries joined
                      clusters (price changes) → fits cadence (weekly…yearly) → Recurring[].
                      Unknown merchants need near-identical amounts, steady rhythm and
                      ≥50% of that merchant's charges, to keep shopping/transfers out.
                      summarise() totals ACTIVE subscriptions only.
src/lib/cancel.ts     How-to-stop steps chosen from the payment rail (UPI AutoPay, card SI,
                      NACH, Apple, Google Play). Never invent cancel URLs; we link a search.
src/lib/sample.ts     Deterministic sample HDFC-style statement ending today (demo + tests).
src/App.tsx           Whole UI: landing (drop zone, sample), results (readout, spend scale,
                      next-30-days, price hikes, rows with Cancel toggle and details).
src/styles.css        Design tokens at top. Light/dark via light-dark().
```

## Design rules (keep consistent)
- "Precision instrument" look: aluminium `#e9eaec` ground, black ink, one orange
  accent `#ff4f00`; night `#141517`. Font: Geist (+ Geist Mono for numbers).
- Big numbers first (yearly spend), then the spend scale, then lists.
- Works at 360px wide; 44px tap targets; respects prefers-reduced-motion.
- Copy is plain and calm. No dark patterns, no fake urgency, no invented stats or reviews.
- Privacy promise is the product: **never add analytics, network calls or uploads
  of statement data.** If a feature needs a server, discuss with the owner first.

## Roadmap (do in order unless the owner says otherwise)
0. **Done (Dec 2026):** PDF import with password prompt, checked on the owner's real Axis
   statement (568/568 rows, totals match). Real-data fixes: UPI payee field used as the
   merchant (not the payee's bank), Crunchyroll, Google Play per-amount subscriptions,
   ₹1–2 mandate checks ignored, unknown merchants need ≥3 charges unless cycle > 150 days.
   Also done: Geist bundled via @fontsource (no Google Fonts), privacy.html (second Vite
   entry), public/_headers with strict CSP (connect-src 'self'), also used by `npm run preview`.
   Also done: Buy me a coffee (src/config.ts, hidden until COFFEE_USERNAME is set; plain link).
   Android platform added: icons/splash from assets/, ShareTargetPlugin.java (SEND,
   SEND_MULTIPLE, VIEW for pdf/csv) + src/lib/share-target.ts, INTERNET permission removed,
   allowBackup=false. Debug APK builds with JDK 17 + SDK 34 (`cd android && ./gradlew assembleDebug`).
   NOT yet tested on a real phone (no KVM in the cloud container).
   v1.0.0: new logo (₹ coin with a drop; public/icon.svg, assets/ → Android icons), coffee button
   in the top bar, "Use it on your phone" section with APK download. Signed release APK in
   releases/dripcheck.apk (`npm run apk`; key in android/*.jks + keystore.properties, git-ignored,
   owner keeps the backup). `npm run build` copies the APK into dist/; `npm run build:app` doesn't.
   Live: https://dripcheck-app.pages.dev (Cloudflare Pages, builds from main; old Workers deleted).
   vercel.json kept as an alternative host (headers kept in sync with public/_headers by a test).
1. **Real statements.** Ask the owner for his own exported CSVs (HDFC/SBI/ICICI/Axis/
   Kotak). Fix parsing gaps. Save *anonymised* fixtures under `src/lib/fixtures/` with
   tests. Never commit real account numbers or names.
2. **Excel import** (.xls/.xlsx) — most Indian banks default to it. Use SheetJS
   (install from the official CDN tarball, the npm `xlsx` package is outdated); convert
   the first sheet to CSV text and reuse parseStatement.
3. **PDF import** with pdfjs-dist text extraction, including **password-protected PDFs**
   (Indian banks lock e-statements with DOB/PAN-based passwords — add a password prompt).
   Rebuild rows from text positions.
4. **Android app**: `npx cap add android` (needs Android Studio + JDK 17), app icons
   via `@capacitor/assets`, Android share-target so users can "Share → Dripcheck" a
   statement from their email/files app. Test on a real phone.
5. **Renewal reminders**: `@capacitor/local-notifications` on Android; `.ics` calendar
   export on web.
6. **Deploy web** (DONE: dripcheck-app.pages.dev). Later: a custom domain,
   Open Graph image, and a short privacy page that explains the on-device promise.
7. **Monetisation** (after real users like it): free core; one-time Pro unlock
   (~₹199) for PDF/Excel import, reminders and multiple accounts. Google Play Billing
   on Android.
8. **Launch**: r/personalfinanceindia, r/IndiaInvestments (read rules first), Product
   Hunt, Indie Hackers. Show the sample demo; lead with "nothing leaves your phone".

## Working agreements
- Run `npm test` and `npm run build` before saying a change is done.
- Add a test for every parser/detector bug fixed.
- Keep the app fully usable offline (PWA precache).
