import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { colors } from '../theme';

export interface Flight {
  id: string;
  from: { x: number; y: number };
  to: { x: number; y: number };
}

const CHIPS_PER_FLIGHT = 6;

function FlyingChip(props: { flight: Flight; index: number }) {
  const { flight, index } = props;
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(progress, {
      toValue: 1,
      duration: 520,
      delay: index * 55,
      easing: Easing.bezier(0.3, 0.7, 0.35, 1),
      useNativeDriver: true,
    }).start();
  }, [progress, index]);

  const jitterX = ((index * 37) % 22) - 11;
  const jitterY = ((index * 53) % 18) - 9;
  const translateX = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [flight.from.x + jitterX, flight.to.x],
  });
  const translateY = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [flight.from.y + jitterY, flight.to.y],
  });
  const opacity = progress.interpolate({
    inputRange: [0, 0.08, 0.85, 1],
    outputRange: [0, 1, 1, 0],
  });
  const scale = progress.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.7, 1.1, 0.5] });

  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.chip, { opacity, transform: [{ translateX }, { translateY }, { scale }] }]}
    />
  );
}

/** Absolute overlay that animates little gold chips along the given flights. */
export function ChipFly(props: { flights: Flight[] }) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {props.flights.map((f) =>
        Array.from({ length: CHIPS_PER_FLIGHT }, (_, i) => (
          <FlyingChip key={`${f.id}-${i}`} flight={f} index={i} />
        )),
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    position: 'absolute',
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: colors.gold,
    borderWidth: 2.5,
    borderColor: '#F4D48C',
  },
});
