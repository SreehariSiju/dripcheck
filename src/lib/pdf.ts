// Rebuilds a bank statement table from the positioned text of a PDF and
// returns it as CSV text, so parseStatement() does the rest.
//
// Bank PDFs differ in where a wrapped narration goes: some put the date on the
// last line of the cell (Axis), others on the first line (HDFC). We group text
// lines into rows using the vertical gaps (lines inside a row are closer than
// rows are to each other) and, when rows are packed at the same pitch, give
// each continuation line to the row above it.

export interface PdfItem { str: string; x: number; y: number; w: number }
export type PdfPage = PdfItem[];

interface Line { y: number; items: PdfItem[] }
type ColKind = 'debit' | 'credit' | 'amount' | 'balance';
interface Col { kind: ColKind; x0: number; x1: number }
interface Header { dateX: number; cols: Col[]; ref?: { x0: number; x1: number } }

const DATE = /^(\d{1,2}[-/. ](\d{1,2}|[A-Za-z]{3,9})[-/. ,]*\d{2,4}|\d{4}-\d{2}-\d{2})$/;
const MONEY = /^[-+(]?(₹|Rs\.?|INR)?\s?\d[\d,]*\.\d{2}\)?(\s?(Cr|Dr|CR|DR))?$/;
const HEAD = {
  date: /date/i,
  desc: /particular|narration|description|details|remarks/i,
  debit: /debit|withdraw|paid\s*out|\bdr\b/i,
  credit: /credit|deposit|paid\s*in|\bcr\b/i,
  amount: /^amount|amt/i,
  balance: /balance/i,
  ref: /chq|cheque|ref/i
};
const END = /closing balance|transaction total|end of statement|statement summary/i;

function toLines(items: PdfItem[]): Line[] {
  const sorted = items.filter(i => i.str.trim()).sort((a, b) => b.y - a.y || a.x - b.x);
  const lines: Line[] = [];
  for (const it of sorted) {
    const last = lines[lines.length - 1];
    if (last && Math.abs(last.y - it.y) < 2) last.items.push(it);
    else lines.push({ y: it.y, items: [it] });
  }
  for (const l of lines) l.items.sort((a, b) => a.x - b.x);
  return lines;
}

function lineText(items: PdfItem[]): string {
  let s = '';
  let end = -Infinity;
  for (const it of items) {
    s += (s && it.x - end > 1 ? ' ' : '') + it.str.trim();
    end = it.x + it.w;
  }
  return s.trim();
}

/** Finds the table header on a page: a line (or two close lines) naming date, details and money columns. */
function findHeader(lines: Line[]): { header: Header; index: number } | null {
  for (let i = 0; i < lines.length; i++) {
    const group = [...lines[i].items];
    if (lines[i + 1] && lines[i].y - lines[i + 1].y < 14) group.push(...lines[i + 1].items);
    const text = group.map(g => g.str).join(' ');
    if (!HEAD.date.test(text) || !HEAD.desc.test(text)) continue;
    const cols: Col[] = [];
    for (const g of group) {
      const s = g.str.trim();
      const kind: ColKind | null = HEAD.balance.test(s) ? 'balance'
        : HEAD.debit.test(s) ? 'debit'
        : HEAD.credit.test(s) ? 'credit'
        : HEAD.amount.test(s) ? 'amount' : null;
      if (kind && !cols.some(c => c.kind === kind)) cols.push({ kind, x0: g.x, x1: g.x + g.w });
    }
    if (!cols.some(c => c.kind === 'debit' || c.kind === 'amount')) continue;
    const dateItem = group.find(g => HEAD.date.test(g.str))!;
    const refItem = group.find(g => HEAD.ref.test(g.str));
    const ref = refItem ? { x0: refItem.x, x1: refItem.x + refItem.w } : undefined;
    return { header: { dateX: dateItem.x, cols, ref }, index: i };
  }
  return null;
}

function nearestCol(it: PdfItem, cols: Col[]): Col {
  const dist = (c: Col) => Math.max(0, c.x0 - (it.x + it.w), it.x - c.x1);
  return cols.reduce((a, b) => (dist(b) < dist(a) ? b : a));
}

interface Parsed { y: number; date?: string; text: string; money: Partial<Record<ColKind, string>>; foreign: boolean }

function classify(line: Line, h: Header): Parsed {
  const moneyStart = Math.min(...h.cols.map(c => c.x0)) - 30;
  const p: Parsed = { y: line.y, text: '', money: {}, foreign: false };
  const text: PdfItem[] = [];
  for (const it of line.items) {
    const s = it.str.trim();
    if (!p.date && DATE.test(s) && it.x < moneyStart && Math.abs(it.x - h.dateX) < 60) { p.date = s; continue; }
    if (MONEY.test(s) && it.x + it.w > moneyStart) { const c = nearestCol(it, h.cols); p.money[c.kind] ??= s; continue; }
    if (DATE.test(s)) continue; // value date column
    if (it.x >= moneyStart) continue; // branch codes and other columns right of the money
    if (h.ref && /^\d{6,}$/.test(s) && it.x < h.ref.x1 && it.x + it.w > h.ref.x0) continue; // cheque / reference number
    if (it.x < h.dateX - 20) p.foreign = true; // text in the page margin: not part of the table
    text.push(it);
  }
  p.text = lineText(text);
  return p;
}

interface Row { date: string; parts: string[]; debit?: string; credit?: string; amount?: string }

function hasTxnMoney(p: Parsed) { return !!(p.money.debit || p.money.credit || p.money.amount); }

/** Turns the text of every page into CSV with Date, Narration, Debit, Credit and Amount columns. */
export function pagesToCSV(pages: PdfPage[]): string | null {
  let header: Header | null = null;
  const rows: Row[] = [];
  let ended = false;

  for (const page of pages) {
    if (ended) break;
    let lines = toLines(page);
    const found = findHeader(lines);
    if (found) { header = found.header; lines = lines.slice(found.index + 1); }
    if (!header) continue;

    const parsed = lines.map(l => classify(l, header!));
    // Lines inside one row sit closer together than rows do.
    const gaps = parsed.slice(1).map((p, i) => parsed[i].y - p.y).filter(g => g > 2).sort((a, b) => a - b);
    const pitch = gaps.length ? gaps[Math.floor(gaps.length * 0.1)] : 12;

    let block: Parsed[] = [];
    const flush = () => {
      const anchors = block.filter(p => p.date && hasTxnMoney(p));
      if (anchors.length) {
        let current: Row | null = null;
        const before: string[] = [];
        for (const p of block) {
          if (p.date && hasTxnMoney(p)) {
            current = { date: p.date, parts: [...before, p.text].filter(Boolean), debit: p.money.debit, credit: p.money.credit, amount: p.money.amount };
            before.length = 0;
            rows.push(current);
          } else if (p.text) {
            // Before the block's first dated line: the narration starts above the date.
            if (current) current.parts.push(p.text); else before.push(p.text);
          }
        }
      }
      block = [];
    };

    let prevY = Infinity;
    for (const p of parsed) {
      if (END.test(p.text)) { flush(); ended = true; break; }
      const barrier = p.foreign || (!p.date && (hasTxnMoney(p) || p.money.balance)); // footers, opening balance, totals
      if (barrier) { flush(); prevY = p.y; continue; }
      if (prevY - p.y > pitch * 1.3) flush();
      block.push(p);
      prevY = p.y;
    }
    flush();
  }
  if (!rows.length) return null;

  const maxLen = Math.max(...rows.flatMap(r => r.parts.slice(0, -1).map(s => s.length)), 0);
  const joinParts = (parts: string[]) => parts.reduce((acc, s, i) => {
    if (!i) return s;
    // A line cut mid-word fills the column; one that ended at a space is shorter.
    const hardWrap = parts[i - 1].length >= maxLen - 1 && /\w$/.test(parts[i - 1]) && /^\w/.test(s);
    return acc + (hardWrap ? '' : ' ') + s;
  }, '');
  const q = (s = '') => `"${s.replace(/"/g, '""')}"`;
  const out = ['Date,Narration,Debit,Credit,Amount'];
  for (const r of rows) out.push([r.date, joinParts(r.parts), r.debit, r.credit, r.amount].map(q).join(','));
  return out.join('\n');
}

export class PdfPasswordError extends Error {
  wrong: boolean;
  constructor(wrong: boolean) { super(wrong ? 'Wrong password' : 'Password needed'); this.wrong = wrong; }
}

// Minimal shape of the pdf.js API we use, so this file needs no pdf.js types.
interface PdfJs {
  getDocument(src: object): { promise: Promise<PdfDoc>; destroy(): Promise<void> };
}
interface PdfDoc {
  numPages: number;
  getPage(n: number): Promise<{ getTextContent(): Promise<{ items: unknown[] }> }>;
}

/** Reads every page's text with its position. Throws PdfPasswordError for locked files. */
export async function extractPages(pdfjs: PdfJs, data: Uint8Array, password?: string): Promise<PdfPage[]> {
  const task = pdfjs.getDocument({ data, password, isEvalSupported: false, useSystemFonts: false, disableFontFace: true, verbosity: 0 });
  let doc: PdfDoc;
  try {
    doc = await task.promise;
  } catch (e) {
    const err = e as { name?: string; code?: number };
    if (err?.name === 'PasswordException') throw new PdfPasswordError(err.code === 2);
    throw e;
  }
  const pages: PdfPage[] = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n);
    const tc = await page.getTextContent();
    pages.push((tc.items as { str?: string; transform?: number[]; width?: number }[])
      .filter(i => typeof i.str === 'string' && i.transform)
      .map(i => ({ str: i.str!, x: i.transform![4], y: i.transform![5], w: i.width ?? 0 })));
  }
  await task.destroy();
  return pages;
}
