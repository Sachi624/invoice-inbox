import { useEffect, useState, type DragEvent } from "react";
import { api, messageOf, type Invoice, type User } from "./api";
import Summary from "./Summary";
import Review from "./Review";
import Icon from "./Icon";
import Logo from "./Logo";
import Status from "./Status";
import { money } from "./format";

type Props = { user: User; onLogout: () => void };

export default function Inbox({ user, onLogout }: Props) {
  const [invoices, setInvoices] = useState<Invoice[] | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [reading, setReading] = useState("");
  const [over, setOver] = useState(false);
  const [version, setVersion] = useState(0);
  const reload = () => setVersion((v) => v + 1);

  useEffect(() => {
    let current = true;
    api<Invoice[]>("/invoices")
      .then((list) => current && setInvoices(list))
      .catch((err) => current && setError(messageOf(err)));
    return () => {
      current = false;
    };
  }, [version]);

  async function upload(files: File[]) {
    setError("");
    for (const file of files) {
      setReading(file.name);
      const form = new FormData();
      form.append("file", file);
      try {
        await api<Invoice>("/invoices", "POST", form);
      } catch (err) {
        setError(`${file.name}: ${messageOf(err)}`);
      }
      reload();
    }
    setReading("");
  }

  function drop(event: DragEvent) {
    event.preventDefault();
    setOver(false);
    if (!reading) upload([...event.dataTransfer.files]);
  }

  const open = invoices?.find((i) => i.id === openId);
  if (open) {
    return (
      <Review
        key={open.id}
        invoice={open}
        onClose={() => {
          setOpenId(null);
          reload();
        }}
      />
    );
  }

  return (
    <>
      <header className="bar">
        <div className="bar-inner">
          <span className="brand">
            <Logo />
            Invoice Inbox
          </span>
          <span className="user">
            <span className="avatar" aria-hidden="true">
              {[...user.name][0]?.toUpperCase()}
            </span>
            <span className="user-name">{user.name}</span>
          </span>
          <button className="button solid" onClick={onLogout}>
            Log out
          </button>
        </div>
      </header>

      <main className="page">
        <h1>Invoices</h1>

        <label
          className={over ? "card upload over" : "card upload"}
          onDragOver={(e) => {
            e.preventDefault();
            setOver(!reading);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={drop}
        >
          <span className="upload-text" role="status">
            <strong>{reading ? `Reading ${reading}` : "Add invoices"}</strong>
            <span className="quiet">
              {reading
                ? "This can take a few seconds."
                : "Drop files here. PDF, PNG or JPEG, up to 2 MB each."}
            </span>
          </span>
          {reading ? (
            <span className="spinner" />
          ) : (
            <span className="button primary">
              <Icon name="upload" />
              Choose files
            </span>
          )}
          <input
            className="hidden"
            type="file"
            aria-label="Choose invoice files"
            accept=".pdf,.png,.jpg,.jpeg"
            multiple
            onChange={(e) => {
              const files = [...(e.currentTarget.files ?? [])];
              e.currentTarget.value = "";
              upload(files);
            }}
            disabled={Boolean(reading)}
          />
        </label>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}

        {invoices?.length === 0 && (
          <div className="card empty">
            <h2>No invoices yet</h2>
            <p className="quiet">Add your first one above to get started.</p>
          </div>
        )}
        {invoices && invoices.length > 0 && (
          <div className="card list">
            <table className="invoices">
              <thead>
                <tr>
                  <th>Supplier</th>
                  <th>Invoice number</th>
                  <th>Date</th>
                  <th className="num">Total</th>
                  <th>Status</th>
                  <td />
                </tr>
              </thead>
              <tbody>
                {invoices.map((invoice) => {
                  const { id, fileName, data } = invoice;
                  return (
                    <tr key={id}>
                      <td>
                        <button className="open" onClick={() => setOpenId(id)}>
                          {data.supplier ?? fileName}
                        </button>
                        <span className="meta">
                          {data.invoiceNumber && (
                            <span>{data.invoiceNumber}</span>
                          )}
                          {data.invoiceDate && (
                            <span className="date">{data.invoiceDate}</span>
                          )}
                          <Status invoice={invoice} />
                        </span>
                      </td>
                      <td>{data.invoiceNumber ?? "—"}</td>
                      <td>{data.invoiceDate ?? "—"}</td>
                      <td className="num">
                        {money(data.currency, data.total)}
                      </td>
                      <td>
                        <Status invoice={invoice} />
                      </td>
                      <td className="go">
                        <Icon name="chevron" />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <Summary version={version} />
      </main>
    </>
  );
}
