import type { Recurring } from './detect';

export interface CancelStep { title: string; body: string }

/** Plain-language steps for stopping a charge, based on how it is being paid. */
export function cancelSteps(item: Recurring): CancelStep[] {
  const d = item.charges.map(c => c.description.toLowerCase()).join(' ');
  const steps: CancelStep[] = [];

  if (item.via === 'apple' || /apple\.com|itunes/.test(d)) {
    steps.push({ title: 'Billed through Apple', body: 'On your iPhone: Settings → tap your name → Subscriptions. Every App Store subscription is listed there with a Cancel button.' });
  }
  if (item.via === 'google' || /google\s*play/.test(d)) {
    steps.push({ title: 'Billed through Google Play', body: 'Open the Play Store → tap your profile picture → Payments & subscriptions → Subscriptions, then pick the one to cancel.' });
  }
  if (/upi/.test(d)) {
    steps.push({ title: 'UPI AutoPay', body: 'Open the UPI app you approved it in (GPay, PhonePe, Paytm, BHIM or your bank app) and look for AutoPay or Mandates. You can pause or cancel it there in a few taps.' });
  }
  if (/\bsi\b|standing|e-?mandate|\bme dc\b/.test(d)) {
    steps.push({ title: 'Card standing instruction', body: "Cancel inside the service's account settings first. Most banks also list card e-mandates in netbanking or the bank's app under Cards, where you can remove them." });
  }
  if (/nach|\bach\b|ecs/.test(d)) {
    steps.push({ title: 'NACH / bank mandate', body: 'Ask the company to stop the mandate. Your bank can also cancel a NACH mandate from netbanking or the branch.' });
  }
  if (!item.isSubscription) {
    steps.unshift({ title: 'This is a commitment', body: 'EMIs, SIPs and insurance premiums are recurring on purpose. Stopping one early can carry penalties or end your cover, so check with the provider first.' });
  }
  if (!steps.length || item.isSubscription) {
    steps.push({ title: 'Cancel with the service', body: `Sign in to ${item.name} and look for Account, Membership or Billing. Cancelling there stops the next charge; you usually keep access until the paid period ends.` });
  }
  return steps;
}

export function searchLink(name: string): string {
  return 'https://www.google.com/search?q=' + encodeURIComponent(`how to cancel ${name} subscription India`);
}
