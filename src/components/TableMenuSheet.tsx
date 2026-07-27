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
import { useStore } from '../store/gameStore';
import { colors, numeral, radii } from '../theme';
import { Btn } from './ui';

type SubView = 'menu' | 'add' | 'rebuy' | 'cashout';

export function TableMenuSheet(props: {
  visible: boolean;
  game: GameState;
  onClose: () => void;
  onRebuy: (playerId: string, amount: number) => void;
  onAddPlayer: (name: string, buyIn: number) => void;
  onCashOut: (playerId: string) => void;
  onEndGame: () => void;
}) {
  const { visible, game, onClose, onEndGame } = props;
  const themeMode = useStore((s) => s.themeMode);
  const toggleTheme = useStore((s) => s.toggleTheme);
  const [subView, setSubView] = useState<SubView>('menu');
  const [amountText, setAmountText] = useState(String(game.config.startingStack));
  const [nameText, setNameText] = useState('');

  const amount = parseInt(amountText, 10) || 0;
  const isMidHand = game.phase === 'hand';

  const resetAndClose = () => {
    setSubView('menu');
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={resetAndClose}>
      <Pressable style={styles.backdrop} onPress={resetAndClose}>
        <Pressable style={styles.sheet} onPress={() => {}}>
          <View style={styles.grabber} />
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            bounces={false}
          >
            {/* SubView: MAIN MENU */}
            {subView === 'menu' ? (
              <View style={{ gap: 14 }}>
                <View style={styles.header}>
                  <Text style={styles.title}>TABLE MENU</Text>
                  <Pressable onPress={resetAndClose} hitSlop={12}>
                    <Text style={styles.closeBtn}>✕</Text>
                  </Pressable>
                </View>

                <View style={styles.menuGroup}>
                  <Pressable
                    style={styles.menuItem}
                    onPress={() => {
                      haptics.tap();
                      setSubView('add');
                    }}
                  >
                    <Text style={styles.menuItemIcon}>➕</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.menuItemText}>Add Player</Text>
                      <Text style={styles.menuItemSub}>
                        {isMidHand ? 'Joins starting next round' : 'Add new player to table'}
                      </Text>
                    </View>
                    <Text style={styles.chevron}>›</Text>
                  </Pressable>

                  <Pressable
                    style={styles.menuItem}
                    onPress={() => {
                      haptics.tap();
                      setSubView('rebuy');
                    }}
                  >
                    <Text style={styles.menuItemIcon}>💰</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.menuItemText}>Rebuy Chips</Text>
                      <Text style={styles.menuItemSub}>Add stack to active player</Text>
                    </View>
                    <Text style={styles.chevron}>›</Text>
                  </Pressable>

                  <Pressable
                    style={styles.menuItem}
                    onPress={() => {
                      haptics.tap();
                      setSubView('cashout');
                    }}
                  >
                    <Text style={styles.menuItemIcon}>🚪</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.menuItemText}>Cash Out Player</Text>
                      <Text style={styles.menuItemSub}>Player leaves with current stack</Text>
                    </View>
                    <Text style={styles.chevron}>›</Text>
                  </Pressable>

                  <Pressable
                    style={styles.menuItem}
                    onPress={() => {
                      haptics.tap();
                      toggleTheme();
                    }}
                  >
                    <Text style={styles.menuItemIcon}>{themeMode === 'dark' ? '☀️' : '🌙'}</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.menuItemText}>
                        {themeMode === 'dark' ? 'Light Theme' : 'Dark Theme'}
                      </Text>
                      <Text style={styles.menuItemSub}>
                        {themeMode === 'dark' ? 'Switch to clean paper style' : 'Switch to sleek dark felt'}
                      </Text>
                    </View>
                    <Text style={styles.chevron}>›</Text>
                  </Pressable>
                </View>

                <View style={{ marginTop: 6, marginBottom: 10 }}>
                  <Btn
                    label="End Game & Settle Up"
                    kind="danger"
                    size="lg"
                    onPress={() => {
                      haptics.warn();
                      resetAndClose();
                      onEndGame();
                    }}
                  />
                </View>
              </View>
            ) : null}

            {/* SubView: ADD PLAYER */}
            {subView === 'add' ? (
              <View style={{ gap: 12 }}>
                <View style={styles.header}>
                  <Pressable onPress={() => setSubView('menu')} hitSlop={12}>
                    <Text style={styles.backBtn}>← MENU</Text>
                  </Pressable>
                  <Text style={styles.title}>ADD PLAYER</Text>
                </View>

                <View style={styles.amountField}>
                  <Text style={styles.amountLabel}>CHIPS BUY-IN</Text>
                  <TextInput
                    value={amountText}
                    onChangeText={setAmountText}
                    keyboardType="number-pad"
                    style={[numeral, styles.amountInput]}
                    selectTextOnFocus
                  />
                </View>

                <View style={styles.amountField}>
                  <Text style={styles.amountLabel}>PLAYER NAME</Text>
                  <TextInput
                    value={nameText}
                    onChangeText={setNameText}
                    placeholder={`P${game.players.length + 1}`}
                    placeholderTextColor={colors.inkFaint}
                    maxLength={10}
                    style={styles.nameInput}
                  />
                </View>

                {isMidHand ? (
                  <Text style={styles.note}>
                    Hand in progress: player will take seat now & play next round.
                  </Text>
                ) : null}

                <Btn
                  label={`Add player · ${chips(amount)}`}
                  kind="primary"
                  size="lg"
                  disabled={amount <= 0 || game.players.filter((p) => p.inGame).length >= 9}
                  onPress={() => {
                    haptics.thud();
                    props.onAddPlayer(nameText, amount);
                    setNameText('');
                    resetAndClose();
                  }}
                />
              </View>
            ) : null}

            {/* SubView: REBUY */}
            {subView === 'rebuy' ? (
              <View style={{ gap: 12 }}>
                <View style={styles.header}>
                  <Pressable onPress={() => setSubView('menu')} hitSlop={12}>
                    <Text style={styles.backBtn}>← MENU</Text>
                  </Pressable>
                  <Text style={styles.title}>REBUY CHIPS</Text>
                </View>

                <View style={styles.amountField}>
                  <Text style={styles.amountLabel}>REBUY AMOUNT</Text>
                  <TextInput
                    value={amountText}
                    onChangeText={setAmountText}
                    keyboardType="number-pad"
                    style={[numeral, styles.amountInput]}
                    selectTextOnFocus
                  />
                </View>

                <View style={{ maxHeight: 280 }}>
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
                      </View>
                    ))}
                </View>
              </View>
            ) : null}

            {/* SubView: CASH OUT */}
            {subView === 'cashout' ? (
              <View style={{ gap: 12 }}>
                <View style={styles.header}>
                  <Pressable onPress={() => setSubView('menu')} hitSlop={12}>
                    <Text style={styles.backBtn}>← MENU</Text>
                  </Pressable>
                  <Text style={styles.title}>CASH OUT</Text>
                </View>

                <View style={{ maxHeight: 280 }}>
                  {game.players
                    .filter((p) => p.inGame)
                    .map((p) => (
                      <View key={p.id} style={styles.row}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.rowName}>{p.name}</Text>
                          <Text style={[numeral, styles.rowStack]}>{chips(p.stack)}</Text>
                        </View>
                        <Btn
                          label={`Cash out ${chips(p.stack)}`}
                          kind="danger"
                          size="sm"
                          style={{ maxWidth: 170 }}
                          onPress={() => {
                            haptics.thud();
                            props.onCashOut(p.id);
                            resetAndClose();
                          }}
                        />
                      </View>
                    ))}
                </View>
              </View>
            ) : null}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: '#00000045', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 20,
    paddingTop: 12,
    maxHeight: '85%',
  },
  scrollContent: {
    paddingBottom: 40,
    gap: 12,
  },
  grabber: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.line,
    marginBottom: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  title: { color: colors.inkDim, fontSize: 12, fontWeight: '800', letterSpacing: 2.6 },
  closeBtn: { color: colors.inkDim, fontSize: 18, fontWeight: '700' },
  backBtn: { color: colors.green, fontSize: 12, fontWeight: '800', letterSpacing: 1 },
  menuGroup: {
    backgroundColor: colors.bg,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.lineSoft,
    overflow: 'hidden',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.lineSoft,
  },
  menuItemIcon: { fontSize: 18 },
  menuItemText: { color: colors.ink, fontSize: 16, fontWeight: '700' },
  menuItemSub: { color: colors.inkDim, fontSize: 11.5, marginTop: 2 },
  chevron: { color: colors.inkFaint, fontSize: 20 },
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
  note: { color: colors.inkFaint, fontSize: 11.5, textAlign: 'center', marginVertical: 4 },
});
