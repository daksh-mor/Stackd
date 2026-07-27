import React, { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Btn, IconBtn } from '../components/ui';
import * as haptics from '../haptics';
import { useStore } from '../store/gameStore';
import { colors, numeral, radii } from '../theme';

const CURRENCIES = ['$', '€', '£', '₹'];

function Field(props: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  width?: number;
  placeholder?: string;
  flex?: boolean;
}) {
  return (
    <View style={[styles.field, props.flex ? { flex: 1 } : { width: props.width ?? 110 }]}>
      <Text style={styles.fieldLabel}>{props.label}</Text>
      <TextInput
        value={props.value}
        onChangeText={props.onChange}
        keyboardType="number-pad"
        placeholder={props.placeholder}
        placeholderTextColor={colors.inkFaint}
        style={[numeral, styles.input]}
        selectTextOnFocus
      />
    </View>
  );
}

export function SetupScreen() {
  const themeMode = useStore((s) => s.themeMode);
  const newGame = useStore((s) => s.newGame);
  const goHome = useStore((s) => s.goHome);

  const [count, setCount] = useState(4);
  const [names, setNames] = useState<string[]>(Array.from({ length: 9 }, () => ''));
  const [stack, setStack] = useState('1000');
  const [sb, setSb] = useState('5');
  const [bb, setBb] = useState('10');
  const [rate, setRate] = useState('');
  const [currency, setCurrency] = useState('$');
  const [dealer, setDealer] = useState<number | 'random'>('random');

  const parsed = useMemo(() => {
    const stackN = parseInt(stack, 10) || 0;
    const sbN = parseInt(sb, 10) || 0;
    const bbN = parseInt(bb, 10) || 0;
    const rateN = rate.trim() === '' ? null : Number(rate);
    return { stackN, sbN, bbN, rateN };
  }, [stack, sb, bb, rate]);

  const problem =
    parsed.sbN < 1
      ? 'small blind must be at least 1'
      : parsed.bbN < parsed.sbN
        ? 'big blind must cover the small blind'
        : parsed.stackN < parsed.bbN * 2
          ? 'stack must cover a few blinds'
          : parsed.rateN !== null && !(parsed.rateN > 0)
            ? 'money rate must be positive'
            : null;

  const start = () => {
    if (problem) return;
    haptics.thud();
    const finalNames = Array.from({ length: count }, (_, i) => names[i].trim() || `P${i + 1}`);
    const buttonIndex = dealer === 'random' ? Math.floor(Math.random() * count) : dealer;
    newGame(
      {
        smallBlind: parsed.sbN,
        bigBlind: parsed.bbN,
        startingStack: parsed.stackN,
        chipValue: parsed.rateN,
        currency,
      },
      finalNames,
      Math.min(buttonIndex, count - 1),
    );
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.bg }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.header}>
        <IconBtn glyph="←" onPress={goHome} />
        <Text style={styles.headerTitle}>NEW GAME</Text>
        <View style={{ width: 58 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* players */}
        <View style={styles.sectionHead}>
          <Text style={styles.sectionTitle}>PLAYERS</Text>
          <View style={styles.counter}>
            <Pressable
              style={styles.counterBtn}
              onPress={() => {
                haptics.tap();
                setCount((n) => Math.max(2, n - 1));
              }}
            >
              <Text style={styles.counterBtnText}>−</Text>
            </Pressable>
            <Text style={[numeral, styles.counterValue]}>{count}</Text>
            <Pressable
              style={styles.counterBtn}
              onPress={() => {
                haptics.tap();
                setCount((n) => Math.min(9, n + 1));
              }}
            >
              <Text style={styles.counterBtnText}>+</Text>
            </Pressable>
          </View>
        </View>
        <Text style={styles.hint}>in seat order, clockwise around the table</Text>
        <View style={styles.nameGrid}>
          {Array.from({ length: count }, (_, i) => (
            <TextInput
              key={i}
              value={names[i]}
              onChangeText={(v) =>
                setNames((prev) => prev.map((x, j) => (j === i ? v : x)))
              }
              placeholder={`P${i + 1}`}
              placeholderTextColor={colors.inkFaint}
              maxLength={10}
              style={styles.nameInput}
            />
          ))}
        </View>

        {/* chips */}
        <Text style={[styles.sectionTitle, { marginTop: 22 }]}>CHIPS</Text>
        <View style={styles.fieldRow}>
          <Field label="STARTING STACK" value={stack} onChange={setStack} flex />
          <Field label="SMALL" value={sb} onChange={setSb} width={80} />
          <Field label="BIG" value={bb} onChange={setBb} width={80} />
        </View>

        {/* money */}
        <Text style={[styles.sectionTitle, { marginTop: 22 }]}>
          MONEY <Text style={styles.optional}>optional</Text>
        </Text>
        <View style={styles.fieldRow}>
          <View style={[styles.field, { flex: 1 }]}>
            <Text style={styles.fieldLabel}>{currency} PER CHIP</Text>
            <TextInput
              value={rate}
              onChangeText={setRate}
              keyboardType="decimal-pad"
              placeholder="skip for chips only"
              placeholderTextColor={colors.inkDim}
              style={[
                numeral,
                styles.input,
                rate.trim().length === 0 && { fontSize: 13, fontWeight: '500' },
              ]}
            />
          </View>
          <View style={styles.currencyRow}>
            {CURRENCIES.map((cur) => (
              <Pressable
                key={cur}
                onPress={() => {
                  haptics.tap();
                  setCurrency(cur);
                }}
                style={[styles.currency, currency === cur && styles.currencyActive]}
              >
                <Text
                  style={{
                    color: currency === cur ? colors.goldBright : colors.inkDim,
                    fontSize: 16,
                    fontWeight: '700',
                  }}
                >
                  {cur}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        {/* dealer */}
        <Text style={[styles.sectionTitle, { marginTop: 22 }]}>FIRST DEALER</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={{ flexDirection: 'row', gap: 8, paddingVertical: 8 }}>
            <Pressable
              onPress={() => {
                haptics.tap();
                setDealer('random');
              }}
              style={[styles.dealerChip, dealer === 'random' && styles.dealerChipActive]}
            >
              <Text
                style={[
                  styles.dealerChipText,
                  dealer === 'random' && { color: colors.goldBright },
                ]}
              >
                RANDOM
              </Text>
            </Pressable>
            {Array.from({ length: count }, (_, i) => (
              <Pressable
                key={i}
                onPress={() => {
                  haptics.tap();
                  setDealer(i);
                }}
                style={[styles.dealerChip, dealer === i && styles.dealerChipActive]}
              >
                <Text
                  style={[styles.dealerChipText, dealer === i && { color: colors.goldBright }]}
                >
                  {names[i].trim() || `P${i + 1}`}
                </Text>
              </Pressable>
            ))}
          </View>
        </ScrollView>

        {problem ? <Text style={styles.problem}>{problem}</Text> : null}
      </ScrollView>

      <View style={styles.footer}>
        <Btn label="Start game" kind="primary" size="lg" onPress={start} disabled={!!problem} />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 52,
    paddingHorizontal: 10,
  },
  headerTitle: { color: colors.inkDim, fontSize: 13, fontWeight: '800', letterSpacing: 3 },
  scroll: { paddingHorizontal: 18, paddingBottom: 24 },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  sectionTitle: { color: colors.inkDim, fontSize: 12, fontWeight: '800', letterSpacing: 2.4 },
  optional: { color: colors.inkFaint, fontWeight: '500', letterSpacing: 1 },
  hint: { color: colors.inkFaint, fontSize: 11, marginTop: 4, marginBottom: 8 },
  counter: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  counterBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.surfaceHigh,
    alignItems: 'center',
    justifyContent: 'center',
  },
  counterBtnText: { color: colors.ink, fontSize: 22, fontWeight: '600', marginTop: -2 },
  counterValue: { fontSize: 24, minWidth: 28, textAlign: 'center' },
  nameGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  nameInput: {
    width: '31.5%',
    flexGrow: 1,
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.lineSoft,
    color: colors.ink,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 15,
    fontWeight: '600',
  },
  fieldRow: { flexDirection: 'row', gap: 8, marginTop: 10, alignItems: 'flex-end' },
  field: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.lineSoft,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  fieldLabel: { color: colors.inkFaint, fontSize: 9.5, fontWeight: '800', letterSpacing: 1.4 },
  input: { color: colors.ink, fontSize: 20, paddingVertical: 2, padding: 0 },
  currencyRow: { flexDirection: 'row', gap: 6 },
  currency: {
    width: 42,
    height: 52,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.lineSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  currencyActive: { borderColor: colors.gold, backgroundColor: colors.surfaceHigh },
  dealerChip: {
    paddingHorizontal: 16,
    height: 42,
    borderRadius: 999,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.lineSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dealerChipActive: { borderColor: colors.gold, backgroundColor: colors.surfaceHigh },
  dealerChipText: { color: colors.inkDim, fontSize: 13, fontWeight: '700', letterSpacing: 0.5 },
  problem: { color: colors.danger, fontSize: 12.5, marginTop: 16, textAlign: 'center' },
  footer: { padding: 16, paddingBottom: 26, flexDirection: 'row' },
});
