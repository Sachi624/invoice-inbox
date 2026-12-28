import { readFile, writeFile } from "node:fs/promises";
import { setTimeout as wait } from "node:timers/promises";
import { askGemini } from "../extract.js";
import { hashOf, samplesDir } from "../samples.js";
import { cents, InvoiceData } from "../invoice.js";

const load = async (name: string) =>
  JSON.parse(await readFile(new URL(name, samplesDir), "utf8"));
const same = (a: string | null, b: string | null) =>
  a?.trim().toLowerCase() === b?.trim().toLowerCase();
const sameMoney = (a: number | null, b: number | null) =>
  a === null || b === null ? a === b : cents(a) === cents(b);

const checks: Record<string, (ai: InvoiceData, truth: InvoiceData) => boolean> =
  {
    Supplier: (a, t) => same(a.supplier, t.supplier),
    "Invoice number": (a, t) => same(a.invoiceNumber, t.invoiceNumber),
    Date: (a, t) => a.invoiceDate === t.invoiceDate,
    Currency: (a, t) => a.currency === t.currency,
    Tax: (a, t) => sameMoney(a.tax, t.tax),
    Total: (a, t) => sameMoney(a.total, t.total),
    "All line items": (a, t) =>
      a.items.length === t.items.length &&
      a.items.every((item, i) => {
        const b = t.items[i];
        return (
          item.quantity === b.quantity &&
          sameMoney(item.unitPrice, b.unitPrice) &&
          sameMoney(item.amount, b.amount)
        );
      }),
  };

const expected: Record<string, InvoiceData> = await load("expected.json");
const answers: Record<string, InvoiceData> = await load(
  "ai-answers.json",
).catch(() => ({}));
const correct = Object.fromEntries(
  Object.keys(checks).map((name) => [name, 0]),
);
const files = Object.entries(expected);

for (const [name, truth] of files) {
  const file = await readFile(new URL(name, samplesDir));
  const hash = hashOf(file);
  if (!answers[hash]) {
    try {
      answers[hash] = await askGemini(file, "application/pdf");
      await writeFile(
        new URL("ai-answers.json", samplesDir),
        JSON.stringify(answers, null, 2),
      );
    } catch (err) {
      console.log(
        `${name}: failed. counted as wrong. ${err instanceof Error ? err.message : err}`,
      );
    }
    await wait(7000);
  }
  const wrong = Object.keys(checks).filter(
    (c) => !answers[hash] || !checks[c](answers[hash], truth),
  );
  for (const c of Object.keys(checks)) if (!wrong.includes(c)) correct[c]++;
  console.log(
    `${name}: ${wrong.length ? `wrong: ${wrong.join(", ")}` : "all correct"}`,
  );
}

const rows = Object.entries(correct).map(
  ([name, n]) => `| ${name} | ${n} of ${files.length} |`,
);
const table = ["| Field | Correct |", "| --- | --- |", ...rows].join("\n");
await writeFile(new URL("RESULTS.md", samplesDir), `${table}\n`);
console.log(`\n${table}`);
