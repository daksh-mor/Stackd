import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Ellipse, G, Rect } from 'react-native-svg';
import { colors } from '../theme';

export function TableBackgroundSvg() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%" viewBox="0 0 400 600" preserveAspectRatio="none">
        <G opacity={0.18}>
          {/* outer table bumper */}
          <Rect
            x="20"
            y="70"
            width="360"
            height="460"
            rx="180"
            stroke={colors.inkDim}
            strokeWidth="1.8"
            fill="none"
            strokeDasharray="12 4"
          />
          {/* inner rail line */}
          <Rect
            x="32"
            y="82"
            width="336"
            height="436"
            rx="168"
            stroke={colors.greenDim}
            strokeWidth="1.2"
            fill="none"
          />
          {/* center felt accent ellipse */}
          <Ellipse
            cx="200"
            cy="300"
            rx="120"
            ry="160"
            stroke={colors.gold}
            strokeWidth="0.8"
            strokeOpacity="0.4"
            fill="none"
          />
        </G>
      </Svg>
    </View>
  );
}
