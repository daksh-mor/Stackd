import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import {
  actInHand,
  addPlayer as engineAddPlayer,
  awardHandPots,
  cashOut as engineCashOut,
  createGame,
  dealNextStreet,
  endGame as engineEndGame,
  rebuy as engineRebuy,
  startNextHand,
} from '../engine';
import type { GameConfig, GameState, PlayerAction } from '../engine';

const SAVE_KEY = 'stackd/save/v1';
const MAX_UNDO = 200;

export type Screen = 'home' | 'setup' | 'table' | 'summary';

interface SaveFile {
  game: GameState;
  snapshots: GameState[];
  screen: Screen;
}

export type ThemeMode = 'light' | 'dark';

interface StackdStore {
  hydrated: boolean;
  screen: Screen;
  game: GameState | null;
  snapshots: GameState[];
  savedGame: SaveFile | null; // present when a resumable game exists on disk
  themeMode: ThemeMode;

  hydrate(): Promise<void>;
  toggleTheme(): void;
  goToSetup(): void;
  goHome(): void;
  resumeSaved(): void;
  discardSaved(): void;

  newGame(config: GameConfig, names: string[], buttonIndex: number): void;
  act(action: PlayerAction): void;
  deal(): void;
  award(winnersByPot: string[][]): void;
  nextHand(): void;
  undo(): void;
  rebuy(playerId: string, amount: number): void;
  addPlayer(name: string, buyIn: number): void;
  cashOut(playerId: string): void;
  endGame(): void;
  finishToSummary(): void;
  closeGame(): void;
}

function persist(state: Pick<StackdStore, 'game' | 'snapshots' | 'screen'>): void {
  if (!state.game) {
    AsyncStorage.removeItem(SAVE_KEY).catch(() => {});
    return;
  }
  const file: SaveFile = {
    game: state.game,
    snapshots: state.snapshots.slice(-MAX_UNDO),
    screen: state.screen,
  };
  AsyncStorage.setItem(SAVE_KEY, JSON.stringify(file)).catch(() => {});
}

export const useStore = create<StackdStore>((set, get) => {
  /** Run a pure engine transition with snapshot + autosave; ignore illegal ops. */
  const mutate = (fn: (g: GameState) => GameState) => {
    const { game, snapshots } = get();
    if (!game) return;
    try {
      const next = fn(game);
      const newSnapshots = [...snapshots, game].slice(-MAX_UNDO);
      set({ game: next, snapshots: newSnapshots });
      persist(get());
    } catch {
      // The UI only offers legal actions; anything else is a stale double-tap.
    }
  };

  return {
    hydrated: false,
    screen: 'home',
    game: null,
    snapshots: [],
    savedGame: null,
    themeMode: 'light',

    async hydrate() {
      try {
        const [rawGame, savedTheme] = await Promise.all([
          AsyncStorage.getItem(SAVE_KEY),
          AsyncStorage.getItem('stackd/theme/v1'),
        ]);
        if (savedTheme === 'dark' || savedTheme === 'light') {
          set({ themeMode: savedTheme });
        }
        if (rawGame) {
          const file = JSON.parse(rawGame) as SaveFile;
          if (file.game && file.game.phase !== 'ended') {
            set({ savedGame: file, hydrated: true });
            return;
          }
        }
      } catch {
        // corrupt save: start fresh
      }
      set({ hydrated: true });
    },

    toggleTheme() {
      const next = get().themeMode === 'light' ? 'dark' : 'light';
      set({ themeMode: next });
      AsyncStorage.setItem('stackd/theme/v1', next).catch(() => {});
    },

    goToSetup: () => set({ screen: 'setup' }),
    goHome: () => set({ screen: 'home' }),

    resumeSaved() {
      const file = get().savedGame;
      if (!file) return;
      set({
        game: file.game,
        snapshots: file.snapshots ?? [],
        screen: file.game.phase === 'ended' ? 'summary' : 'table',
        savedGame: null,
      });
    },

    discardSaved() {
      set({ savedGame: null });
      AsyncStorage.removeItem(SAVE_KEY).catch(() => {});
    },

    newGame(config, names, buttonIndex) {
      const game = startNextHand(createGame(config, names, buttonIndex));
      set({ game, snapshots: [], screen: 'table', savedGame: null });
      persist(get());
    },

    act: (action) => mutate((g) => actInHand(g, action)),
    deal: () => mutate((g) => dealNextStreet(g)),
    award: (winners) => mutate((g) => awardHandPots(g, winners)),
    nextHand: () => mutate((g) => startNextHand(g)),
    rebuy: (playerId, amount) => mutate((g) => engineRebuy(g, playerId, amount)),
    addPlayer: (name, buyIn) => mutate((g) => engineAddPlayer(g, name, buyIn)),
    cashOut: (playerId) => mutate((g) => engineCashOut(g, playerId)),
    endGame: () => mutate((g) => engineEndGame(g)),

    undo() {
      const { snapshots } = get();
      if (snapshots.length === 0) return;
      const prev = snapshots[snapshots.length - 1];
      set({
        game: prev,
        snapshots: snapshots.slice(0, -1),
        screen: prev.phase === 'ended' ? 'summary' : 'table',
      });
      persist(get());
    },

    finishToSummary() {
      set({ screen: 'summary' });
      persist(get());
    },

    closeGame() {
      set({ game: null, snapshots: [], screen: 'home', savedGame: null });
      AsyncStorage.removeItem(SAVE_KEY).catch(() => {});
    },
  };
});
