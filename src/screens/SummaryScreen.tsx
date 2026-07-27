import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Btn, IconBtn } from '../components/ui';
import { summarize } from '../engine';
import { chips, money } from '../format';
import { useStore } from '../store/gameStore';
import { colors, numeral } from '../theme';

export function SummaryScreen() {
  const themeMode = useStore((s) => s.themeMode);
  const game = useStore((s) => s.game);
  const undo = useStore((s) => s.undo);
  const closeGame = useStore((s) => s.closeGame);
  const goToSetup = useStore((s) => s.goToSetup);

  const summary = useMemo(() => (game ? summarize(game) : null), [game]);
  if (!game || !summary) return null;

  const rate = game.config.chipValue;
  const cur = game.config.currency;
  const rows = [...summary.players].sort((a, b) => b.netChips - a.netChips);
  const nameOf = (id: string) => summary.players.find((p) => p.playerId === id)?.name ?? id;

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <IconBtn glyph="↶" label="BACK" onPress={undo} />
        <Text style={styles.headerTitle}>THE DAMAGE</Text>
        <View style={{ width: 58 }} />
      </View>
      <Text style={styles.sub}>
        {summary.handsPlayed} hands · blinds {chips(game.config.smallBlind)}/
        {chips(game.config.bigBlind)}
      </Text>

      <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 30 }}>
        {rows.map((p, i) => (
          <View key={p.playerId} style={styles.row}>
            <Text style={styles.place}>{i + 1}</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{p.name}</Text>
              <Text style={styles.detail}>
                {p.buyIns} buy-in{p.buyIns > 1 ? 's' : ''} · {chips(p.buyInTotal)} in ·{' '}
                {chips(p.finalChips)} out
              </Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text
                style={[
                  numeral,
                  styles.net,
                  { color: p.netChips > 0 ? colors.green : p.netChips < 0 ? colors.danger : colors.inkDim },
                ]}
              >
                {p.netChips > 0 ? '+' : ''}
                {chips(p.netChips)}
              </Text>
              {rate != null ? (
                <Text style={[numeral, styles.netMoney]}>
                  {p.netChips > 0 ? '+' : ''}
                  {money(p.netChips, rate, cur)}
                </Text>
              ) : null}
            </View>
          </View>
        ))}

        {rate != null && summary.transfers.length > 0 ? (
          <>
            <Text style={styles.settleTitle}>SETTLE UP</Text>
            {summary.transfers.map((t, i) => (
              <View key={i} style={styles.transfer}>
                <Text style={styles.transferText}>
                  {nameOf(t.fromId)}
                  <Text style={{ color: colors.inkFaint }}>  pays  </Text>
                  {nameOf(t.toId)}
                </Text>
                <Text style={[numeral, { color: colors.goldBright, fontSize: 17 }]}>
                  {money(t.amount, rate, cur)}
                </Text>
              </View>
            ))}
          </>
        ) : null}
      </ScrollView>

      <View style={styles.footer}>
        <Btn
          label="New game"
          kind="primary"
          size="lg"
          onPress={() => {
            closeGame();
            goToSetup();
          }}
        />
        <Btn label="Done" kind="dim" size="lg" onPress={closeGame} style={{ maxWidth: 110 }} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 52,
    paddingHorizontal: 10,
  },
  headerTitle: { color: colors.ink, fontSize: 15, fontWeight: '800', letterSpacing: 4 },
  sub: { color: colors.inkFaint, fontSize: 11, textAlign: 'center', letterSpacing: 1 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 13,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.lineSoft,
  },
  place: { color: colors.inkFaint, fontSize: 13, width: 18, textAlign: 'center', fontFamily: 'serif', fontStyle: 'italic' },
  name: { color: colors.ink, fontSize: 17, fontWeight: '700' },
  detail: { color: colors.inkFaint, fontSize: 11.5, marginTop: 2 },
  net: { fontSize: 20 },
  netMoney: { fontSize: 13, color: colors.inkDim, marginTop: 1 },
  settleTitle: {
    color: colors.inkDim,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 2.4,
    marginTop: 26,
    marginBottom: 6,
  },
  transfer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.lineSoft,
    paddingHorizontal: 16,
    paddingVertical: 13,
    marginTop: 8,
  },
  transferText: { color: colors.ink, fontSize: 15, fontWeight: '600' },
  footer: { flexDirection: 'row', gap: 10, padding: 16, paddingBottom: 26 },
});
