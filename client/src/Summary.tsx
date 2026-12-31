import { useEffect, useState } from "react";
import { api, type SummaryRow } from "./api";
import { money } from "./format";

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
    <section className="card list">
      <header className="section-head">
        <h2>Approved spending</h2>
        <a className="button" href="/api/invoices/export.csv">
          Download CSV
        </a>
      </header>
      <table className="summary">
        <tbody>
          {rows.map((r) => (
            <tr key={r.currency + r.supplier}>
              <td>{r.supplier}</td>
              <td>
                <div className="track">
                  <div
                    style={{
                      width: `${(r.total / largest(r.currency)) * 100}%`,
                    }}
                  />
                </div>
              </td>
              <td className="num">
                {money(r.currency, r.total)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
