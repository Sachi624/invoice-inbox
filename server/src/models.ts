import {
  Schema,
  model,
  type HydratedDocument,
  type InferSchemaType,
} from "mongoose";
import { InvoiceData, invoiceData } from "./invoice.js";

const userSchema = new Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true },
  passwordHash: { type: String, required: true, select: false },
});

const invoiceSchema = new Schema(
  {
    owner: { type: Schema.Types.ObjectId, ref: "User", required: true },
    fileName: { type: String, required: true },
    mimeType: { type: String, required: true },
    fileHash: { type: String, required: true },
    file: { type: Buffer, required: true, select: false },
    status: { type: String, enum: ["review", "approved"], default: "review" },
    readError: { type: String, default: null },
    aiData: { type: Schema.Types.Mixed, default: null },
    data: { type: Schema.Types.Mixed, required: true },
    duplicateKey: { type: String, default: null },
  },
  { timestamps: true },
);
invoiceSchema.index({ owner: 1, createdAt: -1 });

export const User = model("User", userSchema);
export const Invoice = model("Invoice", invoiceSchema);

export type UserDoc = HydratedDocument<InferSchemaType<typeof userSchema>>;
export type InvoiceDoc = HydratedDocument<
  Omit<InferSchemaType<typeof invoiceSchema>, "data"> & { data: InvoiceData }
>;
