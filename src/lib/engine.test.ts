import { describe, it, expect } from 'vitest';
import { parseStatement, parseDate, parseAmount } from './statement';
import { detectRecurring, summarise } from './detect';
import { identify } from './merchants';
import { sampleStatement } from './sample';

describe('parsing', () => {
  it('reads Indian date formats', () => {
    expect(parseDate('05/11/26')?.getMonth()).toBe(10);
    expect(parseDate('05-Nov-2026')?.getDate()).toBe(5);
    expect(parseDate('2026-11-05')?.getMonth()).toBe(10);
    expect(parseDate('5 Sept 2026')?.getMonth()).toBe(8);
    expect(parseDate('31/02/2026')).toBeNull();
  });

  it('reads amounts with lakhs commas, currency and Dr/Cr', () => {
    expect(parseAmount('1,23,456.50')).toBe(123456.5);
    expect(parseAmount('₹649.00')).toBe(649);
    expect(parseAmount('649.00 Dr')).toBe(-649);
    expect(parseAmount('(120.00)')).toBe(-120);
    expect(parseAmount('')).toBeNull();
  });

  it('finds the header after preamble rows and uses withdrawal/deposit columns', () => {
    const csv = 'My Bank\nPeriod,x\n\nDate,Narration,Withdrawal Amt.,Deposit Amt.\n01/10/26,NETFLIX,649.00,\n02/10/26,SALARY,,50000.00\n';
    const { txns } = parseStatement(csv);
    expect(txns).toHaveLength(2);
    expect(txns[0].amount).toBe(649);
    expect(txns[1].amount).toBe(-50000);
  });

  it('handles a single signed amount column', () => {
    const csv = 'Transaction Date,Description,Amount\n2026-10-01,Spotify,-119\n2026-10-02,Refund,50\n';
    const { txns } = parseStatement(csv);
    expect(txns.map(t => t.amount)).toEqual([119, -50]);
  });

  it('handles an amount plus Dr/Cr type column', () => {
    const csv = 'Txn Date;Remarks;Amount (INR);Dr / Cr\n01-10-2026;Netflix;649;DR\n02-10-2026;Salary;50000;CR\n';
    const { txns } = parseStatement(csv);
    expect(txns.map(t => t.amount)).toEqual([649, -50000]);
  });
});

describe('merchants', () => {
  it('recognises services through UPI and card noise', () => {
    expect(identify('ME DC SI 416021XXXXXX4821 NETFLIX.COM MUMBAI').name).toBe('Netflix');
    expect(identify('UPI-JIOHOTSTAR-NOVIDIGITAL@AXIS-UTIB0000001-123').name).toBe('JioHotstar');
    expect(identify('UPI-JIO PREPAID-JIO@SBI-SBIN0000001-1').name).toBe('Jio');
  });
  it('groups unknown merchants by cleaned name', () => {
    const a = identify('UPI-SHARMA GYM-sharmagym@okaxis-UTIB0000001-111111111111-UPI');
    const b = identify('UPI-SHARMA GYM-sharmagym@okaxis-UTIB0000001-999999999999-UPI');
    expect(a.key).toBe(b.key);
  });
});

describe('detection on the sample statement', () => {
  const today = new Date(2026, 11, 13);
  const { txns } = parseStatement(sampleStatement(today));
  const found = detectRecurring(txns);
  const by = (n: string) => found.find(f => f.name === n);

  it('finds the subscriptions with the right cadence', () => {
    expect(by('Netflix')?.cadence).toBe('monthly');
    expect(by('Spotify')?.cadence).toBe('monthly');
    expect(by('ChatGPT')?.cadence).toBe('monthly');
    expect(by('JioHotstar')?.cadence).toBe('quarterly');
    expect(by('Cult.fit')?.cadence).toBe('monthly');
  });

  it('flags the Spotify price rise and the stopped ZEE5', () => {
    expect(by('Spotify')?.priceChange).toEqual({ from: 119, to: 139 });
    expect(by('ZEE5')?.active).toBe(false);
  });

  it('separates commitments from subscriptions', () => {
    expect(by('SIP / mutual fund')?.isSubscription).toBe(false);
    expect(by('LIC')?.isSubscription).toBe(false);
  });

  it('shows a known service seen once without totalling it', () => {
    expect(by('Amazon Prime')?.cadence).toBe('unknown');
  });

  it('ignores everyday shopping and transfers', () => {
    const noise = ['Swiggy', 'Zomato', 'Bigbasket', 'Uber', 'Dmart', 'Blinkit', 'Amazon Pay', 'Indian Oil', 'Rahul', 'Anjali', 'Suresh', 'Mom'];
    const hits = found.filter(f => noise.some(n => f.name.toLowerCase().startsWith(n.toLowerCase())));
    expect(hits.map(h => h.name)).toEqual([]);
  });

  it('totals active subscriptions only', () => {
    const s = summarise(found, txns);
    const expected = 649 + 139 + 149 + by('ChatGPT')!.amount + 1299 + 349 + 75 + 299 / 3;
    expect(s.monthly).toBeCloseTo(expected, 0);
    expect(s.priceHikes).toBeGreaterThanOrEqual(1);
  });
});

describe('fixes from a real Axis statement (anonymised)', () => {
  const d = (m: number, day: number) => new Date(2026, m, day);

  it('reads the UPI payee, not the payee\'s bank (Crunchyroll via Airtel Payments Bank)', () => {
    expect(identify('UPI/P2M/900000000300/Crunchyro/AIRTEL PA/MANDATE//P2V/').name).toBe('Crunchyroll');
    expect(identify('UPI/P2M/900000000801/Euronet Services Indi/UPI/AXIS BANK').name).toBe('Euronet');
    expect(identify('UPI/P2M/900000000802/Google Pl/AXIS BANK/MandateE//P2V/').name).toBe('Google Play');
    // A gateway as payee: the merchant is further along the line.
    expect(identify('UPI/P2M/600000000001/Razorpay/UTIB/Netflix/').name).toBe('Netflix');
    // A real Airtel payee is still Airtel.
    expect(identify('UPI/P2M/600000000002/AIRTEL PREPAID/UPI/AXIS BANK').name).toBe('Airtel');
  });

  it('ignores ₹1–2 mandate checks', () => {
    const txns = [0, 1, 2, 3].map(m => ({ date: d(m, 5), description: 'UPI/P2M/1/Crunchyro/AIRTEL PA/MANDATE//P2V/', amount: 1 }));
    expect(detectRecurring(txns)).toEqual([]);
  });

  it('needs three charges from an unknown merchant unless the cycle is long', () => {
    const two = [d(3, 10), d(6, 10)].map(date => ({ date, description: 'UPI/P2M/1/STUDY CENTRE/UPI/SBI', amount: 1180 }));
    expect(detectRecurring(two)).toEqual([]);
    const yearly = [new Date(2025, 3, 10), d(3, 10)].map(date => ({ date, description: 'UPI/P2M/1/DOMAIN HOST/UPI/SBI', amount: 899 }));
    expect(detectRecurring(yearly).map(r => r.cadence)).toEqual(['yearly']);
  });

  it('splits several subscriptions billed through Google Play', () => {
    const gp = (date: Date, amount: number) => ({ date, description: 'UPI/P2M/1/Google Pl/AXIS BANK/MandateE//P2V/', amount });
    const txns = [
      ...[7, 8, 9, 10].map(m => gp(d(m, 10), 35)),
      ...[7, 8, 9, 10].map(m => gp(d(m, 22), 129)),
      gp(d(8, 3), 249), gp(d(8, 14), 249), gp(d(9, 1), 249) // one-off purchases
    ];
    const rec = detectRecurring(txns);
    expect(rec.map(r => [r.name, r.cadence]).sort()).toEqual([['Google Play · ₹129', 'monthly'], ['Google Play · ₹35', 'monthly']]);
  });
});

describe('hosting config', () => {
  it('Vercel and Cloudflare send the same security headers', async () => {
    const { readFileSync } = await import('node:fs');
    const cf = readFileSync(new URL('../../public/_headers', import.meta.url), 'utf8').split('/assets/*')[0];
    const vercel = JSON.parse(readFileSync(new URL('../../vercel.json', import.meta.url), 'utf8'));
    for (const { key, value } of vercel.headers[0].headers) expect(cf).toContain(`${key}: ${value}`);
    expect(vercel.headers[0].headers.find((h: { key: string }) => h.key === 'Content-Security-Policy').value).toContain("connect-src 'self'");
  });
});
