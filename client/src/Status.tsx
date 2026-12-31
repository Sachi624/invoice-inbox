import type { Invoice } from "./api";

export default function Status({ invoice }: { invoice: Invoice }) {
  if (invoice.status === "approved")
    return <span className="status ok">Approved</span>;
  if (invoice.issues.length > 0)
    return <span className="status fix">{invoice.issues.length} to fix</span>;
  return <span className="status">Ready to approve</span>;
}
