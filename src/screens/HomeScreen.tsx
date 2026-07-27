import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Btn, IconBtn } from '../components/ui';
import { chips } from '../format';
import { useStore } from '../store/gameStore';
import { colors, radii } from '../theme';

export function HomeScreen() {
  const savedGame = useStore((s) => s.savedGame);
  const resumeSaved = useStore((s) => s.resumeSaved);
  const discardSaved = useStore((s) => s.discardSaved);
  const goToSetup = useStore((s) => s.goToSetup);
  const themeMode = useStore((s) => s.themeMode);
  const toggleTheme = useStore((s) => s.toggleTheme);

  const saved = savedGame?.game;

  return (
    <SafeAreaView style={styles.root}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', paddingTop: 4 }}>
          <IconBtn
            glyph={themeMode === 'dark' ? '☀️' : '🌙'}
            label={themeMode === 'dark' ? 'LIGHT' : 'DARK'}
            onPress={toggleTheme}
          />
        </View>

        <View style={styles.hero}>
          <Text style={styles.spade}>♠</Text>
          <Text style={styles.title}>STACKD</Text>
          <Text style={styles.tagline}>the phone is the chips</Text>
        </View>

        <View style={styles.actions}>
          {saved ? (
            <View style={styles.resumeCard}>
              <Text style={styles.resumeLabel}>GAME IN PROGRESS</Text>
              <Text style={styles.resumeInfo}>
                {saved.players.filter((p) => p.inGame).length} players · hand #
                {saved.handNumber} · blinds {chips(saved.config.smallBlind)}/
                {chips(saved.config.bigBlind)}
              </Text>
              <View style={{ gap: 8, marginTop: 4 }}>
                <Btn label="Resume game" kind="gold" size="lg" onPress={resumeSaved} />
                <Btn
                  label="Start fresh game"
                  kind="ghost"
                  size="md"
                  onPress={() => {
                    discardSaved();
                    goToSetup();
                  }}
                />
              </View>
            </View>
          ) : (
            <Btn label="New game" kind="primary" size="lg" onPress={goToSetup} />
          )}
        </View>

        <Text style={styles.footer}>offline · no accounts · no ads</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingVertical: 32,
    justifyContent: 'space-between',
    alignItems: 'stretch',
  },
  hero: { alignItems: 'center', marginTop: 40, marginBottom: 20 },
  spade: { fontSize: 64, color: colors.green, fontFamily: 'serif' },
  title: {
    color: colors.ink,
    fontSize: 42,
    fontWeight: '800',
    letterSpacing: 9,
    marginTop: 8,
  },
  tagline: {
    color: colors.inkDim,
    fontSize: 13,
    letterSpacing: 1.5,
    marginTop: 6,
    fontFamily: 'serif',
    fontStyle: 'italic',
  },
  actions: { gap: 14, marginVertical: 20 },
  resumeCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 20,
    gap: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  resumeLabel: { color: colors.gold, fontSize: 11, fontWeight: '800', letterSpacing: 2 },
  resumeInfo: { color: colors.inkDim, fontSize: 13.5, lineHeight: 20 },
  footer: {
    color: colors.inkFaint,
    textAlign: 'center',
    fontSize: 11,
    letterSpacing: 1.6,
    marginTop: 10,
  },
});
