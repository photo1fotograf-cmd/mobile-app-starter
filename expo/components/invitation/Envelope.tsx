import { Image } from "expo-image";
import { LinearGradient as Sheen } from "expo-linear-gradient";
import { useEffect } from "react";
import { View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  interpolate,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import Svg, { Defs, Ellipse, LinearGradient, Path, Polygon, RadialGradient, Rect, Stop } from "react-native-svg";

import { useReduceMotion } from "@/lib/motion";
import { useThemeColors } from "@/lib/theme";

export type EnvelopeSize = { width: number; height: number };

/** How far down the envelope the top flap reaches when closed. */
export function flapHeight(size: EnvelopeSize): number {
  return Math.round(size.height * 0.56);
}

// The fold lines of the pocket meet a little above the middle, under the tip of the flap.
const MEET = 0.5;

/** The inside of the envelope: its lining, and the warm light that comes out when it opens. */
export function EnvelopeInside({ size, glow }: { size: EnvelopeSize; glow: SharedValue<number> }) {
  const colors = useThemeColors();
  const { width, height } = size;
  const glowStyle = useAnimatedStyle(() => ({
    opacity: glow.value,
    transform: [{ scale: 0.7 + glow.value * 0.3 }],
  }));
  const glowW = width * 1.9;
  const glowH = height * 1.5;
  return (
    <View style={{ width, height }}>
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id="lining" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={colors.linerDeep} />
            <Stop offset="0.5" stopColor={colors.liner} />
            <Stop offset="1" stopColor={colors.envelopeShade} />
          </LinearGradient>
        </Defs>
        <Rect width={width} height={height} rx={6} fill="url(#lining)" />
      </Svg>
      <Animated.View
        pointerEvents="none"
        style={[
          { position: "absolute", left: (width - glowW) / 2, top: -glowH * 0.55, width: glowW, height: glowH },
          glowStyle,
        ]}
      >
        <Svg width={glowW} height={glowH}>
          <Defs>
            <RadialGradient id="inner" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={colors.goldShine} stopOpacity={0.95} />
              <Stop offset="0.35" stopColor={colors.glow} stopOpacity={0.6} />
              <Stop offset="1" stopColor={colors.glow} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Ellipse cx={glowW / 2} cy={glowH / 2} rx={glowW / 2} ry={glowH / 2} fill="url(#inner)" />
        </Svg>
      </Animated.View>
    </View>
  );
}

function FlapShape({ size, inside }: { size: EnvelopeSize; inside: boolean }) {
  const colors = useThemeColors();
  const { width } = size;
  const h = flapHeight(size);
  // A softly rounded point, as a folded paper flap has.
  const d = `M0 0 L${width} 0 L${width / 2 + 16} ${h - 11} Q${width / 2} ${h} ${width / 2 - 16} ${h - 11} Z`;
  return (
    <Svg width={width} height={h}>
      <Defs>
        <LinearGradient id={inside ? "flapIn" : "flapOut"} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={inside ? colors.linerDeep : colors.envelopeMid} />
          <Stop offset="1" stopColor={inside ? colors.liner : colors.envelope} />
        </LinearGradient>
      </Defs>
      <Path
        d={d}
        fill={`url(#${inside ? "flapIn" : "flapOut"})`}
        stroke={inside ? colors.goldLight : colors.envelopeLine}
        strokeWidth={inside ? 1.5 : 0.75}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/**
 * The top flap, hinged along the top edge and turning in real perspective.
 *
 * It is mounted twice: `side="outer"` lies over the pocket until it stands upright, `side="inner"` shows its lining
 * from there on and sits behind the card, so the card can rise in front of the opened flap.
 */
export function EnvelopeFlap({
  size,
  flap,
  side,
}: {
  size: EnvelopeSize;
  flap: SharedValue<number>;
  side: "outer" | "inner";
}) {
  const h = flapHeight(size);
  const style = useAnimatedStyle(() => {
    const showsOuter = flap.value < 90;
    return {
      opacity: (side === "outer") === showsOuter ? 1 : 0,
      transform: [{ perspective: 900 }, { rotateX: `${flap.value}deg` }],
    };
  });
  return (
    <Animated.View
      style={[{ position: "absolute", left: 0, top: 0, width: size.width, height: h, transformOrigin: "50% 0%" }, style]}
    >
      <FlapShape size={size} inside={side === "inner"} />
    </Animated.View>
  );
}

/** The front of the envelope: two side folds and the bottom fold that hold the card. */
export function EnvelopePocket({ size, flap }: { size: EnvelopeSize; flap: SharedValue<number> }) {
  const colors = useThemeColors();
  const { width, height } = size;
  const cx = width / 2;
  const cy = height * MEET;
  const h = flapHeight(size);
  // The shadow the closed flap casts on the pocket, gone once the flap lifts.
  const castStyle = useAnimatedStyle(() => ({ opacity: interpolate(flap.value, [0, 70], [0.28, 0], "clamp") }));
  return (
    <View style={{ width, height }}>
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id="foldL" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor={colors.envelope} />
            <Stop offset="1" stopColor={colors.envelopeShade} />
          </LinearGradient>
          <LinearGradient id="foldR" x1="1" y1="0" x2="0" y2="0">
            <Stop offset="0" stopColor={colors.envelope} />
            <Stop offset="1" stopColor={colors.envelopeShade} />
          </LinearGradient>
          <LinearGradient id="foldB" x1="0" y1="1" x2="0" y2="0">
            <Stop offset="0" stopColor={colors.envelope} />
            <Stop offset="0.75" stopColor={colors.envelopeMid} />
            <Stop offset="1" stopColor={colors.envelopeShade} />
          </LinearGradient>
        </Defs>
        <Path d={`M6 0 Q0 0 0 6 L0 ${height - 6} Q0 ${height} 6 ${height} L${cx} ${cy} Z`} fill="url(#foldL)" />
        <Path
          d={`M${width - 6} 0 Q${width} 0 ${width} 6 L${width} ${height - 6} Q${width} ${height} ${width - 6} ${height} L${cx} ${cy} Z`}
          fill="url(#foldR)"
        />
        <Path d={`M0 0 L${cx} ${cy} L${width} 0`} fill="none" stroke={colors.envelopeLine} strokeWidth={0.75} />
        <Polygon
          points={`0,${height} ${cx - 14},${cy + 6} ${cx + 14},${cy + 6} ${width},${height}`}
          fill="url(#foldB)"
          stroke={colors.envelopeLine}
          strokeWidth={0.75}
          strokeLinejoin="round"
        />
      </Svg>
      <Animated.View pointerEvents="none" style={[{ position: "absolute", left: 0, top: 5 }, castStyle]}>
        <Svg width={width} height={h + 8}>
          <Polygon points={`0,0 ${width},0 ${cx},${h + 4}`} fill={colors.shadow} />
        </Svg>
      </Animated.View>
    </View>
  );
}

/** The gold wax seal with the couple's initials. It catches the light while it waits, and breaks in two when tapped. */
export function WaxSeal({ diameter, broken, drop }: { diameter: number; broken: SharedValue<number>; drop: number }) {
  const colors = useThemeColors();
  const reduce = useReduceMotion();
  const half = Math.round(diameter / 2);
  const full = half * 2;
  const sweep = useSharedValue(0);

  useEffect(() => {
    if (reduce) return;
    sweep.value = withRepeat(
      withSequence(withDelay(1400, withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.cubic) })), withTiming(0, { duration: 0 })),
      -1,
      false,
    );
    return () => cancelAnimation(sweep);
  }, [reduce, sweep]);

  const leftStyle = useAnimatedStyle(() => {
    const b = broken.value;
    return {
      opacity: interpolate(b, [0.55, 1], [1, 0], "clamp"),
      transform: [{ translateX: -b * full * 0.42 }, { translateY: b * b * drop }, { rotate: `${-b * 34}deg` }],
    };
  });
  const rightStyle = useAnimatedStyle(() => {
    const b = broken.value;
    return {
      opacity: interpolate(b, [0.55, 1], [1, 0], "clamp"),
      transform: [{ translateX: b * full * 0.46 }, { translateY: b * b * drop * 0.85 }, { rotate: `${b * 41}deg` }],
    };
  });
  const sheenStyle = useAnimatedStyle(() => ({
    opacity: interpolate(broken.value, [0, 0.1], [1, 0], "clamp"),
    transform: [{ translateX: -full + sweep.value * full * 2 }, { rotate: "18deg" }],
  }));
  const flashStyle = useAnimatedStyle(() => ({
    opacity: interpolate(broken.value, [0, 0.12, 0.5], [0, 0.9, 0], "clamp"),
    transform: [{ scale: 0.6 + broken.value * 1.6 }],
  }));

  const seal = require("../../assets/seal.png");
  return (
    <View style={{ width: full, height: full }}>
      <Animated.View pointerEvents="none" style={[{ position: "absolute", left: 0, top: 0, width: full, height: full }, flashStyle]}>
        <Svg width={full} height={full}>
          <Defs>
            <RadialGradient id="flash" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={colors.goldShine} stopOpacity={1} />
              <Stop offset="1" stopColor={colors.glow} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect width={full} height={full} fill="url(#flash)" />
        </Svg>
      </Animated.View>
      <Animated.View style={[{ position: "absolute", left: 0, top: 0, width: half, height: full, overflow: "hidden" }, leftStyle]}>
        <Image source={seal} style={{ width: full, height: full }} contentFit="contain" />
      </Animated.View>
      <Animated.View style={[{ position: "absolute", left: half, top: 0, width: half, height: full, overflow: "hidden" }, rightStyle]}>
        <Image source={seal} style={{ width: full, height: full, marginLeft: -half }} contentFit="contain" />
      </Animated.View>
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          left: full * 0.1,
          top: full * 0.1,
          width: full * 0.8,
          height: full * 0.8,
          borderRadius: full,
          overflow: "hidden",
        }}
      >
        <Animated.View style={[{ width: full * 0.45, height: full }, sheenStyle]}>
          <Sheen
            colors={[colors.shineClear, colors.shine, colors.shineClear]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={{ flex: 1 }}
          />
        </Animated.View>
      </View>
    </View>
  );
}

/** The soft shadow the envelope casts on the table. */
export function EnvelopeShadow({ size }: { size: EnvelopeSize }) {
  const colors = useThemeColors();
  const w = size.width * 1.25;
  const h = 46;
  return (
    <Svg width={w} height={h}>
      <Defs>
        <RadialGradient id="cast" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={colors.shadow} stopOpacity={0.38} />
          <Stop offset="1" stopColor={colors.shadow} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Ellipse cx={w / 2} cy={h / 2} rx={w / 2} ry={h / 2} fill="url(#cast)" />
    </Svg>
  );
}
