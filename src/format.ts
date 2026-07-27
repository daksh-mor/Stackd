/** Compact chip formatting: 1000 -> 1,000 (chips are always integers). */
export function chips(n: number): string {
  return n.toLocaleString('en-US');
}

export function money(chipsAmount: number, rate: number, currency: string): string {
  const value = chipsAmount * rate;
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(value);
  const text = Number.isInteger(abs) ? abs.toLocaleString('en-US') : abs.toFixed(2);
  return `${sign}${currency}${text}`;
}
