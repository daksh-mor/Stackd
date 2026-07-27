/**
 * Texas Hold'em betting engine for a single hand. Pure functions only:
 * every transition returns a fresh HandState and never mutates its input.
 *
 * Rules implemented (the ones competitors get wrong):
 * - Min bet = BB; min raise = size of the previous bet/raise increment.
 * - A short all-in raise does NOT reopen betting for players who already
 *   acted since the last full raise (they may only call or fold).
 * - Nominal blinds: a short blind post is all-in for less, but the amount
 *   to call remains the full big blind.
 * - Layered side pots with per-pot eligibility, folded chips included.
 * - Uncalled bet excess refunded as soon as no further betting is possible.
 * - Heads-up: button posts SB, acts first preflop, last postflop.
 * - Split pots: odd chips go to the first eligible seats left of the button.
 */

import type {
  HandPlayer,
  HandState,
  LegalActions,
  PlayerAction,
  Pot,
  Street,
} from './types';

const STREETS: Street[] = ['preflop', 'flop', 'turn', 'river'];

export interface StartHandInput {
  handNumber: number;
  /** In ring/seat order. Non-participating entries keep the seats aligned. */
  players: { id: string; stack: number; participating: boolean }[];
  buttonIndex: number;
  smallBlind: number;
  bigBlind: number;
}

// ---------------------------------------------------------------------------
// Helpers

function cloneHand(s: HandState): HandState {
  return {
    ...s,
    players: s.players.map((p) => ({ ...p })),
    pots: s.pots.map((p) => ({ amount: p.amount, eligible: [...p.eligible] })),
    payouts: s.payouts.map((p) => ({ ...p })),
    uncalledRefund: s.uncalledRefund ? { ...s.uncalledRefund } : null,
  };
}

function isLive(p: HandPlayer): boolean {
  return p.status === 'active' || p.status === 'allin';
}

/** First index after `start` (wrapping, may return `start` itself last) matching pred. */
function nextIndexWhere(
  players: HandPlayer[],
  start: number,
  pred: (p: HandPlayer) => boolean,
): number | null {
  const n = players.length;
  for (let step = 1; step <= n; step++) {
    const i = (start + step) % n;
    if (pred(players[i])) return i;
  }
  return null;
}

function nextActiveIndex(s: HandState, start: number): number | null {
  return nextIndexWhere(s.players, start, (p) => p.status === 'active');
}

/** Commit chips from a player's stack toward the current street. */
function commit(p: HandPlayer, amount: number): void {
  const pay = Math.min(amount, p.stack);
  p.stack -= pay;
  p.committed += pay;
  p.totalCommitted += pay;
  if (p.stack === 0) p.status = 'allin';
}

function livePlayers(s: HandState): HandPlayer[] {
  return s.players.filter(isLive);
}

function potTotal(s: HandState): number {
  return s.players.reduce((sum, p) => sum + p.totalCommitted, 0);
}

/**
 * A player is effectively matched when they cover the current bet, or when no
 * live opponent has committed more than them (a nominal short-blind gap that
 * nobody can contest — e.g. heads-up versus a BB all-in below the blind).
 */
function effectivelyMatched(s: HandState, p: HandPlayer): boolean {
  if (p.committed >= s.currentBet) return true;
  let maxOther = 0;
  for (const q of s.players) {
    if (q !== p && isLive(q) && q.committed > maxOther) maxOther = q.committed;
  }
  return p.committed >= maxOther;
}

/**
 * A betting round is closed when every active player has matched the current
 * bet and has acted since the last full raise. A lone active player facing
 * only all-ins holds a meaningless option, so the round closes immediately.
 */
function bettingClosed(s: HandState): boolean {
  const active = s.players.filter((p) => p.status === 'active');
  if (active.length === 0) return true;
  if (!active.every((p) => effectivelyMatched(s, p))) return false;
  if (active.every((p) => p.actedSinceFullRaise)) return true;
  return active.length === 1;
}

/**
 * Refund the uncalled portion of the top commitment (nobody matched it, so it
 * was never at risk). Only a LIVE player's excess is refunded — a folded
 * player's chips are dead money and stay in the pot (e.g. a folded blind that
 * exceeds a shorter all-in). Safe to call repeatedly.
 */
function refundUncalled(s: HandState): void {
  let top: HandPlayer | null = null;
  let secondTotal = 0;
  for (const p of s.players) {
    if (top === null || p.totalCommitted > top.totalCommitted) {
      secondTotal = top ? top.totalCommitted : 0;
      top = p;
    } else if (p.totalCommitted > secondTotal) {
      secondTotal = p.totalCommitted;
    }
  }
  if (!top || !isLive(top)) return;
  const excess = top.totalCommitted - secondTotal;
  if (excess <= 0) return;
  top.stack += excess;
  top.totalCommitted -= excess;
  top.committed = Math.max(0, top.committed - excess);
  if (top.status === 'allin' && top.stack > 0) top.status = 'active';
  s.uncalledRefund = { playerId: top.id, amount: excess };
}

/** Layered pots over total commitments; eligibility = non-folded who covered the layer. */
export function computePots(players: HandPlayer[]): Pot[] {
  const liveTotals = players
    .filter((p) => isLive(p) && p.totalCommitted > 0)
    .map((p) => p.totalCommitted);
  const levels = [...new Set(liveTotals)].sort((a, b) => a - b);
  const pots: Pot[] = [];
  let prev = 0;
  for (const level of levels) {
    let amount = 0;
    for (const p of players) {
      amount += Math.max(0, Math.min(p.totalCommitted, level) - prev);
    }
    const eligible = players
      .filter((p) => isLive(p) && p.totalCommitted >= level)
      .map((p) => p.id);
    if (amount > 0) pots.push({ amount, eligible });
    prev = level;
  }
  return pots;
}

function enterShowdown(s: HandState): void {
  refundUncalled(s);
  s.pots = computePots(s.players);
  s.phase = 'showdown';
  s.actingIndex = null;
}

/** The pot has been fully paid out; commitments are consumed. */
function clearCommitments(s: HandState): void {
  for (const p of s.players) {
    p.committed = 0;
    p.totalCommitted = 0;
  }
}

/** Hand ends because a single non-folded player remains. */
function settleFoldWin(s: HandState): void {
  refundUncalled(s);
  const winner = s.players.find(isLive);
  if (!winner) throw new Error('fold-win with no live player');
  const total = potTotal(s);
  winner.stack += total;
  if (winner.status === 'allin') winner.status = 'active';
  s.payouts = [{ playerId: winner.id, amount: total }];
  s.pots = [];
  clearCommitments(s);
  s.phase = 'complete';
  s.wonWithoutShowdown = true;
  s.actingIndex = null;
}

function closeBettingRound(s: HandState): void {
  s.actingIndex = null;
  if (s.street === 'river') {
    enterShowdown(s);
    return;
  }
  // No betting possible on any later street -> the top bet can never be
  // called, refund it now so the displayed pot is exact during the run-out.
  const activeCount = s.players.filter((p) => p.status === 'active').length;
  if (activeCount <= 1) refundUncalled(s);
  s.phase = 'awaiting-deal';
}

function advanceTurnOrClose(s: HandState, fromIndex: number): void {
  if (livePlayers(s).length === 1) {
    settleFoldWin(s);
    return;
  }
  if (bettingClosed(s)) {
    closeBettingRound(s);
    return;
  }
  const next = nextActiveIndex(s, fromIndex);
  if (next === null) {
    closeBettingRound(s);
    return;
  }
  s.actingIndex = next;
}

// ---------------------------------------------------------------------------
// Public API

export function startHand(input: StartHandInput): HandState {
  const { handNumber, buttonIndex, smallBlind, bigBlind } = input;
  if (!Number.isInteger(smallBlind) || smallBlind < 1) throw new Error('bad small blind');
  if (!Number.isInteger(bigBlind) || bigBlind < smallBlind) throw new Error('bad big blind');

  const players: HandPlayer[] = input.players.map((p) => ({
    id: p.id,
    stack: p.stack,
    committed: 0,
    totalCommitted: 0,
    status: p.participating && p.stack > 0 ? 'active' : 'out',
    actedSinceFullRaise: false,
  }));

  const dealt = players.filter((p) => p.status !== 'out');
  if (dealt.length < 2) throw new Error('need at least 2 players with chips');
  if (players[buttonIndex]?.status === 'out') throw new Error('button on non-participating player');

  const s: HandState = {
    handNumber,
    buttonIndex,
    smallBlind,
    bigBlind,
    street: 'preflop',
    phase: 'betting',
    players,
    currentBet: bigBlind,
    minRaiseIncrement: bigBlind,
    actingIndex: null,
    pots: [],
    uncalledRefund: null,
    payouts: [],
    wonWithoutShowdown: false,
  };

  const headsUp = dealt.length === 2;
  const inHand = (p: HandPlayer) => p.status !== 'out';
  const sbIndex = headsUp
    ? buttonIndex
    : nextIndexWhere(players, buttonIndex, inHand)!;
  const bbIndex = nextIndexWhere(players, sbIndex, inHand)!;

  commit(players[sbIndex], smallBlind); // short post = all-in for less
  commit(players[bbIndex], bigBlind);

  if (bettingClosed(s)) {
    closeBettingRound(s);
  } else {
    // Preflop: first to act is left of the BB (heads-up: the button).
    const first = nextActiveIndex(s, bbIndex);
    if (first === null) {
      closeBettingRound(s);
    } else {
      s.actingIndex = first;
    }
  }
  return s;
}

export function legalActions(s: HandState): LegalActions {
  if (s.phase !== 'betting' || s.actingIndex === null) {
    throw new Error('no player to act');
  }
  const p = s.players[s.actingIndex];
  const owe = s.currentBet - p.committed;
  const maxRaiseTo = p.committed + p.stack;
  const fullMinRaiseTo = s.currentBet + s.minRaiseIncrement;
  const canRaise = !p.actedSinceFullRaise && maxRaiseTo > s.currentBet;
  const minRaiseTo = Math.min(fullMinRaiseTo, maxRaiseTo);
  const pot = potTotal(s);
  const potRaiseTo = Math.min(
    Math.max(s.currentBet + pot + Math.max(owe, 0), minRaiseTo),
    maxRaiseTo,
  );
  return {
    playerId: p.id,
    canFold: true,
    canCheck: owe === 0,
    canCall: owe > 0,
    callAmount: Math.min(owe, p.stack),
    callIsAllIn: owe >= p.stack,
    canRaise,
    minRaiseTo,
    maxRaiseTo,
    potRaiseTo,
    potSize: pot,
  };
}

export function applyAction(prev: HandState, action: PlayerAction): HandState {
  if (prev.phase !== 'betting' || prev.actingIndex === null) {
    throw new Error('not in a betting phase');
  }
  const s = cloneHand(prev);
  const idx = s.actingIndex!;
  const p = s.players[idx];
  if (p.status !== 'active') throw new Error('acting player is not active');
  const owe = s.currentBet - p.committed;

  const doRaiseTo = (to: number) => {
    if (!Number.isInteger(to)) throw new Error('raise must be an integer');
    if (p.actedSinceFullRaise) {
      throw new Error('betting was not reopened for this player');
    }
    const maxTo = p.committed + p.stack;
    if (to <= s.currentBet) throw new Error('raise must exceed current bet');
    if (to > maxTo) throw new Error('raise exceeds stack');
    const increment = to - s.currentBet;
    const isFullRaise = increment >= s.minRaiseIncrement;
    if (!isFullRaise && to !== maxTo) {
      throw new Error('raise below minimum must be all-in');
    }
    commit(p, to - p.committed);
    s.currentBet = to;
    if (isFullRaise) {
      s.minRaiseIncrement = increment;
      for (const q of s.players) {
        if (q !== p) q.actedSinceFullRaise = false;
      }
    }
    p.actedSinceFullRaise = true;
  };

  switch (action.type) {
    case 'fold': {
      p.status = 'folded';
      break;
    }
    case 'check': {
      if (owe !== 0) throw new Error('cannot check facing a bet');
      p.actedSinceFullRaise = true;
      break;
    }
    case 'call': {
      if (owe <= 0) throw new Error('nothing to call');
      commit(p, owe); // short stacks call all-in for less automatically
      p.actedSinceFullRaise = true;
      break;
    }
    case 'raise': {
      doRaiseTo(action.to);
      break;
    }
    case 'allin': {
      const to = p.committed + p.stack;
      if (to <= s.currentBet) {
        // All-in that cannot even match the bet: it is a call for less.
        commit(p, p.stack);
        p.actedSinceFullRaise = true;
      } else {
        doRaiseTo(to);
      }
      break;
    }
    default: {
      const never: never = action;
      throw new Error(`unknown action ${JSON.stringify(never)}`);
    }
  }

  advanceTurnOrClose(s, idx);
  return s;
}

/** Humans dealt the next street; open its betting round (or run out). */
export function advanceStreet(prev: HandState): HandState {
  if (prev.phase !== 'awaiting-deal') throw new Error('not awaiting a deal');
  const s = cloneHand(prev);
  const streetIdx = STREETS.indexOf(s.street);
  if (streetIdx >= STREETS.length - 1) throw new Error('no street after river');
  s.street = STREETS[streetIdx + 1];
  s.currentBet = 0;
  s.minRaiseIncrement = s.bigBlind;
  for (const p of s.players) {
    p.committed = 0;
    p.actedSinceFullRaise = false;
  }
  const active = s.players.filter((p) => p.status === 'active');
  if (active.length >= 2) {
    s.phase = 'betting';
    // Postflop: first active player left of the button (heads-up: the BB).
    s.actingIndex = nextActiveIndex(s, s.buttonIndex);
  } else if (s.street === 'river') {
    enterShowdown(s);
  } else {
    s.phase = 'awaiting-deal';
    s.actingIndex = null;
  }
  return s;
}

/**
 * Award every pot. `winnersByPot[i]` lists the winner ids for `pots[i]`
 * (main pot first, same order as state.pots). Multiple winners split the
 * pot; odd chips go to the first eligible winners left of the button.
 */
export function awardPots(prev: HandState, winnersByPot: string[][]): HandState {
  if (prev.phase !== 'showdown') throw new Error('hand is not at showdown');
  if (winnersByPot.length !== prev.pots.length) {
    throw new Error('winners must be provided for every pot');
  }
  const s = cloneHand(prev);
  const n = s.players.length;
  const byId = new Map(s.players.map((p) => [p.id, p]));
  const won = new Map<string, number>();

  s.pots.forEach((pot, i) => {
    const ids = [...new Set(winnersByPot[i])];
    if (ids.length === 0) throw new Error(`no winner selected for pot ${i}`);
    for (const id of ids) {
      if (!pot.eligible.includes(id)) {
        throw new Error(`player ${id} is not eligible for pot ${i}`);
      }
    }
    // Odd chips: order winners by clockwise distance from the seat left of the button.
    const orderKey = (id: string) => {
      const idx = s.players.findIndex((p) => p.id === id);
      return (idx - s.buttonIndex - 1 + n) % n;
    };
    const ordered = [...ids].sort((a, b) => orderKey(a) - orderKey(b));
    const share = Math.floor(pot.amount / ordered.length);
    let remainder = pot.amount - share * ordered.length;
    for (const id of ordered) {
      const extra = remainder > 0 ? 1 : 0;
      remainder -= extra;
      won.set(id, (won.get(id) ?? 0) + share + extra);
    }
  });

  for (const [id, amount] of won) {
    const p = byId.get(id)!;
    p.stack += amount;
    if (p.status === 'allin') p.status = 'active';
  }
  s.payouts = [...won.entries()].map(([playerId, amount]) => ({ playerId, amount }));
  clearCommitments(s);
  s.phase = 'complete';
  s.actingIndex = null;
  return s;
}

/** Pots ordered for awarding: last side pot first, main pot last. */
export function awardOrder(s: HandState): number[] {
  return s.pots.map((_, i) => i).reverse();
}
