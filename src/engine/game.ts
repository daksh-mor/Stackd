/**
 * Game-level orchestration: table roster, button rotation, hand lifecycle,
 * rebuys, mid-game roster changes, and the final summary. Pure functions.
 */

import { advanceStreet, applyAction, awardPots, startHand } from './hand';
import { settle } from './settlement';
import type {
  GameConfig,
  GameState,
  GameSummary,
  PlayerAction,
  PlayerSummary,
  TablePlayer,
} from './types';

function cloneGame(g: GameState): GameState {
  return {
    ...g,
    config: { ...g.config },
    players: g.players.map((p) => ({ ...p })),
    // hand states are only ever replaced wholesale by pure functions
    hand: g.hand,
  };
}

function canPlay(p: TablePlayer): boolean {
  return p.inGame && p.stack > 0;
}

export function createGame(
  config: GameConfig,
  names: string[],
  firstButtonIndex: number,
): GameState {
  if (names.length < 2 || names.length > 9) throw new Error('2-9 players required');
  const players: TablePlayer[] = names.map((name, i) => ({
    id: `p${i + 1}`,
    name: name.trim() || `P${i + 1}`,
    stack: config.startingStack,
    buyInTotal: config.startingStack,
    buyIns: 1,
    cashedOut: 0,
    inGame: true,
  }));
  return {
    config,
    players,
    buttonIndex: firstButtonIndex % names.length,
    handNumber: 0,
    hand: null,
    phase: 'between',
  };
}

export function playersWithChips(g: GameState): TablePlayer[] {
  return g.players.filter(canPlay);
}

export function canStartHand(g: GameState): boolean {
  return g.phase === 'between' && playersWithChips(g).length >= 2;
}

export function startNextHand(prev: GameState): GameState {
  if (!canStartHand(prev)) throw new Error('cannot start a hand right now');
  const g = cloneGame(prev);
  const n = g.players.length;

  // Rotate the button clockwise, skipping busted / departed players.
  // The very first hand uses the configured button seat if it can play.
  let button = g.buttonIndex;
  const mustMove = g.handNumber > 0 || !canPlay(g.players[button]);
  if (mustMove) {
    for (let step = 1; step <= n; step++) {
      const i = (g.buttonIndex + step) % n;
      if (canPlay(g.players[i])) {
        button = i;
        break;
      }
    }
  }

  g.buttonIndex = button;
  g.handNumber += 1;
  g.hand = startHand({
    handNumber: g.handNumber,
    players: g.players.map((p) => ({ id: p.id, stack: p.stack, participating: canPlay(p) })),
    buttonIndex: button,
    smallBlind: g.config.smallBlind,
    bigBlind: g.config.bigBlind,
  });
  g.phase = 'hand';
  syncStacksFromHand(g);
  if (g.hand.phase === 'complete') finishHand(g);
  return g;
}

/** Keep table stacks mirroring the in-hand stacks so the UI reads one source. */
function syncStacksFromHand(g: GameState): void {
  if (!g.hand) return;
  const byId = new Map(g.hand.players.map((p) => [p.id, p]));
  for (const p of g.players) {
    const hp = byId.get(p.id);
    if (hp) p.stack = hp.stack;
  }
}

function finishHand(g: GameState): void {
  syncStacksFromHand(g);
  g.phase = 'between';
}

export function actInHand(prev: GameState, action: PlayerAction): GameState {
  if (prev.phase !== 'hand' || !prev.hand) throw new Error('no hand in progress');
  const g = cloneGame(prev);
  g.hand = applyAction(g.hand!, action);
  syncStacksFromHand(g);
  if (g.hand.phase === 'complete') finishHand(g);
  return g;
}

export function dealNextStreet(prev: GameState): GameState {
  if (prev.phase !== 'hand' || !prev.hand) throw new Error('no hand in progress');
  const g = cloneGame(prev);
  g.hand = advanceStreet(g.hand!);
  syncStacksFromHand(g);
  return g;
}

export function awardHandPots(prev: GameState, winnersByPot: string[][]): GameState {
  if (prev.phase !== 'hand' || !prev.hand) throw new Error('no hand in progress');
  const g = cloneGame(prev);
  g.hand = awardPots(g.hand!, winnersByPot);
  syncStacksFromHand(g);
  if (g.hand.phase === 'complete') finishHand(g);
  return g;
}

export function rebuy(prev: GameState, playerId: string, chips: number): GameState {
  if (prev.phase === 'hand') throw new Error('rebuy only between hands');
  if (!Number.isInteger(chips) || chips <= 0) throw new Error('bad rebuy amount');
  const g = cloneGame(prev);
  const p = g.players.find((q) => q.id === playerId);
  if (!p || !p.inGame) throw new Error('player not in game');
  p.stack += chips;
  p.buyInTotal += chips;
  p.buyIns += 1;
  return g;
}

export function addPlayer(prev: GameState, name: string, buyIn: number): GameState {
  if (prev.players.filter((p) => p.inGame).length >= 9) throw new Error('table is full');
  if (!Number.isInteger(buyIn) || buyIn <= 0) throw new Error('bad buy-in');
  const g = cloneGame(prev);
  g.players.push({
    id: `p${g.players.length + 1}`,
    name: name.trim() || `P${g.players.length + 1}`,
    stack: buyIn,
    buyInTotal: buyIn,
    buyIns: 1,
    cashedOut: 0,
    inGame: true,
  });
  return g;
}

export function isGameOver(g: GameState): boolean {
  return playersWithChips(g).length <= 1;
}

export function cashOut(prev: GameState, playerId: string): GameState {
  if (prev.phase === 'hand') throw new Error('cash out between hands');
  const g = cloneGame(prev);
  const p = g.players.find((q) => q.id === playerId);
  if (!p || !p.inGame) throw new Error('player not in game');
  p.cashedOut += p.stack;
  p.stack = 0;
  p.inGame = false;
  return g;
}

export function endGame(prev: GameState): GameState {
  if (prev.phase === 'hand') throw new Error('finish the hand first');
  const g = cloneGame(prev);
  g.phase = 'ended';
  return g;
}

export function summarize(g: GameState): GameSummary {
  const rate = g.config.chipValue;
  const players: PlayerSummary[] = g.players.map((p) => {
    const finalChips = p.stack + p.cashedOut;
    const netChips = finalChips - p.buyInTotal;
    return {
      playerId: p.id,
      name: p.name,
      buyInTotal: p.buyInTotal,
      buyIns: p.buyIns,
      finalChips,
      netChips,
      netMoney: rate != null ? netChips * rate : null,
    };
  });
  const transfers = settle(
    players.map((p) => ({ id: p.playerId, netChips: p.netChips })),
  );
  return { players, transfers, handsPlayed: g.handNumber };
}
