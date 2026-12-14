// Turns a bank statement export (CSV/TSV text) into clean transactions.
// Handles Indian bank formats: preamble rows before the header, separate
// Withdrawal/Deposit columns, Dr/Cr columns, "1,23,456.00" amounts and
// dd/mm/yyyy, dd-MMM-yy, yyyy-mm-dd dates.

export interface Txn {
  date: Date;
  description: string;
  amount: number; // positive = money out (debit)
}

export interface ParseResult {
  txns: Txn[];
  warnings: string[];
}

export function parseCSV(text: string): string[][] {
  const delim = guessDelimiter(text);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') {
        if (text[i + 1] === '"') { cell += '"'; i++; } else q = false;
      } else cell += c;
    } else if (c === '"') q = true;
    else if (c === delim) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.map(r => r.map(s => s.trim())).filter(r => r.some(s => s !== ''));
}

function guessDelimiter(text: string): string {
  const sample = text.split(/\r?\n/).slice(0, 40).join('\n');
  const counts: [string, number][] = [',', ';', '\t', '|'].map(d => [d, sample.split(d).length]);
  counts.sort((a, b) => b[1] - a[1]);
  return counts[0][0];
}

const MONTHS: Record<string, number> = {
  jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, sept: 8, oct: 9, nov: 10, dec: 11
};

export type DateOrder = 'dmy' | 'mdy';

export function parseDate(raw: string, order: DateOrder = 'dmy'): Date | null {
  const s = raw.trim().replace(/\s+\d{1,2}:\d{2}(:\d{2})?\s*(am|pm)?$/i, '');
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) return mk(+m[1], +m[2] - 1, +m[3]);
  m = s.match(/^(\d{1,2})[-/. ]([A-Za-z]{3,9})[-/. ,]*(\d{2,4})$/);
  if (m) {
    const mo = MONTHS[m[2].toLowerCase().slice(0, m[2].toLowerCase().startsWith('sept') ? 4 : 3)];
    if (mo === undefined) return null;
    return mk(year(m[3]), mo, +m[1]);
  }
  m = s.match(/^([A-Za-z]{3,9})[ -](\d{1,2}),?[ -](\d{2,4})$/);
  if (m) {
    const mo = MONTHS[m[1].toLowerCase().slice(0, 3)];
    if (mo === undefined) return null;
    return mk(year(m[3]), mo, +m[2]);
  }
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/);
  if (m) {
    const [a, b] = [+m[1], +m[2]];
    return order === 'dmy' ? mk(year(m[3]), b - 1, a) : mk(year(m[3]), a - 1, b);
  }
  return null;
}

function year(y: string): number {
  const n = +y;
  return y.length === 2 ? 2000 + n : n;
}

function mk(y: number, mo: number, d: number): Date | null {
  if (mo < 0 || mo > 11 || d < 1 || d > 31 || y < 1990 || y > 2100) return null;
  const dt = new Date(y, mo, d);
  return dt.getMonth() === mo ? dt : null;
}

export function parseAmount(raw: string): number | null {
  if (!raw) return null;
  let s = raw.replace(/[₹$€£]|INR|Rs\.?/gi, '').replace(/[,\s]/g, '');
  let sign = 1;
  if (/^\(.*\)$/.test(s)) { sign = -1; s = s.slice(1, -1); }
  if (/(dr|cr)$/i.test(s)) {
    if (/dr$/i.test(s)) sign = -sign;
    s = s.slice(0, -2);
  }
  if (s.endsWith('-')) { sign = -sign; s = s.slice(0, -1); }
  if (!/^[-+]?\d*\.?\d+$/.test(s)) return null;
  return sign * parseFloat(s);
}

const H = {
  date: /^(txn|transaction|value|posting|tran)?\s*\.?\s*date|^date$/i,
  desc: /narration|description|particulars|details|remarks|transaction\s*details|merchant|payee|^name$/i,
  debit: /withdraw|debit|dr\b|paid\s*out|money\s*out/i,
  credit: /deposit|credit|cr\b|paid\s*in|money\s*in/i,
  amount: /^amount|amount\s*\(|^amt|transaction\s*amount/i,
  type: /^(dr\s*\/\s*cr|cr\s*\/\s*dr|type|debit\s*\/\s*credit|txn\s*type)$/i
};

interface Cols { date: number; desc: number; debit: number; credit: number; amount: number; type: number }

function findHeader(rows: string[][]): { idx: number; cols: Cols } | null {
  for (let i = 0; i < Math.min(rows.length, 60); i++) {
    const r = rows[i];
    const find = (re: RegExp, skip: number[] = []) => r.findIndex((c, j) => !skip.includes(j) && re.test(c));
    const date = find(H.date);
    const desc = find(H.desc);
    if (date < 0 || desc < 0) continue;
    const type = find(H.type);
    const debit = find(H.debit, [date, desc, type]);
    const credit = find(H.credit, [date, desc, debit, type]);
    const amount = find(H.amount, [date, desc, debit, credit, type]);
    if (debit < 0 && amount < 0) continue;
    return { idx: i, cols: { date, desc, debit, credit, amount, type } };
  }
  return null;
}

function guessOrder(values: string[]): DateOrder {
  let dmy = 0, mdy = 0;
  for (const v of values) {
    const m = v.trim().match(/^(\d{1,2})[-/.](\d{1,2})[-/.]\d{2,4}/);
    if (!m) continue;
    if (+m[1] > 12) dmy++;
    if (+m[2] > 12) mdy++;
  }
  return mdy > dmy ? 'mdy' : 'dmy';
}

export function parseStatement(text: string): ParseResult {
  const warnings: string[] = [];
  const rows = parseCSV(text);
  const head = findHeader(rows);
  if (!head) {
    return { txns: [], warnings: ["Couldn't find the date, description and amount columns. Export the statement as CSV from your bank's website and try again."] };
  }
  const { cols } = head;
  const body = rows.slice(head.idx + 1);
  const order = guessOrder(body.map(r => r[cols.date] ?? ''));
  const txns: Txn[] = [];
  let skipped = 0;
  for (const r of body) {
    const date = parseDate(r[cols.date] ?? '', order);
    if (!date) { skipped++; continue; }
    const description = (r[cols.desc] ?? '').replace(/\s+/g, ' ').trim();
    let out: number | null = null;
    if (cols.debit >= 0) {
      const d = parseAmount(r[cols.debit] ?? '');
      const c = cols.credit >= 0 ? parseAmount(r[cols.credit] ?? '') : null;
      if (d && Math.abs(d) > 0) out = Math.abs(d);
      else if (c && Math.abs(c) > 0) out = -Math.abs(c);
    } else if (cols.amount >= 0) {
      const a = parseAmount(r[cols.amount] ?? '');
      if (a !== null) {
        const t = cols.type >= 0 ? (r[cols.type] ?? '').toLowerCase() : '';
        if (t.startsWith('d')) out = Math.abs(a);
        else if (t.startsWith('c')) out = -Math.abs(a);
        else out = -a; // signed amounts: negative = money out
      }
    }
    if (out === null || !description) { skipped++; continue; }
    txns.push({ date, description, amount: out });
  }
  // If a signed-amount file had no negatives, debits were positive: flip.
  if (cols.debit < 0 && cols.type < 0 && txns.length && txns.every(t => t.amount <= 0)) {
    txns.forEach(t => (t.amount = -t.amount));
  }
  if (skipped > 3) warnings.push(`Skipped ${skipped} rows without a readable date or amount (usually totals and footers).`);
  txns.sort((a, b) => a.date.getTime() - b.date.getTime());
  return { txns, warnings };
}
