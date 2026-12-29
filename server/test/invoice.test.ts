import { expect, test } from "vitest";
import { duplicateKey, findIssues, type InvoiceData } from "../src/invoice.js";

const good: InvoiceData = {
  supplier: "Blue Kettle Foods",
  invoiceNumber: "INV-1001",
  invoiceDate: "2026-11-02",
  currency: "USD",
  items: [
    { description: "Coffee", quantity: 3, unitPrice: 0.1, amount: 0.3 },
    { description: "Tea", quantity: 1, unitPrice: 0.2, amount: 0.2 },
  ],
  tax: 0.05,
  total: 0.55,
};
const today = new Date("2026-12-24");

test("a correct invoice has no issues", () => {
  expect(findIssues(good, today)).toEqual([]);
});

test("a wrong total is flagged with the expected amount", () => {
  const [issue] = findIssues({ ...good, total: 10.55 }, today);
  expect(issue).toEqual({
    field: "total",
    message: "Items plus tax come to 0.55, not 10.55.",
  });
});

test("a wrong line amount is flagged", () => {
  const items = [{ ...good.items[0], amount: 0.4 }, good.items[1]];
  expect(
    findIssues({ ...good, items, total: 0.65 }, today).map((i) => i.field),
  ).toEqual(["items.0"]);
});

test("a missing fields and future dates are flagged", () => {
  const fields = findIssues(
    { ...good, supplier: null, invoiceDate: "2027-01-31" },
    today,
  ).map((i) => i.field);
  expect(fields).toEqual(["supplier", "invoiceDate"]);
});

test("spacing and punctuation don't hide a duplicate", () => {
  expect(
    duplicateKey({
      ...good,
      supplier: "BLUE KETTLE FOODS.",
      invoiceNumber: "inv 1001",
    }),
  ).toBe(duplicateKey(good));
});
