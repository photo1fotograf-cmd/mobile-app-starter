import { Image } from "expo-image";
import { memo } from "react";
import { View } from "react-native";
import Animated, {
  interpolate,
  type SharedValue,
  useAnimatedProps,
  useAnimatedStyle,
  useDerivedValue,
} from "react-native-reanimated";
import Svg, { Defs, G, LinearGradient, Mask, Path, RadialGradient, Rect, Stop } from "react-native-svg";

import { ink } from "@/lib/ink";
import { useThemeColors } from "@/lib/theme";

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedRect = Animated.createAnimatedComponent(Rect);

// Where the nib is at each moment of the writing, in the drawing's own units.
const penT = [...ink.penT];
const penX = [...ink.penX];
const penY = [...ink.penY];

const PEN_SIZE = 150;
const GLOW_SIZE = 64;

type Stroke = (typeof ink.strokes)[number];

// One pen stroke: the centre line of the letterform, uncovered from its start to its end as the nib passes.
const InkStroke = memo(function InkStroke({
  stroke,
  time,
  color,
}: {
  stroke: Stroke;
  time: SharedValue<number>;
  color: string;
}) {
  const dash = stroke.len + 2;
  const animatedProps = useAnimatedProps(() => {
    const p = Math.min(1, Math.max(0, (time.value - stroke.t0) / (stroke.t1 - stroke.t0)));
    return { strokeDashoffset: dash * (1 - p), strokeOpacity: p > 0 ? 1 : 0 };
  });
  return (
    <AnimatedPath
      d={stroke.d}
      fill="none"
      stroke={color}
      strokeWidth={stroke.w}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeDasharray={[dash, dash]}
      animatedProps={animatedProps}
    />
  );
});

/**
 * The names, written by a gold fountain pen.
 *
 * The gold-foil letterforms sit under a mask made of real pen strokes; `time` (ms) draws each stroke along its
 * path in writing order, and the nib follows the same path. `shine` (0–1) passes a highlight over the finished ink.
 */
export function Handwriting({
  width,
  time,
  shine,
}: {
  width: number;
  time: SharedValue<number>;
  shine: SharedValue<number>;
}) {
  const colors = useThemeColors();
  const scale = width / ink.width;
  const height = ink.height * scale;

  const namesDone = useAnimatedProps(() => ({
    fillOpacity: interpolate(time.value, [ink.namesEnd, ink.namesEnd + 350], [0, 1], "clamp"),
  }));
  const subDone = useAnimatedProps(() => ({
    fillOpacity: interpolate(time.value, [ink.total - 1, ink.total + 349], [0, 1], "clamp"),
  }));
  const shineBand = useAnimatedProps(() => ({ x: -320 + shine.value * (ink.width + 640) }));

  const x = useDerivedValue(() => interpolate(time.value, penT, penX, "clamp") * scale);
  const y = useDerivedValue(() => interpolate(time.value, penT, penY, "clamp") * scale);
  const penStyle = useAnimatedStyle(() => {
    const t = time.value;
    const shown =
      interpolate(t, [0, 60], [0, 1], "clamp") * interpolate(t, [ink.total - 1, ink.total + 500], [1, 0], "clamp");
    // The hand lifts a little as it leaves the paper and never holds perfectly still.
    const lift = interpolate(t, [ink.total - 1, ink.total + 500], [0, 1], "clamp");
    return {
      opacity: shown,
      transform: [
        { translateX: x.value + lift * 40 },
        { translateY: y.value - PEN_SIZE - lift * 50 },
        { rotate: `${Math.sin(t / 130) * 1.6 + Math.sin(t / 47) * 0.5}deg` },
      ],
    };
  });
  const glowStyle = useAnimatedStyle(() => {
    const t = time.value;
    const shown =
      interpolate(t, [0, 60], [0, 1], "clamp") * interpolate(t, [ink.total - 1, ink.total + 300], [1, 0], "clamp");
    return {
      opacity: shown * (0.75 + Math.sin(t / 60) * 0.25),
      transform: [{ translateX: x.value - GLOW_SIZE / 2 }, { translateY: y.value - GLOW_SIZE / 2 }],
    };
  });

  return (
    <View style={{ width, height }} accessible accessibilityRole="text" accessibilityLabel="Natalija i Aleksandar, i krštenje Maksima">
      <Svg width={width} height={height} viewBox={`0 0 ${ink.width} ${ink.height}`}>
        <Defs>
          <LinearGradient id="foil" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={colors.goldDeep} />
            <Stop offset="0.22" stopColor={colors.gold} />
            <Stop offset="0.42" stopColor={colors.goldLight} />
            <Stop offset="0.58" stopColor={colors.gold} />
            <Stop offset="0.8" stopColor={colors.goldDeep} />
            <Stop offset="1" stopColor={colors.gold} />
          </LinearGradient>
          <LinearGradient id="band" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor={colors.maskOff} />
            <Stop offset="0.5" stopColor={colors.maskOn} />
            <Stop offset="1" stopColor={colors.maskOff} />
          </LinearGradient>
          <Mask id="written" maskUnits="userSpaceOnUse" x={0} y={0} width={ink.width} height={ink.height}>
            {ink.strokes.map((stroke) => (
              <InkStroke key={stroke.t0} stroke={stroke} time={time} color={colors.maskOn} />
            ))}
          </Mask>
          <Mask id="shine" maskUnits="userSpaceOnUse" x={0} y={0} width={ink.width} height={ink.height}>
            <AnimatedRect y={0} width={320} height={ink.height} fill="url(#band)" animatedProps={shineBand} />
          </Mask>
        </Defs>
        <G mask="url(#written)">
          <Path d={ink.namesOutline} fill="url(#foil)" />
          <Path d={ink.subOutline} fill="url(#foil)" />
        </G>
        {/* Once a line is written its letterforms stand complete, hairlines included. */}
        <AnimatedPath d={ink.namesOutline} fill="url(#foil)" animatedProps={namesDone} />
        <AnimatedPath d={ink.subOutline} fill="url(#foil)" animatedProps={subDone} />
        <G mask="url(#shine)">
          <Path d={ink.namesOutline} fill={colors.goldShine} />
          <Path d={ink.subOutline} fill={colors.goldShine} />
        </G>
      </Svg>
      <Animated.View
        pointerEvents="none"
        style={[{ position: "absolute", left: 0, top: 0, width: GLOW_SIZE, height: GLOW_SIZE }, glowStyle]}
      >
        <Svg width={GLOW_SIZE} height={GLOW_SIZE}>
          <Defs>
            <RadialGradient id="nibGlow" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={colors.goldShine} stopOpacity={0.95} />
              <Stop offset="0.35" stopColor={colors.glow} stopOpacity={0.5} />
              <Stop offset="1" stopColor={colors.glow} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect width={GLOW_SIZE} height={GLOW_SIZE} fill="url(#nibGlow)" />
        </Svg>
      </Animated.View>
      <Animated.View
        pointerEvents="none"
        style={[{ position: "absolute", left: 0, top: 0, width: PEN_SIZE, height: PEN_SIZE }, penStyle]}
      >
        <Image source={require("../../assets/pen.png")} style={{ width: PEN_SIZE, height: PEN_SIZE }} contentFit="contain" />
      </Animated.View>
    </View>
  );
}
