import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { HomeScreen } from './src/screens/HomeScreen';
import { SetupScreen } from './src/screens/SetupScreen';
import { SummaryScreen } from './src/screens/SummaryScreen';
import { TableScreen } from './src/screens/TableScreen';
import { useStore } from './src/store/gameStore';
import { colors } from './src/theme';

export default function App() {
  const hydrated = useStore((s) => s.hydrated);
  const screen = useStore((s) => s.screen);
  const game = useStore((s) => s.game);
  const hydrate = useStore((s) => s.hydrate);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  let content: React.ReactNode;
  if (!hydrated) {
    content = (
      <View style={styles.splash}>
        <Text style={styles.splashSpade}>♠</Text>
      </View>
    );
  } else if (screen === 'table' && game) {
    content = <TableScreen />;
  } else if (screen === 'summary' && game) {
    content = <SummaryScreen />;
  } else if (screen === 'setup') {
    content = <SetupScreen />;
  } else {
    content = <HomeScreen />;
  }

  return (
    <SafeAreaProvider>
      <View style={styles.root}>
        <StatusBar style="light" />
        {content}
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  splash: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  splashSpade: { color: colors.greenDim, fontSize: 60, fontFamily: 'serif' },
});
