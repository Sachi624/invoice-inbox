import { createHash } from "node:crypto";

export const samplesDir = new URL("../samples/", import.meta.url);
export const hashOf = (file: Buffer) =>
  createHash("sha256").update(file).digest("hex");
