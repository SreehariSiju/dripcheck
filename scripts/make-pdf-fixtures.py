"""Builds the made-up PDF statements used by src/lib/pdf.test.ts.

Every name, number and account in them is invented. They copy only the *layout*
of real bank e-statements:
  axis-style.pdf         narration wraps upward, date on the cell's last line,
                         a header on page 1 only, opening balance, totals and a footer.
  hdfc-style-locked.pdf  date on the first line, narration continues below at the
                         same line pitch, a value-date column, locked with TEST1234.

Run: python3 scripts/make-pdf-fixtures.py   (needs: pip install reportlab)
"""
import zlib
from datetime import date, timedelta
from pathlib import Path
from reportlab.pdfgen import canvas

OUT = Path(__file__).resolve().parent.parent / "src" / "lib" / "fixtures"
OUT.mkdir(parents=True, exist_ok=True)


def txns():
    """(date, narration lines, debit, credit). Same story for both files."""
    rows = []
    d0 = date(2026, 4, 1)
    for m in range(8):  # Apr..Nov 2026
        base = date(2026, 4 + m, 1)
        if m == 0:  # a ₹1 mandate check, refunded the same day
            rows.append((base, ["UPI/P2M/90000000010%d/Crunchyro/AIRTEL" % m, "PA/MANDATE//P2V/"], 1.00, None))
            rows.append((base, ["UPI/P2A/90000000020%d/Razorpay/UTIB/Crunchy" % m, "r/"], None, 1.00))
        rows.append((base + timedelta(days=12), ["UPI/P2M/90000000030%d/Crunchyro/AIRTEL" % m, "PA/MANDATE//P2V/"], 119.00 if m < 7 else 129.00, None))
        rows.append((base + timedelta(days=17), ["POS/YOUTUBEGOOGLE/MUMBAI/1%02d526/04:" % m, "45/90000000040%d" % m], 89.00, None))
        rows.append((base + timedelta(days=9), ["UPI/P2M/90000000050%d/Google Pl/AXIS" % m, "BANK/MandateE//P2V/"], 35.00, None))
        rows.append((base + timedelta(days=6), ["NEFT/HDFCH0000000000%d/EXAMPLE" % m, "WORKS/0001Salary"], None, 25000.00))
        for k, (shop, amt) in enumerate([("TEA STALL", 20.0 + m), ("CITY FUEL STATION", 300.0), ("GROCERY MART", 412.5 + 10 * m)]):
            rows.append((base + timedelta(days=3 + 7 * k), ["UPI/P2M/90000000060%d/%s" % (k, shop), "/UPI/South Indian Bank"], amt, None))
        rows.append((base + timedelta(days=20), ["UPI/P2M/90000000070%d/BOOK HOUSE/UPI/YES" % m, "BANK LIMITED YBS"], 150.0 + 37 * m, None))
    rows.sort(key=lambda r: r[0])
    assert rows[0][0] >= d0
    return rows


def money(v):
    return "" if v is None else "%.2f" % v


def axis():
    c = canvas.Canvas(str(OUT / "axis-style.pdf"), pagesize=(595, 842))
    c.setFont("Helvetica", 7)
    c.drawString(38, 800, "EXAMPLE PERSON")
    c.drawString(38, 790, "Statement of Account No: 000000000000000 for the period (From: 01-04-2026 To: 30-11-2026)")
    y = 583
    for x, s in [(38.5, "Tran Date"), (91.7, "Chq No"), (202.8, "Particulars"), (339.3, "Debit"), (400.1, "Credit"), (473.1, "Balance"), (537.8, "Init.")]:
        c.drawString(x, y, s)
    c.drawString(540.9, 574, "Br")
    y = 554
    bal = 500.00
    c.drawString(132.1, y, "OPENING BALANCE")
    c.drawRightString(531, y, money(bal))
    y -= 13
    for d, lines, dr, cr in txns():
        height = 9 * (len(lines) - 1)
        if y - height < 60:
            c.showPage(); c.setFont("Helvetica", 7); y = 795
        top = y
        bottom = top - height
        for i, line in enumerate(lines):
            c.drawString(132.1, top - 9 * i, line)
        bal += (cr or 0) - (dr or 0)
        c.drawString(38.5, bottom, d.strftime("%d-%m-%Y"))
        if dr: c.drawRightString(379.2, bottom, money(dr))
        if cr: c.drawRightString(442.0, bottom, money(cr))
        c.drawRightString(531.0, bottom, money(bal))
        c.drawString(536.9, bottom, "4000")
        y = bottom - 13
    c.drawString(150, y, "TRANSACTION TOTAL")
    c.drawString(150, y - 12, "CLOSING BALANCE")
    c.drawRightString(531.0, y - 12, money(bal))
    c.drawString(38, y - 40, "Legends :")
    c.drawString(38, y - 50, "PUR-POS purchase 12.00")
    c.save()


def hdfc():
    c = canvas.Canvas(str(OUT / "hdfc-style-locked.pdf"), pagesize=(595, 842), encrypt="TEST1234")
    def header(y):
        for x, s in [(30, "Date"), (80, "Narration"), (270, "Chq./Ref.No."), (340, "Value Dt"), (390, "Withdrawal Amt."), (460, "Deposit Amt."), (520, "Closing Balance")]:
            c.drawString(x, y, s)
    c.setFont("Helvetica", 7)
    header(780)
    y = 765
    bal = 500.00
    for d, lines, dr, cr in txns():
        if y - 10 * len(lines) < 60:
            c.showPage(); c.setFont("Helvetica", 7); header(780); y = 765
        ds = d.strftime("%d/%m/%y")
        c.drawString(30, y, ds)
        c.drawString(80, y, lines[0])
        c.drawString(270, y, "0000%08d" % (zlib.crc32(lines[0].encode()) % 10**8))
        c.drawString(340, y, ds)
        bal += (cr or 0) - (dr or 0)
        if dr: c.drawRightString(450, y, money(dr))
        if cr: c.drawRightString(510, y, money(cr))
        c.drawRightString(570, y, money(bal))
        for extra in lines[1:]:
            y -= 10
            c.drawString(80, y, extra)
        y -= 10
    c.drawString(30, y - 20, "STATEMENT SUMMARY :-")
    c.save()


axis()
hdfc()
print("wrote", *sorted(p.name for p in OUT.glob("*.pdf")))
