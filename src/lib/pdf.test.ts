import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import { extractPages, pagesToCSV, PdfPasswordError, type PdfItem } from './pdf';
import { parseStatement } from './statement';
import { detectRecurring } from './detect';

// Made-up statements copying real bank layouts. Rebuild: python3 scripts/make-pdf-fixtures.py
const fixture = (name: string) => new Uint8Array(readFileSync(new URL(`./fixtures/${name}`, import.meta.url)));
const load = async (name: string, password?: string) => pagesToCSV(await extractPages(pdfjs, fixture(name), password));
const totals = (csv: string) => {
  const { txns } = parseStatement(csv);
  const out = txns.filter(t => t.amount > 0).reduce((s, t) => s + t.amount, 0);
  const inn = txns.filter(t => t.amount < 0).reduce((s, t) => s - t.amount, 0);
  return { count: txns.length, out: Math.round(out * 100) / 100, in: Math.round(inn * 100) / 100, txns };
};
// 66 transactions, ₹10,359 out and ₹2,00,001 in (see scripts/make-pdf-fixtures.py).
const EXPECTED = { count: 66, out: 10359, in: 200001 };

describe('PDF statements', () => {
  it('reads an Axis-style PDF: narration wraps above the date, header on page 1 only', async () => {
    const csv = (await load('axis-style.pdf'))!;
    const t = totals(csv);
    expect({ count: t.count, out: t.out, in: t.in }).toEqual(EXPECTED);
    const first = t.txns[0];
    expect(first.description).toBe('UPI/P2M/900000000100/Crunchyro/AIRTEL PA/MANDATE//P2V/');
    expect(first.amount).toBe(1);
    // A line cut mid-word is joined without a space.
    expect(t.txns.some(x => x.description === 'UPI/P2A/900000000200/Razorpay/UTIB/Crunchyr/')).toBe(true);
    // Opening balance, totals and footer text are not transactions.
    expect(t.txns.some(x => /opening|closing|legend|pur-pos/i.test(x.description))).toBe(false);
  });

  it('reads an HDFC-style PDF: date on the first line, narration continues below', async () => {
    const csv = (await load('hdfc-style-locked.pdf', 'TEST1234'))!;
    const t = totals(csv);
    expect({ count: t.count, out: t.out, in: t.in }).toEqual(EXPECTED);
    const salary = t.txns.find(x => x.amount === -25000)!;
    // Continuation line joined; cheque/reference number and value date left out.
    expect(salary.description).toBe('NEFT/HDFCH00000000000/EXAMPLE WORKS/0001Salary');
  });

  it('asks for a password, and says when it is wrong', async () => {
    await expect(load('hdfc-style-locked.pdf')).rejects.toMatchObject({ wrong: false });
    await expect(load('hdfc-style-locked.pdf', 'nope')).rejects.toBeInstanceOf(PdfPasswordError);
    await expect(load('hdfc-style-locked.pdf', 'nope')).rejects.toMatchObject({ wrong: true });
  });

  it('finds the subscriptions in a PDF statement', async () => {
    const { txns } = parseStatement((await load('axis-style.pdf'))!);
    const rec = detectRecurring(txns);
    const crunchy = rec.find(r => r.name === 'Crunchyroll')!;
    expect(crunchy.cadence).toBe('monthly');
    expect(crunchy.amount).toBe(129);
    expect(crunchy.priceChange).toEqual({ from: 119, to: 129 });
    expect(rec.find(r => r.name === 'YouTube Premium')?.amount).toBe(89);
    expect(rec.find(r => r.name.startsWith('Google Play'))?.amount).toBe(35);
    expect(rec.some(r => r.name === 'Airtel')).toBe(false);
    expect(rec.some(r => r.amount <= 2)).toBe(false);
  });

  it('returns null when there is no transactions table', () => {
    const page: PdfItem[] = [{ str: 'Dear customer, thank you for banking with us.', x: 40, y: 700, w: 200 }];
    expect(pagesToCSV([page])).toBeNull();
  });
});
