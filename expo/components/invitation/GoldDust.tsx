import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

import { useReduceMotion } from "@/lib/motion";
import { useThemeColors } from "@/lib/theme";

// A fixed scatter, so the dust is the same quiet drift every time.
const motes = Array.from({ length: 18 }, (_, i) => {
  const r = (n: number) => {
    const v = Math.sin((i + 1) * 12.9898 * n) * 43758.5453;
    return v - Math.floor(v);
  };
  return { x: r(1), y: r(2), size: 2 + r(3) * 3.5, speed: 1 + Math.floor(r(4) * 3), phase: r(5), sway: 8 + r(6) * 18 };
});

function Mote({
  mote,
  clock,
  width,
  height,
  color,
}: {
  mote: (typeof motes)[number];
  clock: SharedValue<number>;
  width: number;
  height: number;
  color: string;
}) {
  const style = useAnimatedStyle(() => {
    const t = (clock.value * mote.speed + mote.phase) % 1;
    // Each mote rises a third of the screen in its life and starts again while it is invisible.
    const y = (mote.y + 0.15 - t * 0.3) * height;
    return {
      opacity: Math.sin(t * Math.PI) * 0.75,
      transform: [
        { translateX: mote.x * width + Math.sin((t + mote.phase) * Math.PI * 4) * mote.sway },
        { translateY: y },
      ],
    };
  });
  return (
    <Animated.View
      style={[
        { position: "absolute", left: 0, top: 0, width: mote.size, height: mote.size, borderRadius: mote.size, backgroundColor: color },
        style,
      ]}
    />
  );
}

/** Gold dust drifting up through the light. */
export function GoldDust({ width, height }: { width: number; height: number }) {
  const colors = useThemeColors();
  const reduce = useReduceMotion();
  const clock = useSharedValue(0);

  useEffect(() => {
    if (reduce) return;
    clock.value = withRepeat(withTiming(1, { duration: 38000, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(clock);
  }, [clock, reduce]);

  if (reduce) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {motes.map((mote) => (
        <Mote key={mote.phase} mote={mote} clock={clock} width={width} height={height} color={colors.goldLight} />
      ))}
    </View>
  );
}
