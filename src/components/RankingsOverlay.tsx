import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { useStore } from '../store/gameStore';
import { colors } from '../theme';

type Suit = '♠' | '♥' | '♦' | '♣';
interface SketchCard {
  rank: string;
  suit: Suit;
  hi: boolean; // part of the made hand (inked strong) vs kicker (faded)
}

interface Ranking {
  name: string;
  blurb: string; // 3–5 words
  cards: SketchCard[];
}

const c = (rank: string, suit: Suit, hi = true): SketchCard => ({ rank, suit, hi });

const RANKINGS: Ranking[] = [
  {
    name: 'Royal Flush',
    blurb: 'ten to ace, suited',
    cards: [c('A', '♠'), c('K', '♠'), c('Q', '♠'), c('J', '♠'), c('10', '♠')],
  },
  {
    name: 'Straight Flush',
    blurb: 'five in a row, suited',
    cards: [c('9', '♥'), c('8', '♥'), c('7', '♥'), c('6', '♥'), c('5', '♥')],
  },
  {
    name: 'Four of a Kind',
    blurb: 'four of the same',
    cards: [c('Q', '♠'), c('Q', '♥'), c('Q', '♦'), c('Q', '♣'), c('7', '♦', false)],
  },
  {
    name: 'Full House',
    blurb: 'three plus a pair',
    cards: [c('J', '♠'), c('J', '♥'), c('J', '♦'), c('9', '♣'), c('9', '♠')],
  },
  {
    name: 'Flush',
    blurb: 'five of one suit',
    cards: [c('A', '♦'), c('J', '♦'), c('8', '♦'), c('6', '♦'), c('3', '♦')],
  },
  {
    name: 'Straight',
    blurb: 'five in a row',
    cards: [c('8', '♠'), c('7', '♥'), c('6', '♦'), c('5', '♣'), c('4', '♠')],
  },
  {
    name: 'Three of a Kind',
    blurb: 'three of the same',
    cards: [c('10', '♠'), c('10', '♥'), c('10', '♦'), c('K', '♣', false), c('4', '♥', false)],
  },
  {
    name: 'Two Pair',
    blurb: 'two different pairs',
    cards: [c('A', '♠'), c('A', '♣'), c('8', '♥'), c('8', '♦'), c('Q', '♠', false)],
  },
  {
    name: 'One Pair',
    blurb: 'two of the same',
    cards: [c('9', '♠'), c('9', '♣'), c('K', '♦', false), c('6', '♥', false), c('2', '♠', false)],
  },
  {
    name: 'High Card',
    blurb: 'highest card plays',
    cards: [c('A', '♥'), c('J', '♠', false), c('8', '♦', false), c('5', '♣', false), c('2', '♥', false)],
  },
];

const CARD_W = 36;
const CARD_H = 50;
const TILTS = [-5, 3, -2, 4, -3];
const LIFTS = [2, -1, 1, -2, 2];

/** A hand-inked mini card: doubled wobbly strokes, serif rank, tilted. */
function MiniCard(props: { card: SketchCard; index: number }) {
  const { card, index } = props;
  const red = card.suit === '♥' || card.suit === '♦';
  const ink = card.hi ? (red ? '#D93838' : colors.ink) : colors.inkFaint;
  const stroke = card.hi ? colors.ink : colors.inkFaint;
  const tilt = TILTS[index % TILTS.length];
  const lift = LIFTS[index % LIFTS.length];

  return (
    <Svg
      width={CARD_W}
      height={CARD_H + 6}
      style={{
        marginLeft: index === 0 ? 0 : -7,
        transform: [{ rotate: `${tilt}deg` }, { translateY: lift }],
        opacity: card.hi ? 1 : 0.5,
      }}
    >
      <G x={2} y={4}>
        {/* main stroke */}
        <Rect
          x={0.75}
          y={0.75}
          width={CARD_W - 5.5}
          height={CARD_H - 4.5}
          rx={5}
          stroke={stroke}
          strokeWidth={1.4}
          fill={card.hi ? '#FFFFFF' : '#F5F7F5'}
        />
        {/* second, slightly askew pass of the pen */}
        <Rect
          x={1.9}
          y={0.2}
          width={CARD_W - 6.8}
          height={CARD_H - 3.6}
          rx={6}
          stroke={stroke}
          strokeWidth={0.6}
          strokeOpacity={0.45}
          fill="none"
          transform={`rotate(${index % 2 === 0 ? 1.2 : -1.1}, ${CARD_W / 2}, ${CARD_H / 2})`}
        />
        <SvgText
          x={5.5}
          y={15}
          fill={ink}
          fontSize={card.rank.length > 1 ? 11 : 13}
          fontWeight="bold"
          fontFamily="serif"
        >
          {card.rank}
        </SvgText>
        <SvgText
          x={(CARD_W - 5.5) / 2}
          y={CARD_H - 12}
          fill={ink}
          fontSize={17}
          textAnchor="middle"
          fontFamily="serif"
        >
          {card.suit}
        </SvgText>
        {card.hi ? (
          <Line
            x1={4}
            y1={CARD_H - 3.2}
            x2={CARD_W - 9}
            y2={CARD_H - 4.4}
            stroke={colors.gold}
            strokeWidth={1.1}
            strokeOpacity={0.85}
            strokeLinecap="round"
          />
        ) : null}
      </G>
    </Svg>
  );
}

function RankRow(props: { ranking: Ranking; index: number }) {
  const { ranking, index } = props;
  return (
    <View style={styles.row}>
      <Text style={styles.rowNumber}>{index + 1}</Text>
      <View style={{ flex: 1 }}>
        <Text style={styles.rowName}>{ranking.name}</Text>
        <Text style={styles.rowBlurb}>{ranking.blurb}</Text>
      </View>
      <View style={styles.cards}>
        {ranking.cards.map((card, i) => (
          <MiniCard key={i} card={card} index={i} />
        ))}
      </View>
    </View>
  );
}

export function RankingsOverlay(props: { visible: boolean; onClose: () => void }) {
  const themeMode = useStore((s) => s.themeMode);
  return (
    <Modal
      visible={props.visible}
      animationType="fade"
      transparent
      onRequestClose={props.onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.headerSpade}>♠</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.headerTitle}>What beats what</Text>
              <Text style={styles.headerSub}>best to worst</Text>
            </View>
            <Pressable onPress={props.onClose} hitSlop={14} style={styles.close}>
              <Text style={{ color: colors.inkDim, fontSize: 17, fontWeight: '600' }}>✕</Text>
            </Pressable>
          </View>
          <ScrollView
            contentContainerStyle={{ paddingBottom: 26, paddingTop: 4 }}
            showsVerticalScrollIndicator={false}
          >
            {RANKINGS.map((r, i) => (
              <RankRow key={r.name} ranking={r} index={i} />
            ))}
            <Text style={styles.footnote}>ties split the pot · suits never break ties</Text>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: '#00000045', padding: 14, paddingTop: 46 },
  sheet: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 14,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.lineSoft,
  },
  headerSpade: { color: colors.green, fontSize: 30, fontFamily: 'serif' },
  headerTitle: {
    color: colors.ink,
    fontSize: 19,
    fontFamily: 'serif',
    fontStyle: 'italic',
    fontWeight: '600',
  },
  headerSub: { color: colors.inkFaint, fontSize: 11, letterSpacing: 2, textTransform: 'uppercase' },
  close: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.lineSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 9.5,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.lineSoft,
  },
  rowNumber: {
    color: colors.inkFaint,
    fontSize: 12,
    fontFamily: 'serif',
    fontStyle: 'italic',
    width: 16,
    textAlign: 'center',
  },
  rowName: {
    color: colors.ink,
    fontSize: 16,
    fontFamily: 'serif',
    fontStyle: 'italic',
    fontWeight: '600',
  },
  rowBlurb: { color: colors.inkDim, fontSize: 11.5, marginTop: 1.5, letterSpacing: 0.3 },
  cards: { flexDirection: 'row', alignItems: 'center' },
  footnote: {
    color: colors.inkFaint,
    fontSize: 11,
    fontFamily: 'serif',
    fontStyle: 'italic',
    textAlign: 'center',
    marginTop: 14,
  },
});
