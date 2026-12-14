# Dripcheck

Find every subscription quietly draining your account. Drop in a bank statement
(CSV) and Dripcheck finds recurring charges — Netflix, UPI AutoPay mandates, card
auto-debits, price hikes — and shows how to stop them. Built for Indian banks.
Runs entirely on your device: no bank login, nothing uploaded.

```bash
npm install
npm run dev     # open the printed URL, click "Try a sample"
npm test
npm run build   # static site in dist/, installable as a PWA
```

Android: `npx cap add android` once (needs Android Studio), then `npm run android`.

See `CLAUDE.md` for architecture and roadmap.
