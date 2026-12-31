import { useState } from "react";
import {
  api,
  messageOf,
  type Invoice,
  type InvoiceData,
  type Item,
} from "./api";

type Props = { invoice: Invoice; onClose: () => void };
type TextField = "supplier" | "invoiceNumber" | "invoiceDate" | "currency";
const textFields: [TextField, string, string][] = [
  ["supplier", "Supplier", "text"],
  ["invoiceNumber", "Invoice number", "text"],
  ["invoiceDate", "Date", "date"],
  ["currency", "Currency", "text"],
];
const toNumber = (value: string) => (value === "" ? null : Number(value));

export default function Review({ invoice, onClose }: Props) {
  const [saved, setSaved] = useState(invoice);
  const [data, setData] = useState<InvoiceData>(invoice.data);
  const [error, setError] = useState("");
  const locked = saved.status === "approved";
  const fileUrl = `/api/invoices/${invoice.id}/file`;

  const change = (part: Partial<InvoiceData>) => setData({ ...data, ...part });
  const changeItem = (index: number, part: Partial<Item>) =>
    change({
      items: data.items.map((item, i) =>
        i === index ? { ...item, ...part } : item,
      ),
    });

  async function run(action: () => Promise<void>) {
    setError("");
    try {
      await action();
    } catch (err) {
      setError(messageOf(err));
    }
  }
  const save = async () =>
    setSaved(await api<Invoice>(`/invoices/${invoice.id}`, "PUT", data));
  const approve = async () => {
    await save(); // so the server checks what is on the screen
    await api(`/invoices/${invoice.id}/approve`, "POST");
    onClose();
  };
  const remove = async () => {
    await api(`/invoices/${invoice.id}`, "DELETE");
    onClose();
  };

  return (
    <main>
      <header>
        <h1>{invoice.fileName}</h1>
        <button onClick={onClose}>Back to inbox</button>
      </header>
      <div className="review">
        {invoice.mimeType === "application/pdf" ? (
          <iframe
            src={fileUrl}
            title="Original invoice"
            width="600"
            height="700"
          />
        ) : (
          <img src={fileUrl} alt="Original invoice" width="600" />
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            run(save);
          }}
        >
          {saved.readError && <p className="error">{saved.readError}</p>}
          {saved.issues.length > 0 && (
            <ul className="issues">
              {saved.issues.map((i) => (
                <li key={i.field + i.message}>{i.message}</li>
              ))}
            </ul>
          )}
          <fieldset disabled={locked}>
            {textFields.map(([key, label, type]) => (
              <label key={key}>
                {label}
                <input
                  type={type}
                  value={data[key] ?? ""}
                  onChange={(e) => change({ [key]: e.target.value || null })}
                />
                {saved.aiData && saved.aiData[key] !== data[key] && (
                  <small>AI read: {saved.aiData[key] ?? "nothing"}</small>
                )}
              </label>
            ))}
            <div className="items">
              <span>Item</span>
              <span>Qty</span>
              <span>Price</span>
              <span>Amount</span>
              <span />
              {data.items.map((item, i) => (
                <div className="item" key={i}>
                  <input
                    aria-label={`Item ${i + 1}`}
                    value={item.description}
                    onChange={(e) =>
                      changeItem(i, { description: e.target.value })
                    }
                  />
                  {(["quantity", "unitPrice", "amount"] as const).map((key) => (
                    <input
                      key={key}
                      aria-label={`${key} ${i + 1}`}
                      type="number"
                      step="any"
                      value={item[key]}
                      onChange={(e) =>
                        changeItem(i, { [key]: Number(e.target.value) })
                      }
                    />
                  ))}
                  <button
                    type="button"
                    aria-label={`Remove item ${i + 1}`}
                    onClick={() =>
                      change({ items: data.items.filter((_, n) => n !== i) })
                    }
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() =>
                change({
                  items: [
                    ...data.items,
                    { description: "", quantity: 1, unitPrice: 0, amount: 0 },
                  ],
                })
              }
            >
              Add item
            </button>
            <label>
              Tax
              <input
                type="number"
                step="any"
                value={data.tax ?? ""}
                onChange={(e) => change({ tax: toNumber(e.target.value) })}
              />
            </label>
            <label>
              Total
              <input
                type="number"
                step="any"
                value={data.total ?? ""}
                onChange={(e) => change({ total: toNumber(e.target.value) })}
              />
            </label>
          </fieldset>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <div className="actions">
            {!locked && <button>Save and check</button>}
            {!locked && (
              <button
                type="button"
                className="primary"
                onClick={() => run(approve)}
              >
                Approve
              </button>
            )}
            <button type="button" onClick={() => run(remove)}>
              Delete
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}
