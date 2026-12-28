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
