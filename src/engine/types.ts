/**
 * Pure domain types for the Stackd poker engine.
 * No React / React Native imports allowed anywhere in src/engine.
 */

export type Street = 'preflop' | 'flop' | 'turn' | 'river';

/** Status of a player within the current hand. */
export type HandPlayerStatus =
  | 'active' // still live, can act
  | 'allin' // live but no chips behind
  | 'folded' // out of this hand
  | 'out'; // not dealt in (busted / sitting out / cashed out)

export interface HandPlayer {
  id: string;
  /** Chips behind (excludes chips already committed this hand). */
  stack: number;
  /** Chips committed on the current street. */
  committed: number;
  /** Chips committed for the whole hand (includes current street). */
  totalCommitted: number;
  status: HandPlayerStatus;
  /**
   * True once the player has voluntarily acted since the last FULL raise
   * on this street. A short all-in raise does not clear this flag, which is
   * exactly what prevents betting from being reopened for them.
   */
  actedSinceFullRaise: boolean;
}

export type HandPhase =
  | 'betting' // waiting for the acting player
  | 'awaiting-deal' // betting round closed; humans must deal next street
  | 'showdown' // river betting done; pots must be awarded manually
  | 'complete'; // chips distributed, ready for next hand

export interface Pot {
  amount: number;
  /** Player ids eligible to win this pot (non-folded, covered this layer). */
  eligible: string[];
}

export interface HandResultShare {
  playerId: string;
  amount: number;
}

export interface HandState {
  handNumber: number;
  /** Index into `players` of the dealer button. */
  buttonIndex: number;
  smallBlind: number;
  bigBlind: number;
  street: Street;
  phase: HandPhase;
  players: HandPlayer[];
  /** Highest total street commitment required to call (nominal BB preflop). */
  currentBet: number;
  /** Size of the last full bet/raise increment; the minimum for the next raise. */
  minRaiseIncrement: number;
  /** Index of the player to act, or null if betting is closed. */
  actingIndex: number | null;
  /**
   * Pots, main pot first, computed when the hand reaches showdown.
   * Empty until then.
   */
  pots: Pot[];
  /** Chips refunded as an uncalled bet at hand end (for UI messaging). */
  uncalledRefund: HandResultShare | null;
  /** Final payouts once phase === 'complete'. */
  payouts: HandResultShare[];
  /** True when the hand ended because everyone else folded. */
  wonWithoutShowdown: boolean;
}

export type PlayerAction =
  | { type: 'fold' }
  | { type: 'check' }
  | { type: 'call' }
  /** Raise TO a total street commitment (not the increment). */
  | { type: 'raise'; to: number }
  | { type: 'allin' };

export interface LegalActions {
  playerId: string;
  canFold: boolean;
  canCheck: boolean;
  canCall: boolean;
  /** Additional chips needed to call (already capped at stack). */
  callAmount: number;
  callIsAllIn: boolean;
  /** True if a raise (full or all-in) is currently permitted. */
  canRaise: boolean;
  /** Smallest legal raise-to. If stack is short, equals the all-in total. */
  minRaiseTo: number;
  /** committed + stack — the all-in raise-to. */
  maxRaiseTo: number;
  /** Suggested pot-size raise-to, clamped to [minRaiseTo, maxRaiseTo]. */
  potRaiseTo: number;
  /** Current total pot (all streets, including live bets). */
  potSize: number;
}

export interface GameConfig {
  smallBlind: number;
  bigBlind: number;
  startingStack: number;
  /** Money per single chip, or null when playing chips-only. */
  chipValue: number | null;
  currency: string;
}

export interface TablePlayer {
  id: string;
  name: string;
  /** Physical seat order (index in the players array is the ring order). */
  stack: number;
  /** Total chips bought in (initial + rebuys + top-ups). */
  buyInTotal: number;
  buyIns: number;
  /** Chips taken off the table when cashing out mid-game. */
  cashedOut: number;
  /** False once the player cashed out and left the game. */
  inGame: boolean;
}

export type GamePhase = 'between' | 'hand' | 'ended';

export interface GameState {
  config: GameConfig;
  players: TablePlayer[];
  /** Index into `players` of the current dealer button. */
  buttonIndex: number;
  handNumber: number;
  hand: HandState | null;
  phase: GamePhase;
}

export interface SettlementTransfer {
  fromId: string;
  toId: string;
  /** In money units (chips * chipValue), rounded to cents. */
  amount: number;
}

export interface PlayerSummary {
  playerId: string;
  name: string;
  buyInTotal: number;
  buyIns: number;
  finalChips: number; // stack + cashedOut
  netChips: number;
  netMoney: number | null;
}

export interface GameSummary {
  players: PlayerSummary[];
  transfers: SettlementTransfer[];
  handsPlayed: number;
}
