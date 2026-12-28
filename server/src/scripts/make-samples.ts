import { createWriteStream } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { finished } from "node:stream/promises";
import PDFDocument from "pdfkit";
import type { InvoiceData } from "../invoice.js";
import { samplesDir } from "../samples.js";

// A fixed starting number gives the same "random" invoices every time.
let seed = 42;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const pick = <T>(list: T[]) => list[Math.floor(random() * list.length)];
const between = (min: number, max: number) =>
  min + Math.floor(random() * (max - min + 1));

const suppliers = [
  "Palm Grove Packaging",
  "Blue Kettle Foods",
  "Northlight Stationery",
  "Tidewater Cleaning Co",
  "Copper Lane Repairs",
];
const products = [
  "Paper bags",
  "Ground coffee 1kg",
  "Printer paper A4",
  "Floor cleaner 5L",
  "Label rolls",
  "Door hinge",
  "Hand soap",
  "Receipt rolls",
];

function makeInvoice(n: number): InvoiceData {
  const items = Array.from({ length: between(1, 5) }, () => {
    const quantity = between(1, 20);
    const priceCents = between(150, 9000);
    return {
      description: pick(products),
      quantity,
      unitPrice: priceCents / 100,
      amount: (quantity * priceCents) / 100,
    };
  });
  const net = items.reduce((sum, i) => sum + Math.round(i.amount * 100), 0);
  const taxCents = random() < 0.6 ? Math.round(net * 0.1) : null;
  return {
    supplier: pick(suppliers),
    invoiceNumber: `INV-${1000 + n}`,
    invoiceDate: `2026-${String(between(1, 11)).padStart(2, "0")}-${String(between(1, 28)).padStart(2, "0")}`,
    currency: pick(["USD", "LKR", "GBP"]),
    items,
    tax: taxCents === null ? null : taxCents / 100,
    total: (net + (taxCents ?? 0)) / 100,
  };
}

async function drawPdf(inv: InvoiceData, name: string, layout: number) {
  const doc = new PDFDocument({ size: "A4", margin: 50 });
  const out = createWriteStream(new URL(name, samplesDir));
  doc.pipe(out);
  const [y, m, d] = inv.invoiceDate!.split("-");
  const month = new Date(inv.invoiceDate!).toLocaleString("en-GB", {
    month: "long",
    timeZone: "UTC",
  });
  const date = layout === 0 ? `${Number(d)} ${month} ${y}` : `${y}/${m}/${d}`;
  const right = layout === 1 ? "right" : "left";

  doc.fontSize(22).text(inv.supplier!, { align: right });
  doc.moveDown().fontSize(11);
  doc.text(`${layout === 2 ? "Ref" : "Invoice no."}: ${inv.invoiceNumber}`, {
    align: right,
  });
  doc.text(`${layout === 2 ? "Issued" : "Date"}: ${date}`, { align: right });
  doc.text("Bill to: Corner Shop, 12 Market Street", { align: "left" });
  doc.moveDown(2);

  const row = (cells: string[]) => {
    const top = doc.y;
    [50, 280, 350, 450].forEach((x, i) =>
      doc.text(cells[i], x, top, { width: i ? 90 : 220 }),
    );
    doc.moveDown(0.6);
  };
  row(["Description", "Qty", "Unit price", "Amount"]);
  for (const i of inv.items)
    row([
      i.description,
      String(i.quantity),
      i.unitPrice.toFixed(2),
      i.amount.toFixed(2),
    ]);
  doc.moveDown();
  if (inv.tax !== null) row(["", "", "Tax", inv.tax.toFixed(2)]);
  row([
    "",
    "",
    layout === 2 ? "Amount due" : "Total",
    `${inv.currency} ${inv.total!.toFixed(2)}`,
  ]);
  doc.end();
  await finished(out);
}

await mkdir(samplesDir, { recursive: true });
const expected: Record<string, InvoiceData> = {};
for (let n = 1; n <= 20; n++) {
  const inv = makeInvoice(n);
  if (n === 7 || n === 14) inv.total = inv.total! + 10; // supplier's own mistake
  if (n === 20) Object.assign(inv, structuredClone(expected["invoice-03.pdf"])); // sent twice
  const name = `invoice-${String(n).padStart(2, "0")}.pdf`;
  await drawPdf(inv, name, n % 3);
  expected[name] = inv;
}
await writeFile(
  new URL("expected.json", samplesDir),
  JSON.stringify(expected, null, 2),
);
console.log("Made 20 sample invoices in server/samples");
