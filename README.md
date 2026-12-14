<div align="center">

<img src="public/icon.svg" alt="" width="72" height="72" />

# Dripcheck

**Find every subscription quietly draining your account.**

Drop in a bank statement (PDF or CSV). Dripcheck finds the recurring charges (Netflix, UPI AutoPay
mandates, card auto-debits, phone recharges, price hikes) and shows you how to stop
the ones you don't use. It's built for Indian banks, and your statement never leaves
your device.

![Version](https://img.shields.io/badge/version-1.0.0-ff4f00)
![Tests](https://img.shields.io/badge/tests-22%20passing-111214)
![PWA](https://img.shields.io/badge/PWA-installable-111214)
![Privacy](https://img.shields.io/badge/data-stays%20on%20device-111214)

### [🌐 Open the website](https://dripcheck-app.pages.dev) &nbsp;·&nbsp; [📱 Download the Android app](releases/dripcheck.apk) &nbsp;·&nbsp; [☕ Buy me a coffee](https://buymeacoffee.com/sreeharisiju)

</div>

## Get Dripcheck

Dripcheck comes as a **website** and an **Android app**. Both do the same thing, both are
free, and neither sends your statement anywhere.

| | How to get it | Good for |
|---|---|---|
| 🌐 **Website** | Open **https://dripcheck-app.pages.dev** in any browser | Any phone or computer, iPhone included. Use *Add to Home screen* to keep it like an app; it works offline after the first visit. |
| 📱 **Android app** | Download [`releases/dripcheck.apk`](releases/dripcheck.apk) (about 4 MB), or tap **Download for Android** on the website | Sharing a statement straight from Gmail or Files (**Share → Dripcheck**). The app asks for **no permissions, not even internet access**. |

**Installing the Android app:** open the downloaded `dripcheck.apk`. Android will ask you to
allow installing apps from your browser or Files app; allow it once, then tap **Install**.
Future versions install over the top and keep your settings.

## How Dripcheck works

1. **You give it a statement.** Download your bank statement (PDF or CSV, ideally the last
   6–12 months) from netbanking, then open it in Dripcheck. Locked PDF e-statements work too:
   Dripcheck asks for the password and only uses it to open the file on your device.
2. **It reads every transaction on your device.** For a PDF, it reads the text of each page and
   rebuilds the table of dates, descriptions and amounts. It then cleans up each description:
   `UPI/P2M/…/Crunchyro/AIRTEL PA/MANDATE` becomes **Crunchyroll**, and
   `ME DC SI 4160…NETFLIX.COM` becomes **Netflix**.
3. **It looks for a rhythm.** Charges to the same merchant are grouped by amount and checked for
   a steady cycle: weekly, monthly, quarterly, half-yearly or yearly. A ₹119 charge every month
   is a subscription; three different amounts at a supermarket are not. It also spots price
   rises (₹119 → ₹129) and subscriptions that have stopped.
4. **It shows you the cost and how to stop it.** You see the yearly total, what renews in the
   next 30 days, and for each subscription how to cancel it, based on how you pay: UPI AutoPay
   (in GPay/PhonePe/Paytm), card standing instruction, NACH mandate, Apple or Google Play.
   EMIs, SIPs and insurance are listed separately and kept out of the total.

Nothing is uploaded at any step: there is no server, no account and no bank login. Close the
page and the data is gone.

<p align="center">
  <img src="docs/screenshots/desktop-landing.png" alt="Dripcheck landing page with a drop zone for a bank statement" width="100%" />
</p>

---

## Why

Subscriptions are designed to be forgotten. A ₹129 charge here and a ₹649 renewal there
add up to thousands of rupees a year, spread across UPI AutoPay, card mandates and app
stores, so no single screen ever shows the total.

Apps that track this for you mostly link to US banks and need your bank login. Dripcheck
takes a different approach:

- **India-first.** It reads Indian bank statement formats, UPI / NACH / card e-mandate
  narrations, ₹ amounts with lakh commas, and Indian services such as JioHotstar, SonyLIV,
  ZEE5, Swiggy One, Cult.fit, and Jio or Airtel recharges.
- **Private by design.** No bank login, no account, no upload. Everything runs in your
  browser or on your phone.

## What it does

| | |
|---|---|
| 🔁 **Finds recurring charges** | Weekly, monthly, quarterly, half-yearly and yearly, including services it has never heard of (if they repeat on a steady rhythm). |
| 💸 **Totals the real cost** | Yearly and monthly spend on active subscriptions, with a spend bar showing where the money goes. |
| 📅 **Shows what's coming** | Renewals due in the next 30 days, with the expected date and amount. |
| 📈 **Flags price rises** | "Spotify ₹119 → ₹139": catches quiet price hikes on the same subscription. |
| 🧾 **Keeps commitments apart** | EMIs, SIPs and insurance premiums are listed separately and are left out of the subscription total. |
| ✂️ **Explains how to cancel** | Step-by-step instructions based on how you're paying: UPI AutoPay, card standing instruction, NACH mandate, Apple or Google Play. |
| 🧮 **Shows what you'd save** | Mark the rows you want to cancel and see your yearly saving add up. |
| 📤 **Exports** | Copy a plain-text summary, or export the list as CSV. |

<table>
  <tr>
    <td width="68%"><img src="docs/screenshots/desktop-results.png" alt="Results: ₹57,320 a year across 8 subscriptions, renewals in the next 30 days, and a Spotify price rise" /></td>
    <td width="32%"><img src="docs/screenshots/phone-results.png" alt="The same results on a 360px-wide phone screen" /></td>
  </tr>
  <tr>
    <td align="center"><sub>Results on desktop (sample data)</sub></td>
    <td align="center"><sub>Same screen on a 360px phone</sub></td>
  </tr>
</table>

## How to use it

1. **Download a statement.** In your bank's netbanking or app, open *Account statement*,
   pick the **last 6–12 months** and download it as **PDF** or **CSV**. Password-protected
   e-statements are fine: Dripcheck asks for the password and only uses it to open the file.
2. **Drop it in.** Open Dripcheck and drag the file onto the drop zone, or tap
   **Choose file**. You can add several files (for example, one per account or one per
   quarter), and they are merged.
3. **Decide what stays.** Review the total, the upcoming renewals and the price rises.
   Tap **Cancel** on anything you don't use to see how to stop it and how much you'd save.

Don't have a statement handy? Click **Try a sample** to explore with made-up data.

> **Tip:** more months give better results. A yearly renewal only shows up if the
> statement covers at least two of its charges.

### Supported files

| Format | Status |
|---|---|
| PDF e-statements, including password-protected ones (tested on Axis Bank) | ✅ Supported |
| CSV / TSV / TXT exports (HDFC-style and most Indian banks) | ✅ Supported |
| Excel (.xls / .xlsx) | 🛠️ Planned. For now, save as CSV first |
| Scanned (image-only) PDFs | ❌ Not supported: there is no text to read |

For PDFs, Dripcheck reads the text with [pdf.js](https://mozilla.github.io/pdf.js/) and
rebuilds the table from where each piece of text sits on the page. It handles narrations
that wrap above the date (Axis) or below it (HDFC). The CSV parser then skips the bank's preamble to find the header row, works out which columns
hold the date, narration, withdrawal, deposit, amount and Dr/Cr, and understands
`dd/mm/yy`, `dd-MMM-yyyy` and ISO dates, lakh-style commas and `Dr`/`Cr` suffixes.

## Privacy

Privacy is the product, not a feature.

- Your statement is read **in your browser / on your phone**. It is never uploaded.
- Fonts and libraries ship with the app, and a strict Content-Security-Policy stops the page
  from contacting any other site. See [`privacy.html`](privacy.html).
- There is **no server, no account, no bank login and no analytics**.
- After the first visit, the app works **fully offline** (it is a PWA with a precached
  service worker).
- Cancel instructions link to a web search rather than to made-up "cancel" URLs.

## Run it locally

You need [Node.js](https://nodejs.org/) 18 or newer.

```bash
git clone https://github.com/SreehariSiju/dripcheck.git
cd dripcheck
npm install
npm run dev        # open the printed URL and click "Try a sample"
```

| Command | What it does |
|---|---|
| `npm run dev` | Start the local dev server |
| `npm test` | Run the detection and parsing tests (Vitest) |
| `npm run build` | Type-check and build the static site into `dist/`, including the PWA service worker |
| `npm run preview` | Serve the production build locally |
| `npm run android` | Build, sync and open the Android project in Android Studio |

### Android

Dripcheck wraps the same web code as an Android app with [Capacitor](https://capacitorjs.com/).
The app asks for **no permissions, not even internet access**. People can share a statement
from email or Files straight into it (**Share → Dripcheck**) or use *Open with → Dripcheck*.

You need JDK 17 and the Android SDK (Android Studio installs both).

```bash
npm run apk       # signed release build → releases/dripcheck.apk (needs the signing key, below)
npm run android   # or open the project in Android Studio
cd android && ./gradlew assembleDebug   # a debug build, no key needed
```

**Signing key.** Release builds are signed with `android/dripcheck-release.jks`, described by
`android/keystore.properties`. Both are git-ignored and must never be committed. Keep a backup:
every future update has to be signed with the same key, or Android won't install it over the old
version. After `npm run apk`, commit `releases/dripcheck.apk`; the website build
(`npm run build`) copies it to `/dripcheck.apk` for download.

App icons and splash screens come from `assets/` (`npx @capacitor/assets generate --android`).
The share target lives in `android/app/src/main/java/app/dripcheck/ShareTargetPlugin.java`
and `src/lib/share-target.ts`.

### Buy me a coffee

Set your username in `src/config.ts` (`COFFEE_USERNAME`). Until then the coffee buttons are
hidden. It is a plain link, not the Buy Me a Coffee widget, so the app still loads nothing
from other sites.

### Deploy the web app

`npm run build` produces a plain static site in `dist/`: no backend is needed. It includes
`privacy.html` and a `_headers` file with a strict Content-Security-Policy
(`connect-src 'self'`), so the browser itself blocks any request to another site.
Cloudflare Pages and Netlify both apply `_headers` automatically.

**Live at https://dripcheck-app.pages.dev** on **Cloudflare Pages** (free, works with a
private repo). The project is connected to this repo with these settings:

| Setting | Value |
|---|---|
| Framework preset | None |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Environment variable | `NODE_VERSION` = `22` |

In Cloudflare's newer dashboard, *Create application* makes a Worker instead (with a
`…workers.dev` address). Pages is at
`dash.cloudflare.com/<account id>/workers-and-pages/create/pages`.
**Vercel** works too: import the repo and `vercel.json` sets the build and the same security
headers (a test keeps the two in sync).

Every push to `main` then redeploys the site.

## How it works

```
PDF ─► pdf.ts ─┐
               ├─► statement.ts ─► merchants.ts ─► detect.ts ─► App.tsx
CSV ───────────┘    parse rows       clean narration   group, cluster    readout, renewals,
                    & columns        → merchant        & fit cadence     price rises, cancel steps
```

| File | Role |
|---|---|
| `src/lib/pdf.ts` | PDF → CSV. Groups positioned text into lines and rows, finds the header and money columns, and skips balances, totals and footers. pdf.js is loaded only when a PDF is opened. |
| `src/lib/statement.ts` | CSV → transactions. Finds the header row and columns, and parses Indian dates and amounts. |
| `src/lib/merchants.ts` | Turns raw narrations (`ME DC SI 416021XXXXXX4821 NETFLIX.COM MUMBAI`) into a merchant, and recognises well-known services. For `UPI/P2M/<ref>/<payee>/…` narrations it reads the payee, not the payee's bank. |
| `src/lib/detect.ts` | Groups charges by merchant, clusters similar amounts (±15%, which also catches price changes) and fits a cadence. Unknown merchants need near-identical amounts and a steady rhythm, so shopping and transfers stay out. Apple and Google Play can hold several subscriptions each; ₹1–2 mandate checks are ignored. |
| `src/lib/cancel.ts` | Picks the cancel steps that match the payment rail. |
| `src/lib/sample.ts` | A deterministic, made-up sample statement for the demo and the tests. |
| `src/App.tsx`, `src/styles.css` | The whole UI. Light and dark themes; works down to 360px wide. |

Built with React, TypeScript, Vite, pdf.js, vite-plugin-pwa, Capacitor and Vitest.

The PDF tests use made-up statements in `src/lib/fixtures/` that copy real bank layouts.
Rebuild them with `python3 scripts/make-pdf-fixtures.py` (needs `reportlab`).

## Roadmap

- [x] CSV import, recurring-charge detection, renewals, price rises, cancel guides
- [x] Installable PWA that works offline
- [x] PDF import, including password-protected e-statements
- [x] Tested against a real Axis Bank statement
- [ ] More real (anonymised) statements: HDFC, SBI, ICICI, Kotak
- [ ] Excel (.xls/.xlsx) import
- [x] Android app with "Share → Dripcheck" from email or files (needs a real-phone test)
- [ ] Signed release build and Play Store listing
- [ ] Renewal reminders (notifications on Android, `.ics` calendar export on web)
- [x] Privacy page, strict CSP, fonts bundled (no third-party requests)
- [ ] Public web release

## Contributing

Bug reports are very welcome, especially *"my bank's statement didn't parse"*.
Please **never attach a real statement**. Instead, describe the bank and the column
headers, or share a few rows with the names, account numbers and UPI IDs replaced.

When fixing a parsing or detection bug, add a test for it in `src/lib/engine.test.ts`,
and run `npm test && npm run build` before opening a pull request.

## Disclaimer

Dripcheck is not financial advice. Check with the provider before stopping an EMI, SIP
or insurance premium, as stopping early can carry penalties or end your cover.
