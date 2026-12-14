# Handoff: continue building Dripcheck

You're picking up a project started in a Claude chat. The code is in this folder
(`~/Projects/dripcheck`). Read `CLAUDE.md` first: it has the research, the
architecture, the design rules and the roadmap.

## Where things stand
- Working v0.1: React + TypeScript + Vite web app, installable PWA, Capacitor config
  for Android (the Android platform has not been added yet).
- The user drops in a bank statement CSV; everything runs on the device. The app finds
  recurring charges (monthly, quarterly, yearly…), totals the spend, lists renewals due
  in the next 30 days, flags price rises, keeps EMIs/SIPs/insurance apart, and explains
  how to cancel each charge (UPI AutoPay, card mandate, NACH, Apple, Google Play).
- 13 vitest tests pass and `npm run build` succeeds. Desktop and phone layouts were checked.
- Not a git repo yet.

## Do this first
1. `git init`, then make a first commit.
2. `npm install`, then `npm test` and `npm run build` to confirm everything still passes
   on this machine.
3. Run `npm run dev` and tell me the URL so I can try the sample.

## Then work through the roadmap in CLAUDE.md, in order
1. **Real statements:** ask me for my exported CSVs, fix any parsing gaps, and add
   *anonymised* fixtures and tests. Never commit real names or account numbers.
2. **Excel import** (.xls/.xlsx) using SheetJS from its official CDN tarball.
3. **PDF import** with pdfjs-dist, including password-protected bank e-statements
   (add a password prompt).
4. **Android app:** `npx cap add android`, add icons, add a share target, and test on my
   phone. Check that Android Studio and JDK 17 are installed first.
5. **Renewal reminders:** local notifications on Android, an .ics export on web.
6. **Deploy the web version** to Cloudflare Pages, Netlify or Vercel, with a privacy page.

## Rules
- Privacy is the product: no analytics, no network calls, no uploading statement data.
- Keep the existing design (aluminium, black and orange; Geist font). It must work at
  360px wide.
- Run the tests and the build before you say something is done. Add a test for every
  parser or detection bug you fix.
- Ask me before adding a server, paid services or anything that changes the privacy promise.
