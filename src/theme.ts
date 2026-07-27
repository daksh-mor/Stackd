import { Platform, TextStyle } from 'react-native';
import { useStore } from './store/gameStore';

export interface ThemePalette {
  bg: string;
  bgRaised: string;
  surface: string;
  surfaceHigh: string;
  line: string;
  lineSoft: string;
  felt: string;
  green: string;
  greenDim: string;
  gold: string;
  goldBright: string;
  ink: string;
  inkDim: string;
  inkFaint: string;
  danger: string;
  paper: string;
}

export const lightColors: ThemePalette = {
  bg: '#F4F6F4',
  bgRaised: '#EAEEEC',
  surface: '#FFFFFF',
  surfaceHigh: '#EFF3F0',
  line: '#D5DDD7',
  lineSoft: '#E3E9E5',
  felt: '#E2EDE6',
  green: '#206E46',
  greenDim: '#32855A',
  gold: '#BA8826',
  goldBright: '#D49B28',
  ink: '#161B18',
  inkDim: '#526058',
  inkFaint: '#8E9C94',
  danger: '#D93838',
  paper: '#253029',
};

export const darkColors: ThemePalette = {
  bg: '#0A0D0B',
  bgRaised: '#101512',
  surface: '#131A16',
  surfaceHigh: '#1A241E',
  line: '#243029',
  lineSoft: '#1C2620',
  felt: '#153826',
  green: '#4DBE8A',
  greenDim: '#2C6B4E',
  gold: '#D9A94E',
  goldBright: '#F0C36A',
  ink: '#E8EDE9',
  inkDim: '#8DA096',
  inkFaint: '#55645C',
  danger: '#C05B50',
  paper: '#E9E4D6',
};

function getActivePalette(): ThemePalette {
  try {
    const mode = useStore.getState().themeMode;
    return mode === 'dark' ? darkColors : lightColors;
  } catch {
    return lightColors;
  }
}

export const colors: ThemePalette = {
  get bg() { return getActivePalette().bg; },
  get bgRaised() { return getActivePalette().bgRaised; },
  get surface() { return getActivePalette().surface; },
  get surfaceHigh() { return getActivePalette().surfaceHigh; },
  get line() { return getActivePalette().line; },
  get lineSoft() { return getActivePalette().lineSoft; },
  get felt() { return getActivePalette().felt; },
  get green() { return getActivePalette().green; },
  get greenDim() { return getActivePalette().greenDim; },
  get gold() { return getActivePalette().gold; },
  get goldBright() { return getActivePalette().goldBright; },
  get ink() { return getActivePalette().ink; },
  get inkDim() { return getActivePalette().inkDim; },
  get inkFaint() { return getActivePalette().inkFaint; },
  get danger() { return getActivePalette().danger; },
  get paper() { return getActivePalette().paper; },
};

export const numeral: TextStyle = {
  fontVariant: ['tabular-nums'],
  fontWeight: '700',
  color: colors.ink,
  ...(Platform.OS === 'android' ? { includeFontPadding: false } : null),
};

export const radii = { sm: 8, md: 12, lg: 18, xl: 26 } as const;

