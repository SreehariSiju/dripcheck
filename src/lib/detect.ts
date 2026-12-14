import type { Txn } from './statement';
import { identify, type Category } from './merchants';

export type Cadence = 'weekly' | 'monthly' | 'quarterly' | 'half-yearly' | 'yearly';

export interface Recurring {
  id: string;
  name: string;
  category: Category;
  cadence: Cadence | 'unknown';
  amount: number;          // latest charge
  monthly: number;         // normalised monthly cost (0 when cadence unknown)
  yearly: number;
  charges: { date: Date; amount: number; description: string }[];
  last: Date;
  next: Date | null;
  active: boolean;         // still charging as of the statement's last date
  priceChange: { from: number; to: number } | null;
  confidence: 'high' | 'medium' | 'low';
  isSubscription: boolean; // false for EMIs, SIPs, insurance
  via?: 'apple' | 'google';
}

const CADENCES: { c: Cadence; days: number; min: number; max: number; perMonth: number }[] = [
  { c: 'weekly', days: 7, min: 5, max: 9, perMonth: 52 / 12 },
  { c: 'monthly', days: 30.44, min: 25, max: 36, perMonth: 1 },
  { c: 'quarterly', days: 91.3, min: 80, max: 100, perMonth: 1 / 3 },
  { c: 'half-yearly', days: 182.6, min: 168, max: 196, perMonth: 1 / 6 },
  { c: 'yearly', days: 365.25, min: 340, max: 390, perMonth: 1 / 12 }
];

const DAY = 86400000;
const days = (a: Date, b: Date) => Math.round((b.getTime() - a.getTime()) / DAY);
const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const round = (n: number) => Math.round(n * 100) / 100;

/** Split one merchant's charges into groups of similar amounts (within 15%). */
function clusterByAmount(txns: Txn[]): Txn[][] {
  const sorted = [...txns].sort((a, b) => a.amount - b.amount);
  const groups: Txn[][] = [];
  for (const t of sorted) {
    const g = groups[groups.length - 1];
    if (g && t.amount <= median(g.map(x => x.amount)) * 1.15) g.push(t);
    else groups.push([t]);
  }
  return groups.map(g => g.sort((a, b) => a.date.getTime() - b.date.getTime()));
}

function fitCadence(charges: Txn[]) {
  const gaps = charges.slice(1).map((t, i) => days(charges[i].date, t.date)).filter(g => g > 0);
  if (!gaps.length) return null;
  const med = median(gaps);
  const cad = CADENCES.find(c => med >= c.min && med <= c.max);
  if (!cad) return null;
  // A skipped cycle (gap of ~2 periods) still counts, at half weight.
  const score = gaps.reduce((s, g) => {
    if (g >= cad.min && g <= cad.max) return s + 1;
    if (g >= cad.min * 2 && g <= cad.max * 2) return s + 0.5;
    return s;
  }, 0) / gaps.length;
  return { cad, score, gaps };
}

export function detectRecurring(txns: Txn[]): Recurring[] {
  // ₹1–2 debits are mandate checks (often refunded), not charges.
  const debits = txns.filter(t => t.amount > 2);
  if (!debits.length) return [];
  const end = txns.reduce((m, t) => (t.date > m ? t.date : m), txns[0].date);

  const byMerchant = new Map<string, { name: string; known?: ReturnType<typeof identify>['known']; txns: Txn[] }>();
  for (const t of debits) {
    const id = identify(t.description);
    const g = byMerchant.get(id.key) ?? { name: id.name, known: id.known, txns: [] };
    g.txns.push(t);
    byMerchant.set(id.key, g);
  }

  const out: Recurring[] = [];
  for (const [key, g] of byMerchant) {
    const known = g.known;
    const isSub = known ? known.subscription !== false : true;
    type Pick = { charges: Txn[]; fit: NonNullable<ReturnType<typeof fitCadence>> };
    let best: Pick | null = null;
    // Apple and Google Play bill many different subscriptions under one name:
    // every steady amount there is its own subscription.
    const store: Pick[] = [];

    const clusters = clusterByAmount(g.txns);
    const candidates = [...clusters];
    // A price change splits a subscription into two amount clusters that follow
    // each other in time: try them joined.
    const byStart = [...clusters].sort((a, b) => a[0].date.getTime() - b[0].date.getTime());
    for (let i = 1; i < byStart.length; i++) {
      const a = byStart[i - 1], b = byStart[i];
      if (a[a.length - 1].date < b[0].date) candidates.push([...a, ...b]);
    }
    if (known) candidates.push([...g.txns].sort((a, b) => a.date.getTime() - b.date.getTime()));

    for (const cluster of candidates) {
      if (cluster.length < 2) continue;
      const fit = fitCadence(cluster);
      if (!fit) continue;
      const amounts = cluster.map(c => c.amount);
      const spread = (Math.max(...amounts) - Math.min(...amounts)) / median(amounts);
      // Unknown merchants must look like a real plan: near-identical amounts, a
      // steady rhythm, and not just a slice of lots of everyday spending there.
      const share = cluster.length / g.txns.length;
      const stepped = cluster.length > 2 && new Set(amounts.map(a => Math.round(a))).size <= 3;
      const ok = known
        ? (cluster.length >= 3 && fit.score >= 0.6) || (cluster.length === 2 && fit.score === 1)
        : fit.score >= 0.75 && share >= 0.5 &&
          (spread <= 0.05 || stepped) &&
          // Two charges are enough only for long cycles; for shorter ones it is too thin.
          (cluster.length >= 3 || (spread <= 0.02 && fit.cad.days > 150));
      if (ok && known?.via && clusters.includes(cluster)) store.push({ charges: cluster, fit });
      if (ok && (!best || cluster.length > best.charges.length)) best = { charges: cluster, fit };
    }

    const picks = known?.via && store.length > 1 ? store : best ? [best] : [];
    for (const { charges, fit } of picks) {
      const last = charges[charges.length - 1];
      const first = charges[0];
      const amount = last.amount;
      const monthly = round(amount * fit.cad.perMonth);
      const next = new Date(last.date.getTime() + fit.cad.days * DAY);
      const active = days(last.date, end) <= fit.cad.max * 1.25;
      const prev = charges.length > 1 ? charges[charges.length - 2].amount : amount;
      const changed = Math.abs(amount - prev) / prev > 0.03;
      const confidence: Recurring['confidence'] =
        charges.length >= 3 && fit.score >= 0.8 ? 'high' : known ? 'high' : 'medium';
      const many = picks.length > 1;
      out.push({
        id: many ? `${key}:${Math.round(charges[0].amount)}` : key,
        name: many ? `${g.name} · ₹${Math.round(median(charges.map(c => c.amount)))}` : g.name,
        category: known?.category ?? 'Other',
        cadence: fit.cad.c,
        amount,
        monthly,
        yearly: round(monthly * 12),
        charges: charges.map(c => ({ date: c.date, amount: c.amount, description: c.description })),
        last: last.date,
        next: active ? next : null,
        active,
        priceChange: changed ? { from: prev, to: amount } : first.amount !== amount && Math.abs(amount - first.amount) / first.amount > 0.03 ? { from: first.amount, to: amount } : null,
        confidence,
        isSubscription: isSub,
        via: known?.via
      });
    }
    if (!picks.length && known && isSub) {
      // A known service seen once: probably yearly or newly started. Shown, not totalled.
      const last = g.txns[g.txns.length - 1];
      out.push({
        id: key,
        name: g.name,
        category: known.category,
        cadence: 'unknown',
        amount: last.amount,
        monthly: 0,
        yearly: 0,
        charges: g.txns.map(c => ({ date: c.date, amount: c.amount, description: c.description })),
        last: last.date,
        next: null,
        active: true,
        priceChange: null,
        confidence: 'low',
        isSubscription: true,
        via: known.via
      });
    }
  }

  return out.sort((a, b) => Number(b.active) - Number(a.active) || b.yearly - a.yearly || b.amount - a.amount);
}

export interface Summary {
  monthly: number;
  yearly: number;
  activeSubs: number;
  priceHikes: number;
  commitments: number; // EMIs, SIPs, insurance
  from: Date | null;
  to: Date | null;
}

export function summarise(items: Recurring[], txns: Txn[]): Summary {
  const subs = items.filter(i => i.active && i.isSubscription && i.cadence !== 'unknown');
  const monthly = round(subs.reduce((s, i) => s + i.monthly, 0));
  return {
    monthly,
    yearly: round(monthly * 12),
    activeSubs: subs.length,
    priceHikes: items.filter(i => i.priceChange && i.priceChange.to > i.priceChange.from).length,
    commitments: items.filter(i => i.active && !i.isSubscription).length,
    from: txns[0]?.date ?? null,
    to: txns[txns.length - 1]?.date ?? null
  };
}
