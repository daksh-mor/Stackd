import React, { useRef } from 'react';
import {
  Animated,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import { colors, numeral, radii } from '../theme';
import * as haptics from '../haptics';

type Kind = 'primary' | 'gold' | 'ghost' | 'danger' | 'dim';

const kindStyles: Record<Kind, { bg: string; fg: string; border?: string }> = {
  primary: { bg: colors.green, fg: '#FFFFFF' },
  gold: { bg: colors.gold, fg: '#FFFFFF' },
  ghost: { bg: 'transparent', fg: colors.ink, border: colors.line },
  danger: { bg: 'transparent', fg: colors.danger, border: '#F8D7D7' },
  dim: { bg: colors.surfaceHigh, fg: colors.inkDim },
};

export function Btn(props: {
  label: string;
  sub?: string;
  onPress: () => void;
  kind?: Kind;
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  haptic?: boolean;
}) {
  const { label, sub, onPress, kind = 'ghost', size = 'md', disabled, style } = props;
  const k = kindStyles[kind];
  const scale = useRef(new Animated.Value(1)).current;
  const animate = (to: number) =>
    Animated.spring(scale, { toValue: to, useNativeDriver: true, speed: 40, bounciness: 4 }).start();

  const heights = { sm: 40, md: 54, lg: 64 };
  const fonts = { sm: 13, md: 16, lg: 18 };

  return (
    <Pressable
      disabled={disabled}
      onPressIn={() => animate(0.96)}
      onPressOut={() => animate(1)}
      onPress={() => {
        if (props.haptic !== false) haptics.tap();
        onPress();
      }}
      style={{ flexGrow: 1, flexBasis: 0, opacity: disabled ? 0.35 : 1 }}
    >
      <Animated.View
        style={[
          styles.btn,
          {
            height: heights[size],
            backgroundColor: k.bg,
            borderColor: k.border ?? 'transparent',
            borderWidth: k.border ? StyleSheet.hairlineWidth * 2 : 0,
            transform: [{ scale }],
          },
          style,
        ]}
      >
        <Text
          numberOfLines={1}
          style={{ color: k.fg, fontSize: fonts[size], fontWeight: '700', letterSpacing: 0.4 }}
        >
          {label}
        </Text>
        {sub ? (
          <Text style={[numeral, { color: k.fg, opacity: 0.75, fontSize: fonts[size] - 3 }]}>
            {sub}
          </Text>
        ) : null}
      </Animated.View>
    </Pressable>
  );
}

export function IconBtn(props: {
  glyph: string;
  onPress: () => void;
  disabled?: boolean;
  color?: string;
  size?: number;
  label?: string;
}) {
  const { glyph, onPress, disabled, color = colors.inkDim, size = 44 } = props;
  return (
    <Pressable
      disabled={disabled}
      onPress={() => {
        haptics.tap();
        onPress();
      }}
      style={({ pressed }) => [
        styles.iconBtn,
        {
          width: size + 14,
          height: size,
          opacity: disabled ? 0.25 : pressed ? 0.6 : 1,
        },
      ]}
    >
      <Text style={{ color, fontSize: size * 0.52, fontWeight: '600' }}>{glyph}</Text>
      {props.label ? (
        <Text style={{ color: colors.inkFaint, fontSize: 9, letterSpacing: 1.2, marginTop: -2 }}>
          {props.label}
        </Text>
      ) : null}
    </Pressable>
  );
}

export function Divider() {
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.line }} />;
}

const styles = StyleSheet.create({
  btn: {
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  iconBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.md,
  },
});
