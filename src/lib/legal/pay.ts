const AMOUNT = /(\d+(?:[.,]\d+)*)(?:\s*(juta|jt|million|ribu|rb|k)\b)?/gi;
const RANGE_GAP = /^\s*(?:-|–|s\/d|sd|sampai|hingga|to)\s*(?:(?:rp|idr)\.?\s*)?$/i;
const SCALE: Record<string, number> = { juta: 1e6, jt: 1e6, million: 1e6, ribu: 1e3, rb: 1e3, k: 1e3 };
const GROUPED = /^\d{1,3}([.,])\d{3}(?:\1\d{3})*(?:[.,]\d{1,2})?$/;

const SHORTER_PERIOD = /(?:per|\/)\s*(?:hari|jam|minggu|shift|proyek|project|day|hour|hr|week)\b|harian|mingguan|daily|hourly|weekly/i;
const EXTRA_PAY = /\+|\bplus\b|tunjangan|allowance|komisi|commission/i;
const OTHER_TERMS = /magang|internship|\bintern\b|part[- ]?time|paruh waktu|freelance|pekerja lepas/i;
const PERIOD_WINDOW = 25;
const EXTRA_WINDOW = 60;

function plainAmount(digits: string): number {
  if (GROUPED.test(digits)) return Number(digits.replace(/[.,]\d{1,2}$/, "").replace(/[.,]/g, ""));
  return /^\d+$/.test(digits) ? Number(digits) : NaN;
}

export function amountsIn(text: string): number[] {
  const found = [...text.matchAll(AMOUNT)];
  const amounts: number[] = [];
  let scale: number | undefined;
  for (let i = found.length - 1; i >= 0; i--) {
    const [whole, digits, unit] = found[i];
    const next = found[i + 1];
    const sharesUnit = next !== undefined && RANGE_GAP.test(text.slice(found[i].index + whole.length, next.index));
    if (unit) scale = SCALE[unit.toLowerCase()];
    else if (!sharesUnit) scale = undefined;
    const grouped = plainAmount(digits);
    amounts.unshift(scale && !(grouped >= scale) ? Number(digits.replace(",", ".")) * scale : grouped);
  }
  return amounts;
}

export function statesMonthlyPay(monthly: number, quote: string, adText: string): boolean {
  const ad = adText.toLowerCase().replace(/\s+/g, " ");
  const words = quote.toLowerCase().replace(/\s+/g, " ").trim();
  const at = ad.indexOf(words);
  if (at < 0 || OTHER_TERMS.test(ad)) return false;
  const end = at + words.length;
  if (SHORTER_PERIOD.test(words + ad.slice(end, end + PERIOD_WINDOW))) return false;
  if (EXTRA_PAY.test(words + ad.slice(end, end + EXTRA_WINDOW))) return false;
  return amountsIn(words).some((amount) => Math.abs(amount - monthly) < 1);
}
