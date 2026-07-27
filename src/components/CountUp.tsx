import React, { useEffect, useRef, useState } from 'react';
import { StyleProp, Text, TextStyle } from 'react-native';
import { chips } from '../format';

/** Number that eases toward its new value (used for pot and stacks). */
export function CountUp(props: {
  value: number;
  style?: StyleProp<TextStyle>;
  duration?: number;
  prefix?: string;
}) {
  const { value, style, duration = 500, prefix = '' } = props;
  const [display, setDisplay] = useState(value);
  const shown = useRef(value);

  useEffect(() => {
    const from = shown.current;
    const to = value;
    if (from === to) return;
    const start = Date.now();
    let raf = 0;
    const step = () => {
      const t = Math.min(1, (Date.now() - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const v = Math.round(from + (to - from) * eased);
      shown.current = v;
      setDisplay(v);
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);

  return (
    <Text style={style} numberOfLines={1}>
      {prefix}
      {chips(display)}
    </Text>
  );
}
