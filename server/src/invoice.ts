import { z } from "zod";

const text = z.string().trim().max(200).nullable();
const money = z.number().min(-1e9).max(1e9);

export const invoiceData = z.object({
  supplier: text.describe("Company that issued the invoice"),
  invoiceNumber: text,
  invoiceDate: z.iso.date().nullable().describe("Issue date as YYYY-MM-DD"),
  currency: z
    .string()
    .regex(/^[A-Z]{3}$/)
    .nullable()
    .describe("ISO code such as usd or LKR"),
  items: z
    .array(
      z.object({
        description: z.string().trim().max(300),
        quantity: money,
        unitPrice: money,
        amount: money.describe("Line amount exactly as printed"),
      }),
    )
    .max(100),
  tax: money.nullable().describe("Total tax as printed"),
  total: money.nullable().describe("Final amount due exactly as printed"),
});

export type InvoiceData = z.infer<typeof invoiceData>;

export const emptyInvoice: InvoiceData = {
  supplier: null,
  invoiceNumber: null,
  invoiceDate: null,
  currency: null,
  items: [],
  tax: null,
  total: null,
};

export const cents = (n: number) => Math.round(n * 100);

export type Issue = { field: string; message: string };

export function findIssues(data: InvoiceData, today = new Date()): Issue[] {
  const issues: Issue[] = [];
  const add = (field: string, message: string) =>
    issues.push({ field, message });

  if (!data.supplier) add("supplier", "Supplier is missing");
  if (!data.invoiceNumber) add("invoiceNumber", "Invoice number is missing");
  if (!data.currency) add("currency", "Currency is missing");
  if (!data.total) add("total", "Total is missing");
  if (data.items.length === 0) add("items", "There are no line items");

  if (!data.invoiceDate) add("invoiceDate", "Date is missing");
  else if (new Date(data.invoiceDate) > today)
    add("invoiceDate", "Date is in the future");

  data.items.forEach((item, i) => {
    if (cents(item.quantity * item.unitPrice) !== cents(item.amount)) {
      add(
        `items.${i}`,
        `Line ${i + 1}: quantity x price doesn't match the amount.`,
      );
    }
  });

  if (data.items.length > 0 && data.total !== null) {
    const expected = data.items.reduce(
      (sum, item) => sum + cents(item.amount),
      cents(data.tax ?? 0),
    );
    if (expected !== cents(data.total)) {
      add(
        "total",
        `Items plus tax come to ${(expected / 100).toFixed(2)}, not ${data.total.toFixed(2)}.`,
      );
    }
  }
  return issues;
}

export function duplicateKey(data: InvoiceData) {
  if (!data.supplier || !data.invoiceNumber) return null;
  const clean = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  return `${clean(data.supplier)}|${clean(data.invoiceNumber)}`;
}
