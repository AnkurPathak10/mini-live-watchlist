const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
});

const percent = new Intl.NumberFormat("en-IN", {
  style: "percent",
  signDisplay: "exceptZero",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatPrice(price: number): string {
  return inr.format(price);
}

export function formatChange(change: number): string {
  return percent.format(Number(change.toFixed(2)) / 100);
}
