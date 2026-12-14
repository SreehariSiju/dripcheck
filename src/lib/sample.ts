// Builds a realistic sample statement (HDFC-style CSV) ending today, so the
// demo always shows upcoming renewals. All names and numbers are made up.

function rng(seed: number) {
  return () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
}

const fmt = (d: Date) =>
  `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getFullYear()).slice(2)}`;

export function sampleStatement(today = new Date()): string {
  const r = rng(42);
  const start = new Date(today.getFullYear(), today.getMonth() - 7, today.getDate());
  const rows: [Date, string, number, number][] = [];
  const monthly = (day: number, desc: string, amt: number | ((i: number) => number), until = 99, from = 0) => {
    for (let i = from; i < 8 && i < until; i++) {
      const d = new Date(start.getFullYear(), start.getMonth() + i, day);
      if (d > start && d <= today) rows.push([d, desc, typeof amt === 'function' ? amt(i) : amt, 0]);
    }
  };
  const ref = () => String(Math.floor(r() * 1e12)).padStart(12, '0');

  monthly(3, 'ME DC SI 416021XXXXXX4821 NETFLIX.COM MUMBAI', 649);
  monthly(9, 'POS 416021XXXXXX4821 SPOTIFY INDIA', i => (i < 4 ? 119 : 139));
  monthly(14, 'ME DC SI 416021XXXXXX4821 GOOGLE YOUTUBEPREMIUM', 149);
  monthly(21, 'ME DC SI 416021XXXXXX4821 OPENAI *CHATGPT SUBSCR', i => 1999 + Math.round(r() * 40));
  monthly(5, `UPI-CULTFIT-CUREFIT@ICICI-ICIC0000001-${ref()}-MANDATE`, 1299);
  monthly(1, 'ACH D- TP ACH ICCL-MF SIP 7741203', 5000);
  monthly(11, `UPI-JIO PREPAID-JIO@SBI-SBIN0000001-${ref()}-RECHARGE`, 349);
  monthly(17, 'ME DC SI 416021XXXXXX4821 ZEE5 SUBSCRIPTION', 99, 4);
  monthly(25, 'POS 416021XXXXXX4821 APPLE.COM/BILL', 75);
  for (const m of [1, 4, 7]) {
    const d = new Date(start.getFullYear(), start.getMonth() + m, 12);
    if (d <= today) rows.push([d, `UPI-JIOHOTSTAR-NOVIDIGITAL@AXIS-UTIB0000001-${ref()}-AUTOPAY`, 299, 0]);
  }
  for (const m of [2, 5]) {
    const d = new Date(start.getFullYear(), start.getMonth() + m, 28);
    if (d <= today) rows.push([d, 'NACH DR LIC OF INDIA PREMIUM 88120', 4250, 0]);
  }
  rows.push([new Date(start.getFullYear(), start.getMonth() + 3, 8), 'POS 416021XXXXXX4821 AMAZON PRIME MEMBERSHIP', 1499, 0]);

  // Everyday spending and income: noise the detector must ignore.
  const shops = ['SWIGGY', 'ZOMATO', 'BIGBASKET', 'UBER INDIA', 'DMART', 'BLINKIT', 'AMAZON PAY', 'INDIAN OIL'];
  const people = ['RAHUL K', 'ANJALI M', 'SURESH P', 'MOM'];
  for (let d = new Date(start); d <= today; d = new Date(d.getTime() + 86400000)) {
    if (d.getDate() === 1) rows.push([new Date(d), 'NEFT CR-ACME DESIGN LABS PVT LTD-SALARY', 0, 85000]);
    if (r() < 0.55) {
      const s = shops[Math.floor(r() * shops.length)];
      rows.push([new Date(d), `UPI-${s}-${s.replace(/\s/g, '').toLowerCase()}@ybl-YESB0000001-${ref()}-PAYMENT`, Math.round(80 + r() * 1400), 0]);
    }
    if (r() < 0.08) {
      const p = people[Math.floor(r() * people.length)];
      rows.push([new Date(d), `UPI-${p}-${p.split(' ')[0].toLowerCase()}@okaxis-UTIB0000001-${ref()}-UPI`, Math.round(200 + r() * 3000), 0]);
    }
  }

  rows.sort((a, b) => a[0].getTime() - b[0].getTime());
  let bal = 64210.55;
  const lines = rows.map(([d, desc, w, dep]) => {
    bal += dep - w;
    const amt = (n: number) => (n ? n.toFixed(2) : '');
    return [fmt(d), `"${desc}"`, ref().slice(0, 10), fmt(d), amt(w), amt(dep), bal.toFixed(2)].join(',');
  });
  return [
    'SAMPLE BANK LTD',
    'Account statement — sample data',
    `Statement period,${fmt(start)} to ${fmt(today)}`,
    '',
    'Date,Narration,Chq./Ref.No.,Value Dt,Withdrawal Amt.,Deposit Amt.,Closing Balance',
    ...lines
  ].join('\n');
}
