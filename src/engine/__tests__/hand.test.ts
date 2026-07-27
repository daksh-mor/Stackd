import { describe, expect, it } from 'vitest';
import {
  advanceStreet,
  applyAction,
  awardOrder,
  awardPots,
  legalActions,
  startHand,
} from '../hand';
import type { HandState, PlayerAction } from '../types';

/** Build a hand: stacks in seat order; blinds 5/10 unless overridden. */
function h(stacks: number[], button = 0, sb = 5, bb = 10): HandState {
  return startHand({
    handNumber: 1,
    players: stacks.map((s, i) => ({ id: `p${i + 1}`, stack: s, participating: s > 0 })),
    buttonIndex: button,
    smallBlind: sb,
    bigBlind: bb,
  });
}

function act(s: HandState, a: PlayerAction['type'], to?: number): HandState {
  return applyAction(s, a === 'raise' ? { type: 'raise', to: to! } : ({ type: a } as PlayerAction));
}

const acting = (s: HandState) => s.players[s.actingIndex!].id;
const player = (s: HandState, id: string) => s.players.find((p) => p.id === id)!;
const totalChips = (s: HandState) =>
  s.players.reduce((t, p) => t + p.stack + p.totalCommitted, 0);

describe('blinds and order', () => {
  it('posts blinds and starts with UTG (3-handed: the button)', () => {
    const s = h([1000, 1000, 1000]); // button p1, SB p2, BB p3
    expect(player(s, 'p2').committed).toBe(5);
    expect(player(s, 'p3').committed).toBe(10);
    expect(s.currentBet).toBe(10);
    expect(s.minRaiseIncrement).toBe(10);
    expect(acting(s)).toBe('p1');
  });

  it('4-handed: UTG is left of BB', () => {
    const s = h([1000, 1000, 1000, 1000]); // btn p1, SB p2, BB p3, UTG p4
    expect(acting(s)).toBe('p4');
  });

  it('heads-up: button posts SB and acts first preflop', () => {
    const s = h([100, 100]); // button p1
    expect(player(s, 'p1').committed).toBe(5);
    expect(player(s, 'p2').committed).toBe(10);
    expect(acting(s)).toBe('p1');
  });

  it('heads-up: BB acts first postflop', () => {
    let s = h([100, 100]);
    s = act(s, 'call');
    s = act(s, 'check'); // BB option
    expect(s.phase).toBe('awaiting-deal');
    s = advanceStreet(s);
    expect(s.street).toBe('flop');
    expect(acting(s)).toBe('p2');
  });

  it('postflop order starts left of the button', () => {
    let s = h([1000, 1000, 1000]);
    s = act(s, 'call');
    s = act(s, 'call');
    s = act(s, 'check');
    s = advanceStreet(s);
    expect(acting(s)).toBe('p2'); // SB
  });

  it('BB gets the option and can raise', () => {
    let s = h([1000, 1000, 1000]);
    s = act(s, 'call'); // p1
    s = act(s, 'call'); // p2 completes
    expect(acting(s)).toBe('p3');
    const la = legalActions(s);
    expect(la.canCheck).toBe(true);
    expect(la.canRaise).toBe(true);
    s = act(s, 'raise', 25);
    expect(s.currentBet).toBe(25);
    expect(s.phase).toBe('betting'); // reopened for the limpers
    expect(acting(s)).toBe('p1');
  });
});

describe('min-raise rules', () => {
  it('min raise equals the previous raise increment', () => {
    let s = h([1000, 1000, 1000]);
    expect(legalActions(s).minRaiseTo).toBe(20); // over the 10 blind
    s = act(s, 'raise', 30); // increment 20
    expect(legalActions(s).minRaiseTo).toBe(50);
    s = act(s, 'raise', 100); // increment 70
    expect(legalActions(s).minRaiseTo).toBe(170);
  });

  it('rejects a raise below minimum that is not all-in', () => {
    let s = h([1000, 1000, 1000]);
    s = act(s, 'raise', 30);
    expect(() => act(s, 'raise', 40)).toThrow(/all-in/);
  });

  it('rejects non-integer and over-stack raises', () => {
    const s = h([1000, 1000, 1000]);
    expect(() => act(s, 'raise', 25.5)).toThrow(/integer/);
    expect(() => act(s, 'raise', 2000)).toThrow(/stack/);
  });

  it('postflop: min bet is the big blind', () => {
    let s = h([1000, 1000, 1000]);
    s = act(s, 'call');
    s = act(s, 'call');
    s = act(s, 'check');
    s = advanceStreet(s);
    expect(legalActions(s).minRaiseTo).toBe(10);
    expect(() => act(s, 'raise', 7)).toThrow();
    s = act(s, 'raise', 10); // a legal min bet
    expect(legalActions(s).minRaiseTo).toBe(20);
  });

  it('short all-in below the BB still sets the price and min raise adds a full BB', () => {
    let s = h([1000, 1000, 7], 2); // button p3 -> SB p1, BB p2, UTG p3(7)
    // preflop: p3 to act with 7 behind
    expect(acting(s)).toBe('p3');
    expect(() => act(s, 'raise', 7)).toThrow(); // 7 < currentBet 10, not a raise
    s = act(s, 'call'); // all-in for less (7)
    expect(player(s, 'p3').status).toBe('allin');
    expect(s.currentBet).toBe(10); // unchanged
    s = act(s, 'call'); // SB completes
    s = act(s, 'check');
    s = advanceStreet(s);
    // flop: p1 opens all-in-style short bet is impossible here (deep), so bet normal
    expect(legalActions(s).minRaiseTo).toBe(10);
  });

  it('check-raise is legal (a full bet reopens everyone)', () => {
    let s = h([1000, 1000, 1000]);
    s = act(s, 'call');
    s = act(s, 'call');
    s = act(s, 'check');
    s = advanceStreet(s);
    s = act(s, 'check'); // p2
    s = act(s, 'check'); // p3
    s = act(s, 'raise', 20); // p1 bets
    expect(acting(s)).toBe('p2');
    expect(legalActions(s).canRaise).toBe(true);
    s = act(s, 'raise', 60);
    expect(s.currentBet).toBe(60);
    expect(legalActions(s).minRaiseTo).toBe(100);
  });
});

describe('short all-in reopening rules', () => {
  it('a short all-in raise does NOT reopen betting for a player who already acted', () => {
    let s = h([1000, 1000, 37]); // button p1, SB p2, BB p3 (37)
    s = act(s, 'raise', 30); // p1, increment 20 -> full raise to 50 required
    s = act(s, 'fold'); // p2
    s = act(s, 'allin'); // p3 to 37: short raise (increment 7)
    expect(s.currentBet).toBe(37);
    expect(acting(s)).toBe('p1');
    const la = legalActions(s);
    expect(la.canRaise).toBe(false);
    expect(la.canCall).toBe(true);
    expect(la.callAmount).toBe(7);
    expect(() => act(s, 'raise', 60)).toThrow(/not reopened/);
    expect(() => act(s, 'allin')).toThrow(/not reopened/);
    s = act(s, 'call');
    expect(s.phase).toBe('awaiting-deal');
  });

  it('a full all-in raise DOES reopen betting', () => {
    let s = h([1000, 1000, 65]); // BB p3 has 65
    s = act(s, 'raise', 30); // increment 20
    s = act(s, 'fold');
    s = act(s, 'allin'); // to 65, increment 35 >= 20: full raise
    expect(acting(s)).toBe('p1');
    const la = legalActions(s);
    expect(la.canRaise).toBe(true);
    expect(la.minRaiseTo).toBe(100); // 65 + 35
  });

  it('players yet to act can still raise over a short all-in (min = allin + last full increment)', () => {
    let s = h([1000, 42, 1000, 1000]); // btn p1, SB p2(42), BB p3, UTG p4
    s = act(s, 'raise', 30); // p4 opens, increment 20
    s = act(s, 'fold'); // p1
    s = act(s, 'allin'); // p2 to 42: short
    expect(acting(s)).toBe('p3');
    const la = legalActions(s);
    expect(la.canRaise).toBe(true); // p3 has not acted since the full raise
    expect(la.minRaiseTo).toBe(62); // 42 + 20
    s = act(s, 'raise', 62);
    expect(acting(s)).toBe('p4');
    expect(legalActions(s).canRaise).toBe(true); // p3's raise was full
  });

  it('two consecutive short all-ins still do not reopen (no cumulative reopening)', () => {
    let s = h([1000, 42, 55, 1000]); // SB p2=42, BB p3=55
    s = act(s, 'raise', 30); // p4 increment 20
    s = act(s, 'fold'); // p1
    s = act(s, 'allin'); // p2 to 42 (short)
    s = act(s, 'allin'); // p3 to 55 (increment 13, short)
    expect(acting(s)).toBe('p4');
    const la = legalActions(s);
    expect(la.canRaise).toBe(false);
    expect(la.callAmount).toBe(25);
  });
});

describe('blind shortfalls', () => {
  it('BB all-in for less: price to call stays the full BB', () => {
    let s = h([1000, 1000, 4, 1000]); // btn p1, SB p2, BB p3(4), UTG p4
    expect(player(s, 'p3').status).toBe('allin');
    expect(s.currentBet).toBe(10);
    expect(acting(s)).toBe('p4');
    expect(legalActions(s).callAmount).toBe(10);
    s = act(s, 'call'); // p4
    s = act(s, 'call'); // p1
    s = act(s, 'call'); // p2 completes to 10
    expect(s.phase).toBe('awaiting-deal');
    s = advanceStreet(s);
    s = act(s, 'check');
    s = act(s, 'check');
    s = act(s, 'check');
    s = advanceStreet(s);
    s = act(s, 'check');
    s = act(s, 'check');
    s = act(s, 'check');
    s = advanceStreet(s);
    s = act(s, 'check');
    s = act(s, 'check');
    s = act(s, 'check');
    expect(s.phase).toBe('showdown');
    expect(s.pots).toEqual([
      { amount: 16, eligible: ['p1', 'p2', 'p3', 'p4'] }, // 4 x 4
      { amount: 18, eligible: ['p1', 'p2', 'p4'] }, // 6 x 3
    ]);
    expect(awardOrder(s)).toEqual([1, 0]);
  });

  it('SB all-in for less', () => {
    const s = h([1000, 3, 1000], 0); // SB p2 has 3
    expect(player(s, 'p2').status).toBe('allin');
    expect(player(s, 'p2').committed).toBe(3);
    expect(s.currentBet).toBe(10);
    expect(acting(s)).toBe('p1');
  });

  it('heads-up with BB shorter than the blind runs out immediately after blinds', () => {
    const s = h([100, 4]); // button/SB p1, BB p2 all-in at 4
    // p1 owes nothing beyond what p2 can win; round auto-closes with refund
    expect(s.phase).toBe('awaiting-deal');
    expect(player(s, 'p1').totalCommitted).toBe(4);
    expect(s.uncalledRefund).toEqual({ playerId: 'p1', amount: 1 });
  });

  it('heads-up short BB where button folds: dead blind stays in the pot', () => {
    // button/SB posts 5 and folds; BB was all-in for 4. Folded chips are dead:
    // BB simply wins the whole 9.
    let s = h([100, 4], 0, 5, 10);
    // In this construction betting auto-closed (p1 refunded 1, pot 8).
    // Rebuild with a bigger SB gap so p1 actually faces a decision:
    s = h([100, 8], 0, 5, 10); // BB all-in 8, p1 posted 5, owes 3
    expect(s.phase).toBe('betting');
    expect(acting(s)).toBe('p1');
    s = act(s, 'fold');
    expect(s.phase).toBe('complete');
    expect(s.wonWithoutShowdown).toBe(true);
    // p2's uncalled 3 over the dead 5 comes back as a refund; the folder gets nothing
    expect(s.uncalledRefund).toEqual({ playerId: 'p2', amount: 3 });
    expect(s.payouts).toEqual([{ playerId: 'p2', amount: 10 }]);
    expect(player(s, 'p2').stack).toBe(13);
    expect(player(s, 'p1').stack).toBe(95);
  });

  it('both blinds all-in from posting: instant run-out with refund of the unmatchable part', () => {
    const s = h([3, 7], 0, 5, 10); // SB/button p1 all-in 3, BB p2 all-in 7
    expect(s.phase).toBe('awaiting-deal');
    expect(s.uncalledRefund).toEqual({ playerId: 'p2', amount: 4 });
    expect(totalChips(s)).toBe(10);
    let t = advanceStreet(s);
    t = advanceStreet(t);
    t = advanceStreet(t);
    expect(t.phase).toBe('showdown');
    expect(t.pots).toEqual([{ amount: 6, eligible: ['p1', 'p2'] }]);
  });
});

describe('side pots and refunds', () => {
  it('layers side pots for multiple all-ins and refunds the uncalled top', () => {
    let s = h([100, 60, 30]); // btn p1, SB p2, BB p3
    s = act(s, 'allin'); // p1 to 100
    s = act(s, 'allin'); // p2 calls all-in 60
    s = act(s, 'allin'); // p3 calls all-in 30
    expect(s.phase).toBe('awaiting-deal');
    expect(s.uncalledRefund).toEqual({ playerId: 'p1', amount: 40 });
    expect(player(s, 'p1').stack).toBe(40);
    s = advanceStreet(s);
    s = advanceStreet(s);
    s = advanceStreet(s);
    expect(s.phase).toBe('showdown');
    expect(s.pots).toEqual([
      { amount: 90, eligible: ['p1', 'p2', 'p3'] },
      { amount: 60, eligible: ['p1', 'p2'] },
    ]);
    // shortest stack wins the main, middle wins the side
    const done = awardPots(s, [['p3'], ['p2']]);
    expect(player(done, 'p1').stack).toBe(40);
    expect(player(done, 'p2').stack).toBe(60);
    expect(player(done, 'p3').stack).toBe(90);
    expect(totalChips(done)).toBe(190);
  });

  it('a call for less produces an immediate refund of the excess', () => {
    let s = h([1000, 1000, 40]);
    s = act(s, 'raise', 200); // p1
    s = act(s, 'fold'); // p2
    s = act(s, 'call'); // p3 all-in for 40 total
    expect(s.phase).toBe('awaiting-deal');
    expect(s.uncalledRefund).toEqual({ playerId: 'p1', amount: 160 });
    expect(player(s, 'p1').totalCommitted).toBe(40);
    // run out: single pot with the folded SB's 5 included
    let t = advanceStreet(s);
    t = advanceStreet(t);
    t = advanceStreet(t);
    expect(t.pots).toEqual([{ amount: 85, eligible: ['p1', 'p3'] }]);
  });

  it('dead money folded above an all-in forms a single-eligible side layer', () => {
    let s = h([1000, 250, 1000]); // btn p1, SB p2(250), BB p3
    s = act(s, 'raise', 300); // p1
    s = act(s, 'allin'); // p2 calls all-in 250
    s = act(s, 'call'); // p3 calls 300
    expect(s.phase).toBe('awaiting-deal');
    s = advanceStreet(s);
    // flop: p3 acts first (left of button)
    s = act(s, 'check'); // p3
    s = act(s, 'raise', 100); // p1 bets
    s = act(s, 'fold'); // p3 folds: p1's flop bet is uncalled -> refunded
    expect(s.phase).toBe('awaiting-deal'); // p2 (all-in) still contests
    expect(s.uncalledRefund).toEqual({ playerId: 'p1', amount: 100 });
    s = advanceStreet(s);
    s = advanceStreet(s);
    expect(s.phase).toBe('showdown');
    expect(s.pots).toEqual([
      { amount: 750, eligible: ['p1', 'p2'] }, // 250 x 3
      { amount: 100, eligible: ['p1'] }, // p3's dead 50 over 250 + p1's matching 50
    ]);
    const done = awardPots(s, [['p2'], ['p1']]);
    expect(player(done, 'p2').stack).toBe(750);
    expect(player(done, 'p1').stack).toBe(800); // 1000 - 300 + 100
    expect(player(done, 'p3').stack).toBe(700);
    expect(totalChips(done)).toBe(2250);
  });

  it('folded chips stay in the pots as dead money', () => {
    let s = h([1000, 1000, 1000, 40]); // btn p1, SB p2, BB p3, UTG p4(40)
    s = act(s, 'allin'); // p4 to 40 (full raise: increment 30)
    s = act(s, 'raise', 200); // p1
    s = act(s, 'fold'); // p2 (5 dead)
    s = act(s, 'call'); // p3 calls 200
    expect(s.phase).toBe('awaiting-deal');
    s = advanceStreet(s);
    // p1 and p3 still active on the flop
    expect(s.phase).toBe('betting');
    s = act(s, 'check'); // p3 first (left of button)
    s = act(s, 'check'); // p1
    s = advanceStreet(s);
    s = act(s, 'check');
    s = act(s, 'check');
    s = advanceStreet(s);
    s = act(s, 'check');
    s = act(s, 'check');
    expect(s.phase).toBe('showdown');
    expect(s.pots).toEqual([
      { amount: 125, eligible: ['p1', 'p3', 'p4'] }, // 40*3 + dead 5
      { amount: 320, eligible: ['p1', 'p3'] }, // (200-40)*2
    ]);
    expect(totalChips(s)).toBe(3040);
  });
});

describe('fold-outs', () => {
  it('everyone folds preflop: BB wins blinds instantly, no showdown', () => {
    let s = h([1000, 1000, 1000]);
    s = act(s, 'fold'); // p1
    s = act(s, 'fold'); // p2
    expect(s.phase).toBe('complete');
    expect(s.wonWithoutShowdown).toBe(true);
    expect(player(s, 'p3').stack).toBe(1005);
    expect(player(s, 'p2').stack).toBe(995);
    expect(totalChips(s)).toBe(3000);
  });

  it('bet takes it down mid-hand with refund of the uncalled bet', () => {
    let s = h([1000, 1000, 1000]);
    s = act(s, 'call');
    s = act(s, 'call');
    s = act(s, 'check');
    s = advanceStreet(s);
    s = act(s, 'raise', 80); // p2 bets flop
    s = act(s, 'fold');
    s = act(s, 'fold');
    expect(s.phase).toBe('complete');
    expect(s.uncalledRefund).toEqual({ playerId: 'p2', amount: 80 });
    expect(player(s, 'p2').stack).toBe(1020); // wins 3x10 preflop
    expect(totalChips(s)).toBe(3000);
  });
});

describe('showdown awarding', () => {
  function riverHeadsUpPot(): HandState {
    let s = h([1000, 1000, 1000]);
    s = act(s, 'call');
    s = act(s, 'call');
    s = act(s, 'check');
    for (const _ of [1, 2, 3]) {
      s = advanceStreet(s);
      s = act(s, 'check');
      s = act(s, 'check');
      s = act(s, 'check');
    }
    return s; // showdown, single pot of 30, all eligible
  }

  it('splits with odd chip to the first eligible seat left of the button', () => {
    let s = h([1001, 1001, 1001]);
    s = act(s, 'allin');
    s = act(s, 'allin');
    s = act(s, 'allin');
    s = advanceStreet(s);
    s = advanceStreet(s);
    s = advanceStreet(s);
    expect(s.pots).toEqual([{ amount: 3003, eligible: ['p1', 'p2', 'p3'] }]);
    // two-way split between p1 (button) and p2 (SB, first left of button)
    const done = awardPots(s, [['p1', 'p2']]);
    expect(player(done, 'p2').stack).toBe(1502); // odd chip
    expect(player(done, 'p1').stack).toBe(1501);
    expect(totalChips(done)).toBe(3003);
  });

  it('three-way split distributes remainder clockwise from the button', () => {
    let s = h([1000, 1000, 1000, 1000], 1); // button p2
    s = act(s, 'allin'); // p4? order: SB p3, BB p4, UTG p1
    s = act(s, 'allin');
    s = act(s, 'allin');
    s = act(s, 'allin');
    s = advanceStreet(s);
    s = advanceStreet(s);
    s = advanceStreet(s);
    expect(s.pots[0].amount).toBe(4000);
    const done = awardPots(s, [['p1', 'p2', 'p4']]); // 4000/3 = 1333 r1
    // order from left of button p2: p3(x), p4, p1, p2
    expect(player(done, 'p4').stack).toBe(1334);
    expect(player(done, 'p1').stack).toBe(1333);
    expect(player(done, 'p2').stack).toBe(1333);
  });

  it('rejects awards to ineligible players or missing pots', () => {
    const s = riverHeadsUpPot();
    expect(s.phase).toBe('showdown');
    expect(() => awardPots(s, [])).toThrow(/every pot/);
    expect(() => awardPots(s, [['nobody']])).toThrow(/not eligible/);
    expect(() => awardPots(s, [[]])).toThrow(/no winner/);
  });

  it('single winner takes the pot', () => {
    const s = riverHeadsUpPot();
    const done = awardPots(s, [['p2']]);
    expect(player(done, 'p2').stack).toBe(1020);
    expect(done.phase).toBe('complete');
  });
});

describe('illegal actions', () => {
  it('cannot check facing a bet', () => {
    let s = h([1000, 1000, 1000]);
    s = act(s, 'raise', 30);
    expect(() => act(s, 'check')).toThrow(/facing a bet/);
  });

  it('cannot call when nothing is owed', () => {
    let s = h([1000, 1000, 1000]);
    s = act(s, 'call');
    s = act(s, 'call');
    expect(() => act(s, 'call')).toThrow(/nothing to call/); // BB owes 0
  });

  it('cannot act outside a betting phase', () => {
    let s = h([1000, 1000, 1000]);
    s = act(s, 'fold');
    s = act(s, 'fold');
    expect(() => act(s, 'check')).toThrow(/not in a betting/);
    expect(() => advanceStreet(s)).toThrow(/not awaiting/);
  });

  it('cannot deal before the round closes', () => {
    const s = h([1000, 1000, 1000]);
    expect(() => advanceStreet(s)).toThrow(/not awaiting/);
  });
});

describe('chip conservation fuzz', () => {
  it('random legal action sequences never create or destroy chips', () => {
    let seed = 42;
    const rand = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    for (let trial = 0; trial < 300; trial++) {
      const n = 2 + Math.floor(rand() * 7);
      const stacks = Array.from({ length: n }, () => 20 + Math.floor(rand() * 300));
      const button = Math.floor(rand() * n);
      let s = h(stacks, button);
      const startTotal = stacks.reduce((a, b) => a + b, 0);
      let guard = 0;
      while (s.phase !== 'complete' && guard++ < 500) {
        expect(totalChips(s)).toBe(startTotal);
        if (s.phase === 'awaiting-deal') {
          s = advanceStreet(s);
        } else if (s.phase === 'showdown') {
          const winners = s.pots.map((pot) => {
            const k = 1 + Math.floor(rand() * pot.eligible.length);
            return [...pot.eligible].sort(() => rand() - 0.5).slice(0, k);
          });
          s = awardPots(s, winners);
        } else {
          const la = legalActions(s);
          const options: PlayerAction[] = [{ type: 'fold' }];
          if (la.canCheck) options.push({ type: 'check' });
          if (la.canCall) options.push({ type: 'call' }, { type: 'call' }); // weight calls
          if (la.canRaise) {
            options.push({ type: 'allin' });
            const span = la.maxRaiseTo - la.minRaiseTo;
            const to = la.minRaiseTo + Math.floor(rand() * (span + 1));
            if (to === la.maxRaiseTo || to >= la.minRaiseTo) {
              options.push({ type: 'raise', to });
            }
          }
          s = applyAction(s, options[Math.floor(rand() * options.length)]);
        }
      }
      expect(s.phase).toBe('complete');
      expect(totalChips(s)).toBe(startTotal);
      expect(s.players.reduce((t, p) => t + p.stack, 0)).toBe(startTotal);
    }
  });

  it('pure transitions never mutate their input', () => {
    const s = h([500, 500, 500]);
    const frozen = JSON.stringify(s);
    applyAction(s, { type: 'raise', to: 50 });
    applyAction(s, { type: 'fold' });
    legalActions(s);
    expect(JSON.stringify(s)).toBe(frozen);
  });
});
