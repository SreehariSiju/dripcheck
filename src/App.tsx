import { useEffect, useMemo, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { parseStatement, type Txn } from './lib/statement';
import { detectRecurring, summarise, type Recurring } from './lib/detect';
import { cancelSteps, searchLink } from './lib/cancel';
import { sampleStatement } from './lib/sample';
import { PdfPasswordError } from './lib/pdf';
import { coffeeUrl } from './config';
import { listenForSharedFiles } from './lib/share-target';

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const money = (n: number) => inr.format(Math.round(n));
const day = (d: Date) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
const dayY = (d: Date) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const CAD: Record<string, string> = { weekly: 'Weekly', monthly: 'Monthly', quarterly: 'Every 3 months', 'half-yearly': 'Every 6 months', yearly: 'Yearly', unknown: 'Seen once' };
const SHADES = ['#141517', '#3b3e44', '#5f636a', '#82868d', '#a5a8ae'];

function load<T>(key: string, fallback: T): T {
  try { const v = localStorage.getItem(key); return v ? (JSON.parse(v) as T) : fallback; } catch { return fallback; }
}
function save(key: string, v: unknown) {
  try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* storage unavailable */ }
}

export default function App() {
  const [txns, setTxns] = useState<Txn[] | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [source, setSource] = useState('');
  const [isSample, setIsSample] = useState(false);
  const [cancel, setCancel] = useState<string[]>(() => load('dc.cancel', []));
  const [hidden, setHidden] = useState<string[]>(() => load('dc.hidden', []));
  const [open, setOpen] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [ask, setAsk] = useState<{ name: string; wrong: boolean; reply: (pw: string | null) => void } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => save('dc.cancel', cancel), [cancel]);
  useEffect(() => save('dc.hidden', hidden), [hidden]);

  const items = useMemo(() => (txns ? detectRecurring(txns) : []), [txns]);
  const visible = items.filter(i => !hidden.includes(i.id));
  const summary = useMemo(() => summarise(visible, txns ?? []), [visible, txns]);
  const subs = visible.filter(i => i.active && i.isSubscription && i.cadence !== 'unknown');
  const commitments = visible.filter(i => i.active && !i.isSubscription);
  const once = visible.filter(i => i.cadence === 'unknown');
  const stopped = visible.filter(i => !i.active && i.isSubscription);
  const savings = subs.filter(s => cancel.includes(s.id)).reduce((t, s) => t + s.yearly, 0);
  const soon = useMemo(() => {
    const now = new Date(); now.setHours(0, 0, 0, 0);
    const limit = now.getTime() + 30 * 86400000;
    return [...subs, ...commitments]
      .filter(i => i.next && i.next.getTime() >= now.getTime() && i.next.getTime() <= limit)
      .sort((a, b) => a.next!.getTime() - b.next!.getTime());
  }, [subs, commitments]);

  function ingest(texts: { name: string; text: string }[], sample = false, earlier: string[] = []) {
    const all: Txn[] = [];
    const warn: string[] = [...earlier];
    for (const f of texts) {
      if (/\.xlsx?$/i.test(f.name)) { warn.push(`${f.name}: Excel files aren't supported yet. Open it and use File → Save as → CSV.`); continue; }
      const r = parseStatement(f.text);
      all.push(...r.txns);
      warn.push(...r.warnings.map(w => (texts.length > 1 ? `${f.name}: ${w}` : w)));
    }
    // De-duplicate overlapping statements.
    const seen = new Set<string>();
    const unique = all.filter(t => {
      const k = `${t.date.getTime()}|${t.amount}|${t.description}`;
      if (seen.has(k)) return false;
      seen.add(k); return true;
    }).sort((a, b) => a.date.getTime() - b.date.getTime());
    setWarnings(warn);
    setIsSample(sample);
    setSource(texts.map(t => t.name).join(', '));
    setTxns(unique.length ? unique : null);
    setOpen(null);
    if (unique.length) window.scrollTo({ top: 0 });
  }

  const askPassword = (name: string, wrong: boolean) =>
    new Promise<string | null>(reply => setAsk({ name, wrong, reply: pw => { setAsk(null); reply(pw); } }));

  /** PDF → CSV text on the device. Locked e-statements ask for their password. */
  async function readPdf(f: File): Promise<{ text: string } | { warn: string }> {
    const { pdfToCSV } = await import('./lib/pdfjs-browser');
    const data = await f.arrayBuffer();
    let password: string | undefined;
    for (;;) {
      try {
        const csv = await pdfToCSV(data, password);
        return csv ? { text: csv } : { warn: `${f.name}: couldn't find a transactions table in this PDF. If it is a scanned image, download the CSV or Excel version instead.` };
      } catch (e) {
        if (!(e instanceof PdfPasswordError)) return { warn: `${f.name}: couldn't read this PDF.` };
        const pw = await askPassword(f.name, e.wrong);
        if (pw === null) return { warn: `${f.name}: skipped, no password entered.` };
        password = pw;
      }
    }
  }

  // Android: "Share → Dripcheck" from email or Files.
  const onFilesRef = useRef(onFiles);
  onFilesRef.current = onFiles;
  useEffect(() => listenForSharedFiles(files => onFilesRef.current(files)), []);

  async function onFiles(files: FileList | File[] | null) {
    if (!files || !files.length) return;
    setBusy(true);
    const texts: { name: string; text: string }[] = [];
    const warn: string[] = [];
    for (const f of [...files]) {
      if (/\.pdf$/i.test(f.name) || f.type === 'application/pdf') {
        const r = await readPdf(f);
        if ('text' in r) texts.push({ name: f.name, text: r.text }); else warn.push(r.warn);
      } else texts.push({ name: f.name, text: await f.text() });
    }
    setBusy(false);
    if (texts.length) ingest(texts, false, warn); else setWarnings(warn);
  }

  const toggle = (id: string) => setCancel(c => (c.includes(id) ? c.filter(x => x !== id) : [...c, id]));
  const hide = (id: string) => { setHidden(h => [...h, id]); setOpen(null); };

  async function copySummary() {
    const lines = [
      `My subscriptions: ${money(summary.monthly)} a month, ${money(summary.yearly)} a year`,
      ...subs.map(s => `• ${s.name} — ${money(s.amount)} ${CAD[s.cadence].toLowerCase()}${cancel.includes(s.id) ? ' (cancelling)' : ''}`),
      savings ? `Cancelling the marked ones saves ${money(savings)} a year.` : ''
    ].filter(Boolean);
    try { await navigator.clipboard.writeText(lines.join('\n')); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* clipboard refused */ }
  }

  function exportCSV() {
    const rows = [['Name', 'Category', 'Billing', 'Amount', 'Monthly', 'Yearly', 'Last charge', 'Next charge', 'Status']];
    for (const i of visible) rows.push([i.name, i.category, CAD[i.cadence], String(i.amount), String(i.monthly), String(i.yearly), dayY(i.last), i.next ? dayY(i.next) : '', i.active ? 'Active' : 'Stopped']);
    const blob = new Blob([rows.map(r => r.map(c => `"${c.replace(/"/g, '""')}"`).join(',')).join('\n')], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'dripcheck-subscriptions.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  const picker = (
    <>
      <input ref={fileRef} id="file" type="file" accept=".csv,.tsv,.txt,.pdf,text/csv,application/pdf" multiple hidden onChange={e => { onFiles(e.target.files); e.target.value = ''; }} />
      {ask && <PasswordPrompt key={ask.name + ask.wrong} {...ask} />}
    </>
  );

  if (!txns) {
    return (
      <main>
        {picker}
        <header className="bar band"><Logo /><div className="row"><a className="ghost hideNarrow" href="#how">How it works</a><Coffee top /></div></header>
        <section className="hero band">
          <div className="pitch">
            <h1>Find every subscription quietly draining your account.</h1>
            <p className="lede">Drop in your bank statement. Dripcheck spots Netflix, UPI AutoPay mandates, card auto-debits and price hikes in seconds, and shows you how to stop the ones you don't use.</p>
            <p className="private"><Lock /> Your statement never leaves this device. No bank login, no account, no upload.</p>
          </div>
          <div
            className={'drop' + (drag ? ' over' : '')}
            onDragOver={e => { e.preventDefault(); setDrag(true); }}
            onDragLeave={() => setDrag(false)}
            onDrop={e => { e.preventDefault(); setDrag(false); onFiles(e.dataTransfer.files); }}
          >
            <Gauge />
            <p className="dropTitle">Drop your statement here</p>
            <p className="muted">PDF or CSV statement from any Indian bank. Add several months at once for better results.</p>
            <div className="row">
              <button className="primary" disabled={busy} onClick={() => fileRef.current?.click()}>{busy ? 'Reading…' : 'Choose file'}</button>
              <button className="secondary" onClick={() => ingest([{ name: 'Sample statement', text: sampleStatement() }], true)}>Try a sample</button>
            </div>
            {warnings.map(w => <p key={w} className="warn">{w}</p>)}
          </div>
        </section>
        <section className="band how" id="how">
          <h2>Three minutes from statement to savings</h2>
          <ol className="steps">
            <li><b>Download your statement.</b> In your bank's netbanking, open Account statement, pick the last 6–12 months and download it as PDF or CSV. Password-protected e-statements work too.</li>
            <li><b>Drop it in.</b> Dripcheck reads dates, narrations and amounts, strips the UPI and card noise, and groups charges by merchant.</li>
            <li><b>Decide what stays.</b> See monthly and yearly cost, upcoming renewals and price hikes. Mark what to cancel and follow the steps for each one.</li>
          </ol>
        </section>
        {!Capacitor.isNativePlatform() && (
          <section className="band getit" id="get">
            <h2>Use it on your phone</h2>
            <div className="grid2">
              <div className="card">
                <h3>Android app</h3>
                <p className="muted">Share a statement straight from Gmail or Files to Dripcheck. The app asks for no permissions, not even internet access.</p>
                <a className="primary btn" href="dripcheck.apk" download>Download for Android</a>
                <p className="muted small">APK, about 4 MB. Your phone will ask you to allow installing apps from your browser.</p>
              </div>
              <div className="card">
                <h3>Or add this website to your home screen</h3>
                <p className="muted">Works on any phone, iPhone included. In Chrome or Safari, open the browser menu and choose <b>Add to Home screen</b>. It then opens like an app and works offline.</p>
              </div>
            </div>
          </section>
        )}
        <section className="band faq">
          <h2>Good to know</h2>
          <div className="grid2">
            <div><h3>What does it find?</h3><p>Charges that repeat on a steady rhythm: weekly, monthly, quarterly, half-yearly or yearly. Streaming, music, AI tools, cloud storage, gyms, phone recharges, plus EMIs, SIPs and insurance, which are kept apart from subscriptions.</p></div>
            <div><h3>Is my data safe?</h3><p>Everything runs in your browser or the app. The statement is read on your device and nothing is sent anywhere. Close the tab and it's gone.</p></div>
            <div><h3>Which banks work?</h3><p>Any bank whose statement comes as a PDF with real text, or as CSV, including HDFC, ICICI, SBI, Axis and Kotak. Scanned PDFs don't work. Excel support is coming next.</p></div>
            <div><h3>Can it cancel for me?</h3><p>No app can safely do that for every service. Dripcheck tells you exactly where each charge is managed: the service itself, your UPI app's AutoPay list, your card's e-mandates or your app store.</p></div>
          </div>
        </section>
        <Footer />
      </main>
    );
  }

  return (
    <main>
      {picker}
      <header className="bar band">
        <Logo />
        <div className="row">
          <button className="ghost" onClick={() => fileRef.current?.click()}>Add file</button>
          <button className="ghost" onClick={() => { setTxns(null); setWarnings([]); }}>Start over</button>
        </div>
      </header>

      <section className="readout band">
        <p className="muted small">
          {isSample ? 'Sample data · ' : ''}{source} · {summary.from && dayY(summary.from)} – {summary.to && dayY(summary.to)} · {txns.length} transactions
        </p>
        <div className="figures">
          <div>
            <p className="label">You spend on subscriptions</p>
            <p className="big">{money(summary.yearly)}<span> a year</span></p>
            <p className="muted">{money(summary.monthly)} a month across {summary.activeSubs} subscriptions</p>
          </div>
          <div className={'save' + (savings ? ' on' : '')}>
            <p className="label">{savings ? 'Cancelling the marked ones saves' : 'Tap Cancel on any row to see'}</p>
            <p className="big accent">{money(savings)}<span> a year</span></p>
          </div>
        </div>
        <Scale subs={subs} cancel={cancel} total={summary.yearly} />
        {warnings.map(w => <p key={w} className="warn">{w}</p>)}
      </section>

      {(soon.length > 0 || summary.priceHikes > 0) && (
        <section className="band alerts">
          {soon.length > 0 && (
            <div>
              <h2>Charging in the next 30 days</h2>
              <ul className="soon">
                {soon.map(s => <li key={s.id}><span className="date">{day(s.next!)}</span><span>{s.name}</span><span className="num">{money(s.amount)}</span></li>)}
              </ul>
            </div>
          )}
          {summary.priceHikes > 0 && (
            <div>
              <h2>Price went up</h2>
              <ul className="soon">
                {visible.filter(i => i.priceChange && i.priceChange.to > i.priceChange.from).map(i => (
                  <li key={i.id}><span>{i.name}</span><span className="num">{money(i.priceChange!.from)} → <b className="accent">{money(i.priceChange!.to)}</b></span></li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      <section className="band list">
        <div className="listHead">
          <h2>Subscriptions</h2>
          <div className="row">
            <button className="ghost" onClick={copySummary}>{copied ? 'Copied' : 'Copy summary'}</button>
            <button className="ghost" onClick={exportCSV}>Export CSV</button>
          </div>
        </div>
        {subs.length === 0 && <p className="muted">No active subscriptions found in this statement.</p>}
        <Rows items={subs} {...{ open, setOpen, cancel, toggle, hide }} />

        {once.length > 0 && <><h2>Seen once — check these</h2><p className="muted">Known subscription services charged only once here. They may be yearly plans or new sign-ups, so they're not in the totals.</p><Rows items={once} {...{ open, setOpen, cancel, toggle, hide }} /></>}
        {commitments.length > 0 && <><h2>EMIs, SIPs and insurance</h2><p className="muted">Recurring on purpose, so they're kept out of the subscription total.</p><Rows items={commitments} {...{ open, setOpen, cancel, toggle, hide }} commit /></>}
        {stopped.length > 0 && <><h2>Stopped</h2><p className="muted">These used to charge you but haven't recently. Worth a check that they're really cancelled.</p><Rows items={stopped} {...{ open, setOpen, cancel, toggle, hide }} commit /></>}
        {hidden.length > 0 && <button className="ghost" onClick={() => setHidden([])}>Show {hidden.length} hidden</button>}
      </section>
      {coffeeUrl && (
        <section className="band">
          <div className="support">
            <div>
              <h3>Free, no ads, no tracking</h3>
              <p className="muted">Dripcheck is made by one person and stays free. If it helped you find money, you can say thanks with a coffee.</p>
            </div>
            <Coffee />
          </div>
        </section>
      )}
      <Footer />
    </main>
  );
}

function Rows({ items, open, setOpen, cancel, toggle, hide, commit }: {
  items: Recurring[]; open: string | null; setOpen: (s: string | null) => void;
  cancel: string[]; toggle: (id: string) => void; hide: (id: string) => void; commit?: boolean;
}) {
  return (
    <ul className="rows">
      {items.map(i => {
        const isOpen = open === i.id;
        const marked = cancel.includes(i.id);
        return (
          <li key={i.id} className={(marked ? 'marked ' : '') + (isOpen ? 'open' : '')}>
            <button className="rowMain" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : i.id)}>
              <span className="mono" aria-hidden>{i.name.slice(0, 1)}</span>
              <span className="who">
                <b>{i.name}</b>
                <small>
                  {i.category} · {CAD[i.cadence]}
                  {i.next ? ` · next ${day(i.next)}` : !i.active ? ` · last ${day(i.last)}` : ''}
                  {i.priceChange && i.priceChange.to > i.priceChange.from && <em> · price up</em>}
                  {i.confidence === 'medium' && ' · likely'}
                </small>
              </span>
              <span className="amt">
                <b>{money(i.amount)}</b>
                {i.cadence !== 'unknown' && i.cadence !== 'monthly' && <small>{money(i.monthly)}/mo</small>}
              </span>
            </button>
            {!commit && i.active && i.cadence !== 'unknown' && (
              <button className={'cancelBtn' + (marked ? ' on' : '')} aria-pressed={marked} onClick={() => toggle(i.id)}>
                {marked ? 'Cancelling' : 'Cancel'}
              </button>
            )}
            {isOpen && (
              <div className="detail">
                <div className="how2">
                  <h3>How to stop it</h3>
                  {cancelSteps(i).map(s => <p key={s.title}><b>{s.title}.</b> {s.body}</p>)}
                  <p><a href={searchLink(i.name)} target="_blank" rel="noreferrer">Search for {i.name} cancellation steps ↗</a></p>
                </div>
                <div className="hist">
                  <h3>Charges found ({i.charges.length})</h3>
                  <ul>
                    {[...i.charges].reverse().map((c, k) => <li key={k}><span>{dayY(c.date)}</span><span className="num">{money(c.amount)}</span></li>)}
                  </ul>
                  <p className="muted small">{i.charges[i.charges.length - 1].description}</p>
                  <button className="ghost" onClick={() => hide(i.id)}>Not a subscription — hide</button>
                </div>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function Scale({ subs, cancel, total }: { subs: Recurring[]; cancel: string[]; total: number }) {
  if (!total) return null;
  return (
    <div className="scale" role="img" aria-label="Share of yearly subscription spend by service">
      <div className="track">
        {subs.map((s, k) => (
          <span
            key={s.id}
            className={cancel.includes(s.id) ? 'seg cut' : 'seg'}
            style={{ width: `${(s.yearly / total) * 100}%`, background: cancel.includes(s.id) ? undefined : SHADES[k % SHADES.length] }}
            title={`${s.name}: ${money(s.yearly)} a year`}
          />
        ))}
      </div>
      <div className="ticks">
        {subs.slice(0, 6).map(s => (
          <span key={s.id}><b>{s.name}</b> {money(s.yearly)}</span>
        ))}
        {subs.length > 6 && <span className="muted">+{subs.length - 6} more</span>}
      </div>
    </div>
  );
}

const Logo = () => (
  <a className="logo" href="./" aria-label="Dripcheck home">
    <svg viewBox="104 70 304 396" width="22" height="29" aria-hidden><defs><linearGradient id="dcGold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffe9a6" /><stop offset=".45" stopColor="#f2c14e" /><stop offset="1" stopColor="#b8860b" /></linearGradient></defs><circle cx="256" cy="222" r="142" fill="url(#dcGold)" /><g fill="none" stroke="#6b4a0c" strokeWidth="26" strokeLinecap="round" strokeLinejoin="round"><path d="M256 130v184" /><path d="M302 172c-8-16-26-26-48-26c-26 0-44 14-44 36c0 50 96 26 96 78c0 24-20 38-50 38c-24 0-42-10-50-28" /></g><path d="M256 388c-15 21-24 34-24 47a24 24 0 0 0 48 0c0-13-9-26-24-47z" fill="url(#dcGold)" /></svg>
    Dripcheck
  </a>
);

const Lock = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden><rect x="5" y="11" width="14" height="10" rx="2" fill="currentColor" /><path d="M8 11V8a4 4 0 0 1 8 0v3" stroke="currentColor" strokeWidth="2" fill="none" /></svg>
);

function Gauge() {
  // A meter whose needle points into the red: the "drip" you're about to find.
  const ticks = Array.from({ length: 21 }, (_, i) => i);
  return (
    <svg className="gauge" viewBox="0 0 240 132" aria-hidden>
      <path d="M20 120a100 100 0 0 1 200 0" fill="none" stroke="var(--line)" strokeWidth="14" strokeLinecap="round" />
      <path d="M170 33a100 100 0 0 1 50 87" fill="none" stroke="var(--accent)" strokeWidth="14" strokeLinecap="round" />
      {ticks.map(i => {
        const a = Math.PI - (i / 20) * Math.PI;
        const r1 = 82, r2 = i % 5 ? 76 : 70;
        return <line key={i} x1={120 + r1 * Math.cos(a)} y1={120 - r1 * Math.sin(a)} x2={120 + r2 * Math.cos(a)} y2={120 - r2 * Math.sin(a)} stroke="var(--ink)" strokeWidth={i % 5 ? 1.5 : 3} />;
      })}
      <g className="needle"><line x1="120" y1="120" x2="186" y2="58" stroke="var(--ink)" strokeWidth="5" strokeLinecap="round" /></g>
      <circle cx="120" cy="120" r="10" fill="var(--ink)" />
      <circle cx="120" cy="120" r="4" fill="var(--accent)" />
    </svg>
  );
}

/** A plain link: no Buy Me a Coffee widget or script, so the page still loads nothing from other sites. */
const Coffee = ({ small, top }: { small?: boolean; top?: boolean }) =>
  coffeeUrl ? (
    <a className={'coffee' + (small ? ' small' : '') + (top ? ' top' : '')} href={coffeeUrl} target="_blank" rel="noopener noreferrer">
      <CoffeeCup /> Buy me a coffee
    </a>
  ) : null;

const CoffeeCup = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V9Z" /><path d="M17 11h1.5a2.5 2.5 0 0 1 0 5H17" /><path d="M8 3c0 1.5 1 1.5 1 3M12 3c0 1.5 1 1.5 1 3" />
  </svg>
);

const Footer = () => (
  <footer className="band foot">
    <span>Dripcheck · runs entirely on your device · <a href="privacy.html">Privacy</a>{coffeeUrl && <> · <Coffee small /></>}</span>
    <span className="muted">Not financial advice. Check with the provider before stopping EMIs, SIPs or insurance.</span>
  </footer>
);

function PasswordPrompt({ name, wrong, reply }: { name: string; wrong: boolean; reply: (pw: string | null) => void }) {
  const [pw, setPw] = useState('');
  return (
    <div className="scrim" role="dialog" aria-modal="true" aria-labelledby="pwTitle" onKeyDown={e => e.key === 'Escape' && reply(null)}>
      <form className="sheet" onSubmit={e => { e.preventDefault(); if (pw) reply(pw); }}>
        <h3 id="pwTitle">This statement is locked</h3>
        <p className="muted small">{name}</p>
        <p className="small">Banks lock e-statements with a password, often built from your name, date of birth, PAN or customer ID. The bank's statement email says which. It is only used to open the file here.</p>
        <input type="password" autoFocus autoComplete="off" value={pw} onChange={e => setPw(e.target.value)} aria-label="PDF password" aria-invalid={wrong} placeholder="Password" />
        {wrong && <p className="warn" role="alert">That password didn't open it. Try again.</p>}
        <div className="row">
          <button type="submit" className="primary" disabled={!pw}>Open</button>
          <button type="button" className="ghost" onClick={() => reply(null)}>Skip this file</button>
        </div>
      </form>
    </div>
  );
}
