/**
 * "Who pays whom": match losers to winners with a greedy largest-first pairing,
 * which produces at most (players - 1) transfers. Amounts are in CHIPS; the UI
 * multiplies by the chip-to-money rate when one was set.
 */

import type { SettlementTransfer } from './types';

export function settle(
  nets: { id: string; netChips: number }[],
): SettlementTransfer[] {
  const creditors = nets
    .filter((p) => p.netChips > 0)
    .map((p) => ({ id: p.id, left: p.netChips }))
    .sort((a, b) => b.left - a.left);
  const debtors = nets
    .filter((p) => p.netChips < 0)
    .map((p) => ({ id: p.id, left: -p.netChips }))
    .sort((a, b) => b.left - a.left);

  const transfers: SettlementTransfer[] = [];
  let ci = 0;
  let di = 0;
  while (ci < creditors.length && di < debtors.length) {
    const c = creditors[ci];
    const d = debtors[di];
    const amount = Math.min(c.left, d.left);
    if (amount > 0) transfers.push({ fromId: d.id, toId: c.id, amount });
    c.left -= amount;
    d.left -= amount;
    if (c.left === 0) ci++;
    if (d.left === 0) di++;
  }
  return transfers;
}
