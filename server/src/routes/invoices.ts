import multer from "multer";
import { z } from "zod";
import { Invoice, type InvoiceDoc } from "../models.js";
import type { Extract } from "../extract.js";
import {
  cents,
  duplicateKey,
  emptyInvoice,
  findIssues,
  invoiceData,
  type InvoiceData,
} from "../invoice.js";
import { Router } from "express";
import { requireUser } from "../auth.js";
import { hashOf } from "../samples.js";

const idParams = z.object({ id: z.string().regex(/^[0-9a-f]{24}$/i) });
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024, files: 1 },
});

function detectType(file: Buffer) {
  if (file.subarray(0, 5).toString("latin1") === "%PDF-")
    return "application/pdf";
  if (file.subarray(0, 4).toString("hex") === "89504e47") return "image/png";
  if (file.subarray(0, 3).toString("hex") === "ffd8ff") return "image/jpeg";
  return null;
}

async function withIssues(invoice: InvoiceDoc) {
  const issues = findIssues(invoice.data);
  const sameInvoice = invoice.duplicateKey
    ? [{ duplicateKey: invoice.duplicateKey }]
    : [];
  const duplicate = await Invoice.findOne({
    _id: { $ne: invoice._id },
    owner: invoice.owner,
    $or: [{ fileHash: invoice.fileHash }, ...sameInvoice],
  });
  if (duplicate) {
    issues.push({
      field: "invoiceNumber",
      message: `Looks like a duplicate of ${duplicate.fileName}`,
    });
  }
  const { _id, fileName, mimeType, status, readError, aiData, data } = invoice;
  return {
    id: _id,
    fileName,
    mimeType,
    status,
    readError,
    aiData,
    data,
    issues,
  };
}

function csvCell(value: string | number | null) {
  let cell = String(value ?? "");
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(cell)) cell = `'${cell}`;
  return `"${cell.replaceAll('"', '""')}"`;
}

export function invoicesRouter(extract: Extract) {
  const router = Router();
  router.use(requireUser);

  router.post("/", upload.single("file"), async (req, res) => {
    if (!req.file)
      return res.status(400).json({ error: "Choose a file first" });
    const file = req.file.buffer;
    const mimeType = detectType(file);
    if (!mimeType)
      return res.status(400).json({ error: "Upload a PDF, PNG or JPEG" });

    let aiData: InvoiceData | null = null;
    let readError: string | null = null;
    try {
      aiData = await extract(file, mimeType);
    } catch (err) {
      console.error("Extraction failed:", err);
      readError =
        "We couldn't read this automatically. Please type the details in";
    }
    const data = aiData ?? emptyInvoice;
    const invoice = await Invoice.create({
      owner: req.user._id,
      fileName: req.file.originalname.slice(0, 200),
      mimeType,
      fileHash: hashOf(file),
      file,
      readError,
      aiData,
      data,
      duplicateKey: duplicateKey(data),
    });
    res.status(201).json(await withIssues(invoice as InvoiceDoc));
  });

  router.get("/", async (req, res) => {
    const invoices = await Invoice.find({ owner: req.user._id })
      .sort({ createdAt: -1 })
      .limit(200);
    res.json(
      await Promise.all(invoices.map((i) => withIssues(i as InvoiceDoc))),
    );
  });

  router.get("/summary", async (req, res) => {
    const approved = (await Invoice.find({
      owner: req.user._id,
      status: "approved",
    })) as InvoiceDoc[];
    const totals = new Map<
      string,
      { supplier: string; currency: string; cents: number; count: number }
    >();
    for (const { data } of approved) {
      const supplier = data.supplier!;
      const currency = data.currency!;
      const key = `${currency}|${supplier.toLowerCase()}`;
      const row = totals.get(key) ?? { supplier, currency, cents: 0, count: 0 };
      row.cents += cents(data.total!);
      row.count += 1;
      totals.set(key, row);
    }
    const rows = [...totals.values()]
      .sort((a, b) => a.currency.localeCompare(b.currency) || b.cents - a.cents)
      .map(({ cents, ...row }) => ({ ...row, total: cents / 100 }));
    res.json(rows);
  });

  router.get("/export.csv", async (req, res) => {
    const approved = (await Invoice.find({
      owner: req.user._id,
      status: "approved",
    })) as InvoiceDoc[];
    const lines = [
      ["Supplier", "Invoice number", "Date", "Currency", "Tax", "Total"]
        .map(csvCell)
        .join(","),
    ];
    for (const { data: d } of approved) {
      lines.push(
        [d.supplier, d.invoiceNumber, d.invoiceDate, d.currency, d.tax, d.total]
          .map(csvCell)
          .join(","),
      );
    }
    res.attachment("invoices.csv").type("text/csv").send(lines.join("\r\n"));
  });

  router.get("/:id/file", async (req, res) => {
    const { id } = idParams.parse(req.params);
    const invoice = await Invoice.findOne({
      _id: id,
      owner: req.user._id,
    }).select("+file");
    if (!invoice) return res.status(404).json({ error: "Invoice not found" });
    res.type(invoice.mimeType).send(invoice.file);
  });

  router.put("/:id", async (req, res) => {
    const { id } = idParams.parse(req.params);
    const data = invoiceData.parse(req.body);
    const { matchedCount } = await Invoice.updateOne(
      { _id: id, owner: req.user._id, status: "review" },
      { $set: { data, duplicateKey: duplicateKey(data) } },
    );
    if (!matchedCount)
      return res
        .status(404)
        .json({ error: "Invoice not found, or already approved" });
    res.json(await withIssues((await Invoice.findById(id)) as InvoiceDoc));
  });

  router.post("/:id/approve", async (req, res) => {
    const { id } = idParams.parse(req.params);
    const invoice = await Invoice.findOne({ _id: id, owner: req.user._id });
    if (!invoice) return res.status(404).json({ error: "Invoice not found" });
    const { issues } = await withIssues(invoice as InvoiceDoc);
    if (issues.length > 0) {
      return res
        .status(409)
        .json({ error: `Fix this first: ${issues[0].message}` });
    }
    const { matchedCount } = await Invoice.updateOne(
      {
        _id: id,
        updatedAt: invoice.updatedAt,
      },
      { $set: { status: "approved" } },
    );
    if (!matchedCount)
      return res
        .status(409)
        .json({ error: "This invoice just changed. check it again" });
    res.json(await withIssues((await Invoice.findById(id)) as InvoiceDoc));
  });

  router.delete("/:id", async (req, res) => {
    const { id } = idParams.parse(req.params);
    const { deletedCount } = await Invoice.deleteOne({
      _id: id,
      owner: req.user._id,
    });
    if (!deletedCount)
      return res.status(404).json({ error: "Invoice not found" });
    res.sendStatus(204);
  });

  return router;
}
