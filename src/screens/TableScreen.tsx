import { useKeepAwake } from 'expo-keep-awake';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, StyleSheet, Text, View } from 'react-native';
import { ChipFly, Flight } from '../components/ChipFly';
import { CountUp } from '../components/CountUp';
import { PlayerTile } from '../components/PlayerTile';
import { RaisePanel } from '../components/RaisePanel';
import { RankingsOverlay } from '../components/RankingsOverlay';
import { TableBackgroundSvg } from '../components/TableBackgroundSvg';
import { TableMenuSheet } from '../components/TableMenuSheet';
import { Btn, IconBtn } from '../components/ui';
import {
  awardOrder,
  canStartHand,
  isGameOver,
  legalActions,
} from '../engine';
import type { LegalActions, PlayerAction, Street } from '../engine';
import { chips } from '../format';
import * as haptics from '../haptics';
import { useStore } from '../store/gameStore';
import { colors, numeral, radii } from '../theme';

const STREET_LABEL: Record<Street, string> = {
  preflop: 'PRE-FLOP',
  flop: 'FLOP',
  turn: 'TURN',
  river: 'RIVER',
};
const DEALT: Record<Street, number> = { preflop: 0, flop: 3, turn: 4, river: 5 };
const NEXT_DEAL: Record<Street, string> = {
  preflop: 'Deal the flop',
  flop: 'Deal the turn',
  turn: 'Deal the river',
  river: '',
};

export function TableScreen() {
  useKeepAwake();
  const themeMode = useStore((s) => s.themeMode);
  const game = useStore((s) => s.game);
  const act = useStore((s) => s.act);
  const deal = useStore((s) => s.deal);
  const award = useStore((s) => s.award);
  const nextHand = useStore((s) => s.nextHand);
  const undo = useStore((s) => s.undo);
  const rebuy = useStore((s) => s.rebuy);
  const addPlayer = useStore((s) => s.addPlayer);
  const cashOut = useStore((s) => s.cashOut);
  const endGame = useStore((s) => s.endGame);
  const finishToSummary = useStore((s) => s.finishToSummary);
  const canUndo = useStore((s) => s.snapshots.length > 0);

  const [ring, setRing] = useState({ w: 0, h: 0 });
  const [raising, setRaising] = useState(false);
  const [rankingsOpen, setRankingsOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [flights, setFlights] = useState<Flight[]>([]);

  // showdown pot-by-pot selection
  const [stage, setStage] = useState(0);
  const [selected, setSelected] = useState<string[]>([]);
  const collectedRef = useRef<Record<number, string[]>>({});

  const hand = game?.hand ?? null;
  const showdown = !!hand && hand.phase === 'showdown';
  const handOver = game?.phase === 'between';

  // Table mode: the phone lies mid-table — swallow accidental back presses.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => sub.remove();
  }, []);

  // Auto-end game if only 1 player remains with chips after a hand
  useEffect(() => {
    if (handOver && game && isGameOver(game)) {
      const timer = setTimeout(() => {
        endGame();
        finishToSummary();
      }, 1400);
      return () => clearTimeout(timer);
    }
  }, [handOver, game, endGame, finishToSummary]);

  // --- ring geometry -------------------------------------------------------
  const n = game?.players.length ?? 0;
  const tileW = n <= 4 ? 110 : n <= 6 ? 98 : 86;
  const tileH = 76;
  const positions = useMemo(() => {
    if (!game || ring.w === 0 || ring.h === 0) return [];
    const cx = ring.w / 2;
    const cy = ring.h / 2;
    const rx = Math.max(cx - tileW / 2 - 4, 10);
    const ry = Math.max(cy - tileH / 2 - 8, 10);
    return game.players.map((_, i) => {
      const a = (Math.PI / 180) * (90 + (i * 360) / n);
      return {
        left: cx + rx * Math.cos(a) - tileW / 2,
        top: cy + ry * Math.sin(a) - tileH / 2,
      };
    });
  }, [game, ring, n, tileW]);
  const positionsRef = useRef(positions);
  positionsRef.current = positions;
  const ringRef = useRef(ring);
  ringRef.current = ring;

  const tileCenter = useCallback(
    (index: number) => {
      const p = positionsRef.current[index];
      if (!p) return { x: 0, y: 0 };
      return { x: p.left + tileW / 2 - 7, y: p.top + tileH / 2 - 7 };
    },
    [tileW],
  );
  const potCenter = useCallback(
    () => ({ x: ringRef.current.w / 2 - 7, y: ringRef.current.h / 2 - 7 }),
    [],
  );

  // --- showdown bookkeeping ------------------------------------------------
  const order = useMemo(() => (showdown && hand ? awardOrder(hand) : []), [showdown, hand]);

  const resetShowdown = useCallback(() => {
    collectedRef.current = {};
    setStage(0);
    setSelected([]);
  }, []);

  useEffect(() => {
    resetShowdown();
  }, [showdown, game?.handNumber, resetShowdown]);

  // auto-award pots with a single eligible player (their chips were never contested)
  useEffect(() => {
    if (!showdown || !hand) return;
    let s = stage;
    while (s < order.length && hand.pots[order[s]].eligible.length === 1) {
      collectedRef.current[order[s]] = [hand.pots[order[s]].eligible[0]];
      s += 1;
    }
    if (s !== stage) {
      if (s >= order.length) {
        award(hand.pots.map((_, i) => collectedRef.current[i]));
      } else {
        setStage(s);
      }
    }
  }, [showdown, hand, stage, order, award]);

  const assignWinners = (winners: string[]) => {
    if (!hand || winners.length === 0) return;
    haptics.thud();
    collectedRef.current[order[stage]] = winners;
    let s = stage + 1;
    while (s < order.length && hand.pots[order[s]].eligible.length === 1) {
      collectedRef.current[order[s]] = [hand.pots[order[s]].eligible[0]];
      s += 1;
    }
    if (s >= order.length) {
      award(hand.pots.map((_, i) => collectedRef.current[i]));
    } else {
      setStage(s);
      setSelected([]);
    }
  };

  const onTapWinner = (playerId: string) => {
    haptics.tap();
    setSelected((prev) =>
      prev.includes(playerId) ? prev.filter((x) => x !== playerId) : [...prev, playerId],
    );
  };

  // --- chip flights --------------------------------------------------------
  const completeKey =
    game && hand && hand.phase === 'complete' ? `win-${game.handNumber}` : null;
  useEffect(() => {
    if (!completeKey || !game || !hand) return;
    haptics.win();
    const from = potCenter();
    const fls: Flight[] = hand.payouts.map((pay) => ({
      id: `${completeKey}-${pay.playerId}`,
      from,
      to: tileCenter(game.players.findIndex((p) => p.id === pay.playerId)),
    }));
    setFlights(fls);
    const t = setTimeout(() => setFlights([]), 1500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [completeKey]);

  const onAction = (action: PlayerAction) => {
    if (!hand || hand.actingIndex === null) return;
    const actorIndex = hand.actingIndex;
    if (action.type === 'raise' || action.type === 'allin') haptics.thud();
    else haptics.tap();
    act(action);
    setRaising(false);
    if (action.type !== 'fold' && action.type !== 'check') {
      const id = `bet-${Date.now()}`;
      setFlights([{ id, from: tileCenter(actorIndex), to: potCenter() }]);
      setTimeout(() => setFlights((f) => f.filter((x) => x.id !== id)), 900);
    }
  };

  if (!game) return null;

  const la: LegalActions | null =
    hand && hand.phase === 'betting' && hand.actingIndex !== null ? legalActions(hand) : null;
  const actingPlayer =
    hand && hand.actingIndex !== null ? game.players[hand.actingIndex] : null;

  const potSize = hand
    ? hand.players.reduce((t, p) => t + p.totalCommitted, 0)
    : 0;
  const currentPot = showdown && hand ? hand.pots[order[stage]] : null;
  const eligibleSet = new Set(currentPot?.eligible ?? []);

  const winnersText =
    handOver && hand
      ? hand.payouts
          .map(
            (pay) =>
              `${game.players.find((p) => p.id === pay.playerId)?.name}  +${chips(pay.amount)}`,
          )
          .join('    ')
      : '';

  return (
    <View style={styles.root}>
      {/* header */}
      <View style={styles.header}>
        <IconBtn glyph="↶" label="UNDO" onPress={undo} disabled={!canUndo} />
        <View style={{ alignItems: 'center' }}>
          <Text style={[numeral, styles.headerBlinds]}>
            {chips(game.config.smallBlind)} / {chips(game.config.bigBlind)}
          </Text>
          <Text style={styles.headerHand}>HAND {game.handNumber}</Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          <IconBtn
            glyph="♠"
            label="HANDS"
            color={colors.paper}
            onPress={() => setRankingsOpen(true)}
          />
          <IconBtn
            glyph="≡"
            label="MENU"
            color={colors.green}
            onPress={() => setMenuOpen(true)}
          />
        </View>
      </View>

      {/* table ring */}
      <View
        style={styles.ring}
        onLayout={(e) =>
          setRing({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })
        }
      >
        <TableBackgroundSvg />

        {/* center: pot + street */}
        <View style={styles.center} pointerEvents="none">
          <View style={styles.slots}>
            {Array.from({ length: 5 }, (_, i) => {
              const dealt = hand ? i < DEALT[hand.street] : false;
              return (
                <View
                  key={i}
                  style={[
                    styles.slot,
                    dealt && { backgroundColor: colors.felt, borderColor: colors.greenDim },
                  ]}
                />
              );
            })}
          </View>
          <Text style={styles.potLabel}>POT</Text>
          <CountUp value={potSize} style={[numeral, styles.potValue] as never} />
          <Text style={styles.streetLabel}>
            {hand && !handOver ? STREET_LABEL[hand.street] : handOver ? 'HAND OVER' : ''}
          </Text>
        </View>

        {game.players.map((p, i) => {
          const hp = hand?.players.find((x) => x.id === p.id) ?? null;
          const pos = positions[i];
          if (!pos) return null;
          const selectable = showdown && eligibleSet.has(p.id);
          return (
            <View key={p.id} style={{ position: 'absolute', left: pos.left, top: pos.top }}>
              <PlayerTile
                width={tileW}
                info={{
                  player: p,
                  handPlayer: hp,
                  isButton: game.buttonIndex === i,
                  isActing: !!hand && hand.phase === 'betting' && hand.actingIndex === i,
                  selectable,
                  selected: selected.includes(p.id),
                  wonAmount: 0,
                }}
              />
            </View>
          );
        })}

        <ChipFly flights={flights} />
      </View>

      {/* bottom panel */}
      <View style={styles.panel}>
        {la && actingPlayer && !raising ? (
          <>
            <View style={styles.turnRow}>
              <Text style={styles.turnName}>{actingPlayer.name}</Text>
              <Text style={styles.turnInfo}>
                {la.canCheck
                  ? 'check or bet'
                  : `to call  ${chips(la.callAmount)}${la.callIsAllIn ? '  ·  all-in' : ''}`}
              </Text>
            </View>
            <View style={styles.actionRow}>
              <Btn label="Fold" kind="danger" size="lg" onPress={() => onAction({ type: 'fold' })} />
              {la.canCheck ? (
                <Btn label="Check" kind="ghost" size="lg" onPress={() => onAction({ type: 'check' })} />
              ) : (
                <Btn
                  label={la.callIsAllIn ? 'All-in' : 'Call'}
                  sub={chips(la.callAmount)}
                  kind="primary"
                  size="lg"
                  onPress={() => onAction({ type: 'call' })}
                />
              )}
              {la.canRaise ? (
                <Btn
                  label={la.canCheck ? 'Bet' : 'Raise'}
                  kind="gold"
                  size="lg"
                  onPress={() => {
                    haptics.tap();
                    setRaising(true);
                  }}
                />
              ) : null}
            </View>
          </>
        ) : null}

        {la && raising ? (
          <RaisePanel
            key={`${game.handNumber}-${hand?.street}-${hand?.actingIndex}`}
            legal={la}
            bigBlind={game.config.bigBlind}
            onConfirm={(to) =>
              onAction(to >= la.maxRaiseTo ? { type: 'allin' } : { type: 'raise', to })
            }
            onCancel={() => setRaising(false)}
          />
        ) : null}

        {hand && hand.phase === 'awaiting-deal' ? (
          <View style={{ gap: 10 }}>
            <Text style={styles.dealHint}>
              {hand.players.filter((p) => p.status === 'active').length <= 1
                ? 'no more betting — run it out'
                : 'betting round complete'}
            </Text>
            <Btn
              label={NEXT_DEAL[hand.street]}
              kind="gold"
              size="lg"
              onPress={() => {
                haptics.thud();
                deal();
              }}
            />
          </View>
        ) : null}

        {showdown && currentPot ? (
          <View style={{ gap: 8 }}>
            <View style={styles.turnRow}>
              <Text style={styles.turnName}>
                {order.length > 1
                  ? order[stage] === 0
                    ? 'MAIN POT'
                    : `SIDE POT ${order[stage]}`
                  : 'SHOWDOWN'}
              </Text>
              <Text style={[numeral, { color: colors.goldBright, fontSize: 22 }]}>
                {chips(currentPot.amount)}
              </Text>
            </View>
            <Text style={styles.dealHint}>
              {selected.length === 0
                ? 'tap winner(s)'
                : selected.length === 1
                  ? 'winner selected · tap more for split'
                  : `split pot between ${selected.length} players`}
            </Text>
            <View style={styles.winnersWrap}>
              {currentPot.eligible.map((id) => {
                const p = game.players.find((x) => x.id === id)!;
                const isSel = selected.includes(id);
                return (
                  <Btn
                    key={id}
                    label={p.name}
                    kind={isSel ? 'gold' : 'ghost'}
                    size="md"
                    style={{ minWidth: 90 }}
                    onPress={() => onTapWinner(id)}
                  />
                );
              })}
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Btn
                label={selected.length <= 1 ? 'Award Pot' : `Split Pot (${selected.length})`}
                kind="primary"
                size="lg"
                disabled={selected.length === 0}
                onPress={() => assignWinners(selected)}
              />
            </View>
          </View>
        ) : null}

        {handOver ? (
          <View style={{ gap: 10 }}>
            <View style={{ alignItems: 'center', gap: 2 }}>
              <Text style={[numeral, styles.winText]}>{winnersText}</Text>
              <Text style={styles.dealHint}>
                {hand?.wonWithoutShowdown ? 'everyone folded' : ''}
                {hand?.uncalledRefund
                  ? `  ${chips(hand.uncalledRefund.amount)} returned to ${
                      game.players.find((p) => p.id === hand.uncalledRefund!.playerId)?.name
                    }`
                  : ''}
              </Text>
            </View>
            {isGameOver(game) ? (
              <Text style={styles.dealHint}>Game complete — loading settlement...</Text>
            ) : (
              <Btn
                label="Next hand"
                kind="primary"
                size="lg"
                disabled={!canStartHand(game)}
                onPress={() => {
                  haptics.thud();
                  nextHand();
                }}
              />
            )}
          </View>
        ) : null}
      </View>

      <RankingsOverlay visible={rankingsOpen} onClose={() => setRankingsOpen(false)} />
      <TableMenuSheet
        visible={menuOpen}
        game={game}
        onClose={() => setMenuOpen(false)}
        onRebuy={rebuy}
        onAddPlayer={addPlayer}
        onCashOut={cashOut}
        onEndGame={() => {
          endGame();
          finishToSummary();
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 46,
    paddingHorizontal: 12,
  },
  headerBlinds: { fontSize: 16, color: colors.inkDim },
  headerHand: { color: colors.inkFaint, fontSize: 9, letterSpacing: 2, marginTop: 1 },
  ring: { flex: 1, margin: 6 },
  center: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  slots: { flexDirection: 'row', gap: 4, marginBottom: 10 },
  slot: {
    width: 13,
    height: 18,
    borderRadius: 3,
    borderWidth: 1,
    borderColor: colors.lineSoft,
    backgroundColor: colors.felt,
  },
  potLabel: { color: colors.inkFaint, fontSize: 10, fontWeight: '800', letterSpacing: 3 },
  potValue: { fontSize: 40, color: colors.goldBright, marginTop: 2 },
  streetLabel: {
    color: colors.inkDim,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 2.4,
    marginTop: 6,
  },
  panel: {
    minHeight: 212,
    borderTopWidth: 1,
    borderTopColor: colors.lineSoft,
    backgroundColor: colors.surface,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    padding: 16,
    paddingBottom: 28,
    justifyContent: 'center',
    gap: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 6,
  },
  turnRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  turnName: { color: colors.ink, fontSize: 24, fontWeight: '800', letterSpacing: 0.4 },
  turnInfo: { color: colors.inkDim, fontSize: 14 },
  actionRow: { flexDirection: 'row', gap: 8 },
  dealHint: { color: colors.inkFaint, fontSize: 12, textAlign: 'center', letterSpacing: 0.4 },
  winnersWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  winText: { fontSize: 19, color: colors.goldBright, textAlign: 'center' },
});
