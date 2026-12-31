import { lazy, Suspense, useEffect, useRef, useState } from "react";
import {
  api,
  messageOf,
  type Invoice,
  type InvoiceData,
  type Item,
} from "./api";
import Icon from "./Icon";
import Status from "./Status";

// PDF.js is large, so load it only when a PDF is opened
const PdfPages = lazy(() => import("./PdfPages"));

type Props = { invoice: Invoice; onClose: () => void };
type TextField = "supplier" | "invoiceNumber" | "invoiceDate" | "currency";
const textFields: [TextField, string, string][] = [
  ["supplier", "Supplier", "text"],
  ["invoiceNumber", "Invoice number", "text"],
  ["invoiceDate", "Date", "date"],
  ["currency", "Currency", "text"],
];
const numberFields = [
  ["quantity", "Qty"],
  ["unitPrice", "Price"],
  ["amount", "Amount"],
] as const;
const toNumber = (value: string) => (value === "" ? null : Number(value));

export default function Review({ invoice, onClose }: Props) {
  const [saved, setSaved] = useState(invoice);
  const [data, setData] = useState<InvoiceData>(invoice.data);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const confirm = useRef<HTMLDialogElement>(null);
  const locked = saved.status === "approved";
  const fileUrl = `/api/invoices/${invoice.id}/file`;

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const invalid = (field: string) =>
    saved.issues.some((issue) => issue.field === field);

  const change = (part: Partial<InvoiceData>) => setData({ ...data, ...part });
  const changeItem = (index: number, part: Partial<Item>) =>
    change({
      items: data.items.map((item, i) =>
        i === index ? { ...item, ...part } : item,
      ),
    });

  async function run(action: () => Promise<void>) {
    setError("");
    setBusy(true);
    try {
      await action();
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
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
    <>
      <header className="bar">
        <div className="bar-inner">
          <button className="text-button back" onClick={onClose}>
            <Icon name="back" />
            Invoices
          </button>
        </div>
      </header>

      <main className="page wide">
        <div className="review-title">
          <h1>{invoice.fileName}</h1>
          <Status invoice={saved} />
        </div>

        <div className="review">
          <div className="card original">
            {invoice.mimeType === "application/pdf" ? (
              <Suspense
                fallback={<p className="pages-note quiet">Loading invoice...</p>}
              >
                <PdfPages url={fileUrl} />
              </Suspense>
            ) : (
              <img src={fileUrl} alt="Original invoice" />
            )}
          </div>

          <form
            className="card details"
            onSubmit={(e) => {
              e.preventDefault();
              run(save);
            }}
          >
            <div className="details-head">
              <h2>Details</h2>
              <a
                className="button solid"
                href={fileUrl}
                target="_blank"
                rel="noreferrer"
              >
                Open original
              </a>
            </div>
            {saved.readError && !locked && (
              <p className="notice">{saved.readError}</p>
            )}
            {saved.issues.length > 0 && !locked && (
              <div className="notice">
                <strong>Fix before approving</strong>
                <ul>
                  {saved.issues.map((i) => (
                    <li key={i.field + i.message}>{i.message}</li>
                  ))}
                </ul>
              </div>
            )}
            <fieldset disabled={locked}>
              <div className="pair">
                {textFields.map(([key, label, type]) => (
                  <label className="field" key={key}>
                    {label}
                    <input
                      className="input"
                      type={type}
                      aria-invalid={invalid(key)}
                      value={data[key] ?? ""}
                      onChange={(e) => change({ [key]: e.target.value || null })}
                    />
                    {saved.aiData && saved.aiData[key] !== data[key] && (
                      <small>AI read: {saved.aiData[key] ?? "nothing"}</small>
                    )}
                  </label>
                ))}
              </div>

              <h2 className="divided">Items</h2>
              <div className="items">
                {data.items.length > 0 && (
                  <div className="item item-head" aria-hidden="true">
                    <span>Item</span>
                    <span>Qty</span>
                    <span>Price</span>
                    <span>Amount</span>
                  </div>
                )}
                {data.items.map((item, i) => (
                  <div className="item" key={i}>
                    <label className="field">
                      <span>Item</span>
                      <input
                        className="input"
                        aria-label={`Item ${i + 1}`}
                        value={item.description}
                        onChange={(e) =>
                          changeItem(i, { description: e.target.value })
                        }
                      />
                    </label>
                    {numberFields.map(([key, label]) => (
                      <label className="field" key={key}>
                        <span>{label}</span>
                        <input
                          className="input"
                          aria-label={`${label}, item ${i + 1}`}
                          aria-invalid={key === "amount" && invalid(`items.${i}`)}
                          type="number"
                          step="any"
                          value={item[key]}
                          onChange={(e) =>
                            changeItem(i, { [key]: Number(e.target.value) })
                          }
                        />
                      </label>
                    ))}
                    <button
                      type="button"
                      className="remove"
                      aria-label={`Remove item ${i + 1}`}
                      onClick={() =>
                        change({ items: data.items.filter((_, n) => n !== i) })
                      }
                    >
                      ×
                    </button>
                  </div>
                ))}
                {!locked && (
                  <button
                    type="button"
                    className="button"
                    onClick={() =>
                      change({
                        items: [
                          ...data.items,
                          {
                            description: "",
                            quantity: 1,
                            unitPrice: 0,
                            amount: 0,
                          },
                        ],
                      })
                    }
                  >
                    Add item
                  </button>
                )}
              </div>

              <h2 className="divided">Totals</h2>
              <div className="pair">
                {(["tax", "total"] as const).map((key) => (
                  <label className="field" key={key}>
                    {key === "tax" ? "Tax" : "Total"}
                    <input
                      className="input"
                      type="number"
                      step="any"
                      aria-invalid={invalid(key)}
                      value={data[key] ?? ""}
                      onChange={(e) =>
                        change({ [key]: toNumber(e.target.value) })
                      }
                    />
                  </label>
                ))}
              </div>
            </fieldset>
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <div className="actions">
              {!locked && (
                <>
                  <button
                    type="button"
                    className="button primary"
                    disabled={busy}
                    onClick={() => run(approve)}
                  >
                    Approve
                  </button>
                  <button className="button" disabled={busy}>
                    Save and check
                  </button>
                </>
              )}
              <button
                type="button"
                className="button critical-quiet"
                aria-label="Delete invoice"
                title="Delete invoice"
                disabled={busy}
                onClick={() => confirm.current?.showModal()}
              >
                <Icon name="bin" />
              </button>
            </div>
          </form>
        </div>

        <dialog className="dialog" ref={confirm} aria-labelledby="delete-title">
          <h2 id="delete-title">Delete this invoice?</h2>
          <p>{invoice.fileName} will be removed. You can't undo this.</p>
          <div>
            <button
              type="button"
              className="button"
              onClick={() => confirm.current?.close()}
            >
              Cancel
            </button>
            <button
              type="button"
              className="button critical"
              onClick={() => {
                confirm.current?.close();
                run(remove);
              }}
            >
              Delete
            </button>
          </div>
        </dialog>
      </main>
    </>
  );
}
