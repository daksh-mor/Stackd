import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import type { HandPlayer, TablePlayer } from '../engine';
import { chips } from '../format';
import { useStore } from '../store/gameStore';
import { colors, numeral, radii } from '../theme';
import { CountUp } from './CountUp';

export interface TileInfo {
  player: TablePlayer;
  handPlayer: HandPlayer | null;
  isButton: boolean;
  isActing: boolean;
  /** Showdown: tile is tappable as a potential winner. */
  selectable: boolean;
  selected: boolean;
  wonAmount: number; // > 0 briefly after a payout
}

export function PlayerTile(props: { info: TileInfo; width: number }) {
  const { info, width } = props;
  const themeMode = useStore((s) => s.themeMode);
  const { player, handPlayer, isButton, isActing, selectable, selected } = info;
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (isActing) {
      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(pulse, { toValue: 1, duration: 900, useNativeDriver: true }),
          Animated.timing(pulse, { toValue: 0, duration: 900, useNativeDriver: true }),
        ]),
      );
      loop.start();
      return () => loop.stop();
    }
    pulse.setValue(0);
  }, [isActing, pulse]);

  const folded = handPlayer?.status === 'folded';
  const waiting = !handPlayer && player.inGame && player.stack > 0;
  const out = !player.inGame || (handPlayer ? handPlayer.status === 'out' : player.stack === 0);
  const allin = handPlayer?.status === 'allin';
  const stack = handPlayer ? handPlayer.stack : player.stack;
  const bet = handPlayer?.committed ?? 0;

  const borderColor = selected
    ? colors.goldBright
    : isActing
      ? colors.green
      : selectable
        ? colors.gold
        : colors.lineSoft;

  const scale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.045] });
  const glow = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] });

  return (
    <Animated.View
      style={[
        styles.tile,
        {
          width,
          transform: [{ scale: isActing ? scale : 1 }],
          borderColor,
          borderWidth: isActing || selectable || selected ? 1.6 : StyleSheet.hairlineWidth * 2,
          backgroundColor: selected
            ? colors.felt
            : isActing
              ? colors.surfaceHigh
              : colors.surface,
          opacity: folded ? 0.42 : waiting ? 0.65 : out ? 0.28 : 1,
        },
      ]}
    >
      {isActing ? (
        <Animated.View style={[styles.actingDot, { opacity: glow }]} />
      ) : null}
      <View style={styles.nameRow}>
        <Text numberOfLines={1} style={[styles.name, isActing && { color: colors.ink }]}>
          {player.name}
        </Text>
        {isButton ? (
          <View style={styles.dealer}>
            <Text style={styles.dealerText}>D</Text>
          </View>
        ) : null}
      </View>
      <CountUp
        value={stack}
        style={[numeral, styles.stack, isActing && { color: colors.ink }] as never}
      />
      <View style={styles.statusRow}>
        {folded ? (
          <Text style={styles.statusText}>FOLD</Text>
        ) : waiting ? (
          <Text style={[styles.statusText, { color: colors.green }]}>NEXT HAND</Text>
        ) : allin ? (
          <Text style={[styles.statusText, { color: colors.gold }]}>ALL-IN</Text>
        ) : out ? (
          <Text style={styles.statusText}>{player.inGame ? 'BUST' : 'OUT'}</Text>
        ) : bet > 0 ? (
          <View style={styles.betPill}>
            <Text style={[numeral, styles.betText]}>{chips(bet)}</Text>
          </View>
        ) : (
          <Text style={styles.statusText}> </Text>
        )}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  tile: {
    borderRadius: radii.md,
    paddingVertical: 7,
    paddingHorizontal: 9,
    alignItems: 'stretch',
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
  },
  name: {
    color: colors.inkDim,
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.6,
    flexShrink: 1,
    textTransform: 'uppercase',
  },
  stack: {
    fontSize: 20,
    marginTop: 2,
    color: '#CBD6CE',
  },
  statusRow: { marginTop: 3, minHeight: 18, flexDirection: 'row' },
  statusText: {
    color: colors.inkFaint,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.2,
  },
  betPill: {
    backgroundColor: colors.felt,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 1.5,
    alignSelf: 'flex-start',
  },
  betText: { fontSize: 12, color: colors.green },
  dealer: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: colors.paper,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dealerText: { color: '#FFFFFF', fontSize: 10, fontWeight: '800' },
  actingDot: {
    position: 'absolute',
    top: -4,
    alignSelf: 'center',
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.green,
  },
});
