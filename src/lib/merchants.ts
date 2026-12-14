// Cleans raw bank narrations into a merchant key and display name,
// and recognises well-known subscription services.

export type Category =
  | 'Streaming' | 'Music' | 'Software' | 'AI tools' | 'Cloud storage' | 'Food delivery'
  | 'Shopping' | 'Fitness' | 'Telecom' | 'News' | 'Insurance' | 'Investments' | 'Loan / EMI'
  | 'Utilities' | 'App store' | 'Other';

export interface Known {
  name: string;
  category: Category;
  match: RegExp;
  /** Most people manage this one through an app store rather than the service itself. */
  via?: 'apple' | 'google';
  subscription?: boolean; // false for EMIs, SIPs, insurance: recurring but not "cancel to save"
}

export const KNOWN: Known[] = [
  { name: 'Netflix', category: 'Streaming', match: /netflix/ },
  { name: 'Amazon Prime', category: 'Streaming', match: /amazon\s*prime|primevideo|prime\s*video|amzn\s*prime/ },
  { name: 'JioHotstar', category: 'Streaming', match: /hotstar|jiocinema|jio\s*cinema|novi\s*digital|star\s*india/ },
  { name: 'SonyLIV', category: 'Streaming', match: /sony\s*liv|sonyliv|culver\s*max/ },
  { name: 'ZEE5', category: 'Streaming', match: /zee5|zee\s*5/ },
  { name: 'YouTube Premium', category: 'Streaming', match: /youtube|yt\s*premium|google\s*youtube/ },
  { name: 'Disney+', category: 'Streaming', match: /disney\s*plus|disneyplus/ },
  { name: 'Crunchyroll', category: 'Streaming', match: /crunchy\s*r/ },
  { name: 'Spotify', category: 'Music', match: /spotify/ },
  { name: 'Apple', category: 'App store', match: /apple\.com|apple\s*services|itunes|apple\s*media/, via: 'apple' },
  { name: 'Google Play', category: 'App store', match: /google\s*play|google\s*pl\b|play\s*store|googleplay|google\s*\*/, via: 'google' },
  { name: 'Google One', category: 'Cloud storage', match: /google\s*one|google\s*storage/ },
  { name: 'iCloud', category: 'Cloud storage', match: /icloud/, via: 'apple' },
  { name: 'Microsoft 365', category: 'Software', match: /microsoft|msft|office\s*365|xbox/ },
  { name: 'Adobe', category: 'Software', match: /adobe/ },
  { name: 'Canva', category: 'Software', match: /canva/ },
  { name: 'Notion', category: 'Software', match: /notion/ },
  { name: 'Dropbox', category: 'Cloud storage', match: /dropbox/ },
  { name: 'LinkedIn Premium', category: 'Software', match: /linkedin/ },
  { name: 'ChatGPT', category: 'AI tools', match: /openai|chatgpt/ },
  { name: 'Claude', category: 'AI tools', match: /anthropic|claude\.ai/ },
  { name: 'Perplexity', category: 'AI tools', match: /perplexity/ },
  { name: 'GitHub', category: 'Software', match: /github/ },
  { name: 'Swiggy One', category: 'Food delivery', match: /swiggy\s*one|swiggyone/ },
  { name: 'Zomato Gold', category: 'Food delivery', match: /zomato\s*gold|zomatogold/ },
  { name: 'Flipkart VIP', category: 'Shopping', match: /flipkart\s*(vip|plus)/ },
  { name: 'Cult.fit', category: 'Fitness', match: /cult\.?fit|curefit/ },
  { name: 'Audible', category: 'Music', match: /audible/ },
  { name: 'Kindle Unlimited', category: 'Shopping', match: /kindle/ },
  { name: 'Jio', category: 'Telecom', match: /\bjio\b|reliance\s*jio|jio\s*prepaid|jiofiber/ },
  { name: 'Airtel', category: 'Telecom', match: /airtel/ },
  { name: 'Vi', category: 'Telecom', match: /vodafone|\bvi\s*(prepaid|postpaid)|vodafone\s*idea/ },
  { name: 'ACT Fibernet', category: 'Telecom', match: /act\s*fibernet|atria\s*convergence/ },
  { name: 'Tata Play', category: 'Telecom', match: /tata\s*(play|sky)/ },
  { name: 'Times Prime', category: 'News', match: /times\s*prime/ },
  { name: 'The Hindu', category: 'News', match: /the\s*hindu|thehindu/ },
  { name: 'LIC', category: 'Insurance', match: /\blic\b|life\s*insurance\s*corp/, subscription: false },
  { name: 'Insurance premium', category: 'Insurance', match: /insurance|policybazaar|hdfc\s*life|icici\s*pru|max\s*life|star\s*health|care\s*health|acko|digit\s*insur/, subscription: false },
  { name: 'SIP / mutual fund', category: 'Investments', match: /\bsip\b|mutual\s*fund|groww|zerodha|bse\s*star|nse\s*mf|indian\s*clearing|iccl|cams|kfintech|kfin/, subscription: false },
  { name: 'Loan EMI', category: 'Loan / EMI', match: /\bemi\b|loan|bajaj\s*fin|home\s*credit|finance\s*ltd/, subscription: false }
];

const NOISE = [
  /\b(upi|imps|neft|rtgs|nach|ach|ecs|pos|ecom|vps|ipay|mb|ib|inb|bil|onl|dr|cr|txn|ref|tran|purchase|payment|paid|to|from|via|by|at|on|for|the|and|of|in)\b/g,
  /\b(si|mandate|autopay|auto\s*pay|recurring|standing\s*instruction|e-?mandate)\b/g,
  /\b(pvt|private|ltd|limited|llp|inc|llc|india|indi|technologies|technology|tech|digital|services|service|solutions|online|retail|com|www|in|co)\b/g,
  /\b(hdfc|icici|sbi|axis|kotak|yes|idfc|pnb|bob|canara|indusind|federal|rbl|paytm|ybl|okaxis|okhdfcbank|okicici|oksbi|ibl|axl|apl|razorpay|rzp|payu|cashfree|billdesk|ccavenue|cc\s*avenue|juspay|pg)\b/g
];

/** Merchant key used for grouping: lowercase words, no ids, no payment-rail noise. */
export function cleanNarration(raw: string): string {
  let s = raw.toLowerCase();
  s = s.replace(/[\w.-]+@[\w.-]+/g, m => m.split('@')[0]); // UPI handles: netflix@icici -> netflix
  s = s.replace(/[^a-z0-9.+ ]+/g, ' ');
  s = s.replace(/\b[a-z]*\d[a-z0-9]*\b/g, ' '); // anything with digits: refs, card numbers, dates
  s = s.replace(/\bx{2,}\w*\b/g, ' ');
  for (const re of NOISE) s = s.replace(re, ' ');
  s = s.replace(/\.(com|in|net|co)\b/g, ' ').replace(/\./g, ' ');
  return s.replace(/\s+/g, ' ').trim();
}

/**
 * The payee field of a slash-separated UPI narration, e.g. Axis and SBI:
 * UPI/P2M/<ref>/<payee>/<note or payee's bank>/... The fields after the payee
 * name the payee's bank (AIRTEL PAYMENTS BANK), which must not be read as the merchant.
 */
export function upiPayee(raw: string): string | null {
  const m = raw.match(/^\s*UPI\/(?:P2[MA]|DR|CR)\/\d+\/([^/]+)\//i);
  return m && m[1].trim() ? m[1].trim() : null;
}

const GATEWAY = /razorpay|rzp|payu|cashfree|billdesk|ccavenue|juspay|paytm|phonepe|bharatpe/i;

export function identify(raw: string): { key: string; name: string; known?: Known } {
  const low = raw.toLowerCase();
  const payee = upiPayee(raw);
  // A payment gateway as payee says nothing about the merchant: look at the whole line.
  const target = payee && !GATEWAY.test(payee) ? payee.toLowerCase() : low;
  const known = KNOWN.find(k => k.match.test(target));
  if (known) return { key: 'k:' + known.name, name: known.name, known };
  const cleaned = cleanNarration(target === low ? raw : payee!);
  const words = cleaned.split(' ').filter(w => w.length > 1).slice(0, 3);
  const key = words.join(' ') || low.slice(0, 20);
  const name = words.length ? words.map(w => w[0].toUpperCase() + w.slice(1)).join(' ') : raw.slice(0, 24);
  return { key, name };
}
