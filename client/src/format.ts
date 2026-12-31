export function money(currency: string | null, amount: number | null) {
  if (amount === null) return "—";
  const number = amount.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return currency ? `${currency} ${number}` : number;
}
