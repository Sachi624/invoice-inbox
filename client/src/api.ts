export type User = { id: string; name: string };
export type Item = {
  description: string;
  quantity: number;
  unitPrice: number;
  amount: number;
};
export type InvoiceData = {
  supplier: string | null;
  invoiceNumber: string | null;
  invoiceDate: string | null;
  currency: string | null;
  items: Item[];
  tax: number | null;
  total: number | null;
};
export type Invoice = {
  id: string;
  fileName: string;
  mimeType: string;
  status: "review" | "approved";
  readError: string | null;
  aiData: InvoiceData | null;
  data: InvoiceData;
  issues: { field: string; message: string }[];
};
export type SummaryRow = {
  supplier: string;
  currency: string;
  count: number;
  total: number;
};

export async function api<T>(
  path: string,
  method = "GET",
  body?: unknown,
): Promise<T> {
  const isFile = body instanceof FormData;
  const res = await fetch(`/api${path}`, {
    method,
    headers:
      body && !isFile ? { "Content-Type": "application/json" } : undefined,
    body: isFile ? body : body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 204) return undefined as T;
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Something went wrong");
  return data as T;
}

export const messageOf = (err: unknown) =>
  err instanceof Error ? err.message : "Something went wrong";
