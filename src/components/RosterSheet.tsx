import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { GameState } from '../engine';
import { chips } from '../format';
import * as haptics from '../haptics';
import { colors, numeral, radii } from '../theme';
import { Btn } from './ui';

export type RosterMode = 'rebuy' | 'add' | 'cashout' | null;

export function RosterSheet(props: {
  mode: RosterMode;
  game: GameState;
  onClose: () => void;
  onRebuy: (playerId: string, amount: number) => void;
  onAddPlayer: (name: string, buyIn: number) => void;
  onCashOut: (playerId: string) => void;
}) {
  const { mode, game, onClose } = props;
  const [amountText, setAmountText] = useState(String(game.config.startingStack));
  const [nameText, setNameText] = useState('');

  const amount = parseInt(amountText, 10) || 0;
  const titles: Record<string, string> = {
    rebuy: 'REBUY',
    add: 'ADD PLAYER',
    cashout: 'CASH OUT',
  };

  return (
    <Modal visible={mode !== null} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => {}}>
          <View style={styles.grabber} />
          <Text style={styles.title}>{mode ? titles[mode] : ''}</Text>

          {mode === 'rebuy' || mode === 'add' ? (
            <View style={styles.amountField}>
              <Text style={styles.amountLabel}>CHIPS</Text>
              <TextInput
                value={amountText}
                onChangeText={setAmountText}
                keyboardType="number-pad"
                style={[numeral, styles.amountInput]}
                selectTextOnFocus
              />
            </View>
          ) : null}

          {mode === 'add' ? (
            <>
              <View style={styles.amountField}>
                <Text style={styles.amountLabel}>NAME</Text>
                <TextInput
                  value={nameText}
                  onChangeText={setNameText}
                  placeholder={`P${game.players.length + 1}`}
                  placeholderTextColor={colors.inkFaint}
                  maxLength={10}
                  style={styles.nameInput}
                />
              </View>
              <Btn
                label={`Add player · ${chips(amount)}`}
                kind="primary"
                size="lg"
                disabled={amount <= 0 || game.players.filter((p) => p.inGame).length >= 9}
                onPress={() => {
                  haptics.thud();
                  props.onAddPlayer(nameText, amount);
                  setNameText('');
                  onClose();
                }}
              />
            </>
          ) : null}

          {mode === 'rebuy' || mode === 'cashout' ? (
            <ScrollView style={{ maxHeight: 380 }}>
              {game.players
                .filter((p) => p.inGame)
                .map((p) => (
                  <View key={p.id} style={styles.row}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.rowName}>{p.name}</Text>
                      <Text style={[numeral, styles.rowStack]}>
                        {chips(p.stack)}
                        {p.stack === 0 ? '  ·  busted' : ''}
                      </Text>
                    </View>
                    {mode === 'rebuy' ? (
                      <Btn
                        label={`+ ${chips(amount)}`}
                        kind={p.stack === 0 ? 'primary' : 'ghost'}
                        size="sm"
                        disabled={amount <= 0}
                        style={{ maxWidth: 130 }}
                        onPress={() => {
                          haptics.thud();
                          props.onRebuy(p.id, amount);
                        }}
                      />
                    ) : (
                      <Btn
                        label={`Cash out ${chips(p.stack)}`}
                        kind="danger"
                        size="sm"
                        style={{ maxWidth: 170 }}
                        onPress={() => {
                          haptics.thud();
                          props.onCashOut(p.id);
                          onClose();
                        }}
                      />
                    )}
                  </View>
                ))}
            </ScrollView>
          ) : null}

          <Text style={styles.note}>
            {mode === 'rebuy'
              ? 'rebuys count toward buy-ins in the final tally'
              : mode === 'cashout'
                ? 'chips leave the table; undo brings them back'
                : ' '}
          </Text>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: '#000000B8', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 20,
    paddingBottom: 34,
    gap: 12,
  },
  grabber: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.line,
  },
  title: { color: colors.inkDim, fontSize: 12, fontWeight: '800', letterSpacing: 2.6 },
  amountField: {
    backgroundColor: colors.bg,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.lineSoft,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  amountLabel: { color: colors.inkFaint, fontSize: 9.5, fontWeight: '800', letterSpacing: 1.4 },
  amountInput: { color: colors.ink, fontSize: 22, padding: 0, paddingVertical: 2 },
  nameInput: {
    color: colors.ink,
    fontSize: 18,
    fontWeight: '600',
    padding: 0,
    paddingVertical: 6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.lineSoft,
  },
  rowName: { color: colors.ink, fontSize: 15, fontWeight: '700' },
  rowStack: { color: colors.inkDim, fontSize: 13, marginTop: 1 },
  note: { color: colors.inkFaint, fontSize: 11, textAlign: 'center', marginTop: 2 },
});
