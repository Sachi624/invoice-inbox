import { useEffect, useState, type ChangeEvent } from "react";
import { api, messageOf, type Invoice, type User } from "./api";
import Summary from "./Summary";
import Review from "./Review";

type Props = { user: User; onLogout: () => void };

export default function Inbox({ user, onLogout }: Props) {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [reading, setReading] = useState("");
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

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const files = [...(input.files ?? [])];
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
    input.value = "";
  }
  const open = invoices.find((i) => i.id === openId);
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
    <main>
      <header>
        <h1>Invoice Inbox</h1>
        <span>{user.name}</span>
        <button onClick={onLogout}>Log out</button>
      </header>

      <label className="upload">
        {reading
          ? `Reading ${reading}...`
          : "Upload invoices (PDF, PNG or JPEG, up to 2 MB"}
        <input
          type="file"
          accept=".pdf,.png,.jpg,.jpeg"
          multiple
          onChange={upload}
          disabled={Boolean(reading)}
        />
      </label>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      <table>
        <thead>
          <tr>
            <th>Supplier</th>
            <th>Number</th>
            <th>Date</th>
            <th className="num">Total</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {invoices.map(({ id, fileName, data, status, issues }) => (
            <tr key={id}>
              <td>
                <button className="link" onClick={() => setOpenId(id)}>
                  {data.supplier ?? fileName}
                </button>
              </td>
              <td>{data.invoiceNumber}</td>
              <td>{data.invoiceDate}</td>
              <td className="num">
                {data.currency} {data.total?.toFixed(2)}
              </td>
              <td>
                {status === "approved" ? (
                  <span className="tag ok">Approved</span>
                ) : issues.length > 0 ? (
                  <span className="tag warn">{issues.length} to fix</span>
                ) : (
                  <span className="tag">Ready to approve</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {invoices.length === 0 && (
        <p className="quiet">No invoices yet. Upload one to start</p>
      )}
      <Summary version={version} />
    </main>
  );
}
