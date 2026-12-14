// After the web build: offer the Android app for download from the website.
// (Not part of `npm run build:app`, so the APK is never packed inside itself.)
import { copyFileSync, existsSync } from 'node:fs';
const src = new URL('../releases/dripcheck.apk', import.meta.url);
if (existsSync(src)) {
  copyFileSync(src, new URL('../dist/dripcheck.apk', import.meta.url));
  console.log('copied releases/dripcheck.apk → dist/dripcheck.apk');
}
