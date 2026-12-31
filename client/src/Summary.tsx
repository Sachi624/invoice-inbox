import { useEffect, useState } from "react";
import { api, type SummaryRow } from "./api";

export default function Summary({ version }: { version: number }) {
  const [rows, setRows] = useState<SummaryRow[]>([]);

  useEffect(() => {
    api<SummaryRow[]>("/invoices/summary")
      .then(setRows)
      .catch(() => setRows([]));
  }, [version]);

  if (rows.length === 0) return null;
  const largest = (currency: string) =>
    Math.max(
      ...rows.filter((r) => r.currency === currency).map((r) => r.total),
    );

  return (
    <section>
      <header>
        <h2>Approved Spendings</h2>
        <a href="/api/invoices/export.csv">Download CSV</a>
      </header>
      <table>
        <tbody>
          {rows.map((r) => (
            <tr key={r.currency + r.supplier}>
              <td>{r.supplier}</td>
              <td className="bar">
                <div
                  style={{ width: `${(r.total / largest(r.currency)) * 100}%` }}
                />
              </td>
              <td className="num">
                {r.currency} {r.total.toFixed(2)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
