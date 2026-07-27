import { describe, expect, it } from 'vitest';
import {
  actInHand,
  addPlayer,
  awardHandPots,
  canStartHand,
  cashOut,
  createGame,
  dealNextStreet,
  endGame,
  rebuy,
  startNextHand,
  summarize,
} from '../game';
import { settle } from '../settlement';
import type { GameConfig, GameState } from '../types';

const config: GameConfig = {
  smallBlind: 5,
  bigBlind: 10,
  startingStack: 1000,
  chipValue: null,
  currency: '$',
};

function newGame(n = 3, button = 0): GameState {
  return createGame(config, Array.from({ length: n }, (_, i) => `P${i + 1}`), button);
}

/** Fold everyone to the BB to finish a hand quickly. */
function foldOut(g: GameState): GameState {
  let s = g;
  while (s.phase === 'hand') {
    s = actInHand(s, { type: 'fold' });
  }
  return s;
}

describe('game lifecycle', () => {
  it('creates players with defaults and starts a hand', () => {
    const g = newGame();
    expect(g.players.map((p) => p.name)).toEqual(['P1', 'P2', 'P3']);
    expect(canStartHand(g)).toBe(true);
    const s = startNextHand(g);
    expect(s.phase).toBe('hand');
    expect(s.handNumber).toBe(1);
    expect(s.buttonIndex).toBe(0);
  });

  it('rotates the button clockwise between hands', () => {
    let g = startNextHand(newGame());
    g = foldOut(g);
    expect(g.phase).toBe('between');
    g = startNextHand(g);
    expect(g.buttonIndex).toBe(1);
    expect(g.handNumber).toBe(2);
  });

  it('button skips busted players', () => {
    let g = newGame(4);
    g.players[1].stack = 0; // p2 busted
    g = startNextHand(g); // hand 1, button 0 ok
    g = foldOut(g);
    g = startNextHand(g);
    expect(g.buttonIndex).toBe(2); // skipped p2
  });

  it('stacks sync back to the table after a hand', () => {
    let g = startNextHand(newGame());
    g = foldOut(g); // BB p3 wins the blinds
    expect(g.players.map((p) => p.stack)).toEqual([1000, 995, 1005]);
    const total = g.players.reduce((t, p) => t + p.stack, 0);
    expect(total).toBe(3000);
  });

  it('full hand through showdown via the game wrappers', () => {
    let g = startNextHand(newGame());
    g = actInHand(g, { type: 'call' });
    g = actInHand(g, { type: 'call' });
    g = actInHand(g, { type: 'check' });
    for (const _ of [1, 2, 3]) {
      g = dealNextStreet(g);
      g = actInHand(g, { type: 'check' });
      g = actInHand(g, { type: 'check' });
      g = actInHand(g, { type: 'check' });
    }
    expect(g.hand!.phase).toBe('showdown');
    g = awardHandPots(g, [['p2']]);
    expect(g.phase).toBe('between');
    expect(g.players[1].stack).toBe(1020);
  });
});

describe('roster management', () => {
  it('rebuy adds chips and counts buy-ins', () => {
    let g = newGame();
    g.players[0].stack = 0;
    g = rebuy(g, 'p1', 1000);
    expect(g.players[0].stack).toBe(1000);
    expect(g.players[0].buyIns).toBe(2);
    expect(g.players[0].buyInTotal).toBe(2000);
  });

  it('rejects rebuy during a hand', () => {
    const g = startNextHand(newGame());
    expect(() => rebuy(g, 'p1', 1000)).toThrow(/between hands/);
  });

  it('adds a player mid-game and mid-hand', () => {
    let g = startNextHand(newGame()); // phase === 'hand'
    g = addPlayer(g, 'Dana', 500);
    expect(g.players).toHaveLength(4);
    expect(g.players[3].id).toBe('p4');
    expect(g.players[3].stack).toBe(500);
    // new player is seated at table, but not in current active hand players
    expect(g.hand!.players).toHaveLength(3);

    // complete hand and start next hand -> new player gets dealt in
    g = foldOut(g);
    g = startNextHand(g);
    expect(g.hand!.players).toHaveLength(4);
  });

  it('caps the table at 9 players', () => {
    let g = newGame(9);
    expect(() => addPlayer(g, 'X', 500)).toThrow(/full/);
  });

  it('cash out removes the player but keeps their result', () => {
    let g = newGame();
    g.players[0].stack = 1500;
    g = cashOut(g, 'p1');
    expect(g.players[0].inGame).toBe(false);
    expect(g.players[0].stack).toBe(0);
    expect(g.players[0].cashedOut).toBe(1500);
    expect(canStartHand(g)).toBe(true); // two players remain
    const summary = summarize(endGame(g));
    expect(summary.players[0].netChips).toBe(500);
  });
});

describe('summary and settlement', () => {
  it('nets sum to zero and transfers cover exactly the nets', () => {
    let g = newGame(4);
    g.players[0].stack = 2500;
    g.players[1].stack = 300;
    g.players[2].stack = 1000;
    g.players[3].stack = 200;
    const summary = summarize(endGame(g));
    expect(summary.players.reduce((t, p) => t + p.netChips, 0)).toBe(0);
    const nets = new Map(summary.players.map((p) => [p.playerId, 0]));
    for (const t of summary.transfers) {
      nets.set(t.fromId, nets.get(t.fromId)! - t.amount);
      nets.set(t.toId, nets.get(t.toId)! + t.amount);
    }
    for (const p of summary.players) {
      expect(nets.get(p.playerId)).toBe(p.netChips);
    }
  });

  it('money values use the chip rate', () => {
    let g = createGame({ ...config, chipValue: 0.1 }, ['A', 'B'], 0);
    g.players[0].stack = 1400;
    g.players[1].stack = 600;
    const summary = summarize(endGame(g));
    expect(summary.players[0].netMoney).toBeCloseTo(40);
    expect(summary.players[1].netMoney).toBeCloseTo(-40);
  });

  it('greedy settlement produces at most n-1 transfers', () => {
    const transfers = settle([
      { id: 'a', netChips: 500 },
      { id: 'b', netChips: -300 },
      { id: 'c', netChips: -200 },
      { id: 'd', netChips: 0 },
    ]);
    expect(transfers).toEqual([
      { fromId: 'b', toId: 'a', amount: 300 },
      { fromId: 'c', toId: 'a', amount: 200 },
    ]);
  });
});
