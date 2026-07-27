import React, { useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import type { LegalActions } from '../engine';
import { chips } from '../format';
import * as haptics from '../haptics';
import { useStore } from '../store/gameStore';
import { colors, numeral, radii } from '../theme';
import { Btn } from './ui';

export function RaisePanel(props: {
  legal: LegalActions;
  bigBlind: number;
  onConfirm: (to: number) => void;
  onCancel: () => void;
}) {
  const { legal, bigBlind, onConfirm, onCancel } = props;
  const themeMode = useStore((s) => s.themeMode);
  const [amount, setAmount] = useState(legal.minRaiseTo);
  const [padOpen, setPadOpen] = useState(false);

  const clamp = (v: number) => Math.max(legal.minRaiseTo, Math.min(legal.maxRaiseTo, v));
  const set = (v: number) => setAmount(clamp(v));
  const isAllIn = amount >= legal.maxRaiseTo;

  const presets = useMemo(
    () => [
      { label: 'MIN', value: legal.minRaiseTo },
      { label: 'POT', value: legal.potRaiseTo },
      { label: 'ALL-IN', value: legal.maxRaiseTo },
    ],
    [legal],
  );

  return (
    <View style={styles.panel}>
      <View style={styles.presetRow}>
        {presets.map((p) => (
          <Pressable
            key={p.label}
            onPress={() => {
              haptics.tap();
              set(p.value);
            }}
            style={[styles.preset, amount === p.value && styles.presetActive]}
          >
            <Text
              style={[styles.presetLabel, amount === p.value && { color: colors.goldBright }]}
            >
              {p.label}
            </Text>
            <Text style={[numeral, styles.presetValue]}>{chips(p.value)}</Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.amountRow}>
        <Pressable
          onPress={() => {
            haptics.tap();
            set(amount - bigBlind);
          }}
          style={styles.step}
        >
          <Text style={styles.stepText}>−</Text>
        </Pressable>
        <Pressable style={styles.amountBox} onPress={() => setPadOpen(true)}>
          <Text style={styles.amountHint}>RAISE TO — tap to type</Text>
          <Text style={[numeral, styles.amount]}>{chips(amount)}</Text>
        </Pressable>
        <Pressable
          onPress={() => {
            haptics.tap();
            set(amount + bigBlind);
          }}
          style={styles.step}
        >
          <Text style={styles.stepText}>+</Text>
        </Pressable>
      </View>

      <View style={styles.confirmRow}>
        <Btn label="Back" kind="dim" size="lg" onPress={onCancel} style={{ maxWidth: 110 }} />
        <Btn
          label={isAllIn ? `All-in ${chips(amount)}` : `Raise to ${chips(amount)}`}
          kind={isAllIn ? 'gold' : 'primary'}
          size="lg"
          onPress={() => onConfirm(amount)}
        />
      </View>

      <Numpad
        visible={padOpen}
        initial={amount}
        min={legal.minRaiseTo}
        max={legal.maxRaiseTo}
        onClose={() => setPadOpen(false)}
        onSubmit={(v) => {
          setPadOpen(false);
          set(v);
        }}
      />
    </View>
  );
}

function Numpad(props: {
  visible: boolean;
  initial: number;
  min: number;
  max: number;
  onSubmit: (v: number) => void;
  onClose: () => void;
}) {
  const { visible, min, max, onSubmit, onClose } = props;
  const [text, setText] = useState('');

  const current = text === '' ? 0 : parseInt(text, 10);
  const valid = current >= min && current <= max;

  const press = (key: string) => {
    haptics.tap();
    if (key === '⌫') {
      setText((t) => t.slice(0, -1));
    } else if (text.length < 8) {
      setText((t) => {
        const next = t === '0' ? key.replace(/^0+/, '') || '0' : t + key;
        return next.slice(0, 9);
      });
    }
  };

  const done = () => {
    if (text === '') {
      onClose();
      return;
    }
    onSubmit(Math.max(min, Math.min(max, current)));
    setText('');
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.padSheet} onPress={() => {}}>
          <Text style={[numeral, styles.padValue, !valid && text !== '' && { color: colors.danger }]}>
            {text === '' ? '·' : chips(current)}
          </Text>
          <Text style={styles.padRange}>
            {chips(min)} – {chips(max)}
          </Text>
          <View style={styles.padGrid}>
            {['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0', '⌫'].map((k) => (
              <Pressable key={k} style={styles.padKey} onPress={() => press(k)}>
                <Text style={[numeral, styles.padKeyText]}>{k}</Text>
              </Pressable>
            ))}
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Btn label="Cancel" kind="dim" onPress={onClose} />
            <Btn
              label={text !== '' && !valid ? `Clamp to ${chips(Math.max(min, Math.min(max, current)))}` : 'Set'}
              kind="primary"
              onPress={done}
              disabled={text === ''}
            />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  panel: { gap: 10 },
  presetRow: { flexDirection: 'row', gap: 8 },
  preset: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.lineSoft,
    alignItems: 'center',
    paddingVertical: 8,
  },
  presetActive: { borderColor: colors.gold, backgroundColor: colors.surfaceHigh },
  presetLabel: { color: colors.inkDim, fontSize: 10, fontWeight: '800', letterSpacing: 1.4 },
  presetValue: { fontSize: 15, color: colors.ink, marginTop: 2 },
  amountRow: { flexDirection: 'row', gap: 8, alignItems: 'stretch' },
  step: {
    width: 64,
    backgroundColor: colors.surfaceHigh,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: { color: colors.ink, fontSize: 28, fontWeight: '600', marginTop: -2 },
  amountBox: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    paddingVertical: 8,
  },
  amountHint: { color: colors.inkFaint, fontSize: 9, letterSpacing: 1.2, fontWeight: '700' },
  amount: { fontSize: 30, color: colors.goldBright },
  confirmRow: { flexDirection: 'row', gap: 10 },
  backdrop: {
    flex: 1,
    backgroundColor: '#00000045',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  padSheet: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 18,
    width: '100%',
    maxWidth: 340,
    gap: 10,
  },
  padValue: { fontSize: 34, color: colors.ink, textAlign: 'center' },
  padRange: { color: colors.inkFaint, fontSize: 12, textAlign: 'center' },
  padGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'center',
    marginVertical: 6,
  },
  padKey: {
    width: '30%',
    height: 56,
    backgroundColor: colors.surfaceHigh,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  padKeyText: { fontSize: 22, color: colors.ink },
});
