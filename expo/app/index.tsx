import { StatusBar } from "expo-status-bar";
import { SymbolView } from "expo-symbols";
import { useCallback, useEffect, useRef, useState } from "react";
import { type LayoutChangeEvent, Pressable, ScrollView, type ScrollViewInstance, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";

import {
  EnvelopeFlap,
  EnvelopeInside,
  EnvelopePocket,
  EnvelopeShadow,
  flapHeight,
  WaxSeal,
} from "@/components/invitation/Envelope";
import { GoldDust } from "@/components/invitation/GoldDust";
import { InvitationCard } from "@/components/invitation/InvitationCard";
import { impact, success } from "@/lib/haptics";
import { ink } from "@/lib/ink";
import { useReduceMotion } from "@/lib/motion";
import { playSound, setSoundMuted, stopAllSounds, stopSound, unlockSound } from "@/lib/sound";
import { symbolProps } from "@/lib/symbols";
import { useAppColorScheme, useThemeColors } from "@/lib/theme";

type Phase = "closed" | "opening" | "writing" | "done";

const unfold = Easing.inOut(Easing.cubic);

export default function InvitationScreen() {
  const colors = useThemeColors();
  const scheme = useAppColorScheme();
  const insets = useSafeAreaInsets();
  const reduce = useReduceMotion();
  const { width: W, height: H } = useWindowDimensions();

  const [phase, setPhase] = useState<Phase>("closed");
  const [cardOnTop, setCardOnTop] = useState(false);
  const [muted, setMuted] = useState(false);
  const cardW = Math.min(W - 32, 440);
  const [cardH, setCardH] = useState(cardW * 2.1);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const scroll = useRef<ScrollViewInstance>(null);

  // The envelope, upright as a phone is held, with the card tucked inside at a smaller scale.
  const envW = Math.round(Math.min(W * 0.76, 330));
  const envH = Math.round(Math.min(envW * 1.36, H * 0.56));
  const env = { width: envW, height: envH };
  const envLeft = (W - envW) / 2;
  const envTop = (H - envH) / 2;
  const sealSize = Math.round(envW * 0.34);

  // Room above the card for the sound control, so it never sits on the ornament.
  const padTop = insets.top + 52;
  const padBottom = insets.bottom + 76;
  const contentH = Math.max(H, cardH + padTop + padBottom);
  const cardTop = Math.max(padTop, (contentH - padBottom + padTop - cardH) / 2);
  const tucked = Math.min((envW * 0.9) / cardW, (envH * 0.93) / cardH);
  // From resting in the envelope to standing clear of its top edge.
  const insideY = H / 2 - (cardTop + cardH / 2);
  const riseBy = envH / 2 + (cardH * tucked) / 2 + 6;
  const dropBy = envH * 0.62;

  const float = useSharedValue(0.5);
  const seal = useSharedValue(0);
  const flap = useSharedValue(0);
  const glow = useSharedValue(0);
  const rise = useSharedValue(0);
  const present = useSharedValue(0);
  const leave = useSharedValue(0);
  const intro = useSharedValue(0);
  const time = useSharedValue(0);
  const shine = useSharedValue(0);
  const details = useSharedValue(0);
  const hint = useSharedValue(1);

  useEffect(() => {
    if (reduce) return;
    float.value = withRepeat(withTiming(1, { duration: 3400, easing: Easing.inOut(Easing.sin) }), -1, true);
    hint.value = withRepeat(withTiming(0.45, { duration: 1500, easing: Easing.inOut(Easing.sin) }), -1, true);
    return () => {
      cancelAnimation(float);
      cancelAnimation(hint);
    };
  }, [float, hint, reduce]);

  const clearTimers = useCallback(() => {
    for (const timer of timers.current) clearTimeout(timer);
    timers.current = [];
  }, []);
  useEffect(
    () => () => {
      clearTimers();
      stopAllSounds();
    },
    [clearTimers],
  );
  const at = (ms: number, run: () => void) => {
    timers.current.push(setTimeout(run, ms));
  };

  const finish = () => {
    stopSound("pen");
    playSound("shimmer");
    success();
    shine.value = withSequence(
      withTiming(1, { duration: 1700, easing: unfold }),
      withTiming(0, { duration: 0 }),
      withRepeat(withSequence(withDelay(5200, withTiming(1, { duration: 1900, easing: unfold })), withTiming(0, { duration: 0 })), -1, false),
    );
    details.value = withTiming(1, { duration: 2400, easing: Easing.out(Easing.cubic) });
    setPhase("done");
  };

  const open = () => {
    if (phase !== "closed") return;
    setPhase("opening");
    unlockSound();
    impact();

    if (reduce) {
      // No choreography: the finished invitation, at once.
      seal.value = 1;
      flap.value = 180;
      rise.value = 1;
      leave.value = 1;
      present.value = 1;
      intro.value = 1;
      time.value = ink.total + 400;
      details.value = 1;
      setCardOnTop(true);
      setPhase("done");
      return;
    }

    // 1. The seal breaks.
    playSound("seal");
    seal.value = withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) });
    // 2. The flap turns back on its hinge and warm light comes out.
    at(550, () => playSound("paper"));
    flap.value = withDelay(550, withTiming(180, { duration: 1300, easing: unfold }));
    glow.value = withDelay(1050, withTiming(1, { duration: 1000, easing: Easing.out(Easing.cubic) }));
    // 3. The card rises out of the pocket while the view follows it up.
    at(2000, () => playSound("slide"));
    rise.value = withDelay(2000, withTiming(1, { duration: 2100, easing: unfold }));
    // 4. Clear of the envelope, it comes forward to the guest and the envelope falls away.
    at(4150, () => {
      setCardOnTop(true);
      present.value = withTiming(1, { duration: 1600, easing: unfold });
      leave.value = withTiming(1, { duration: 1300, easing: Easing.in(Easing.cubic) });
      glow.value = withTiming(0, { duration: 900 });
    });
    // 5. The printed lines come up, then the pen writes the names.
    at(5700, () => {
      intro.value = withTiming(1, { duration: 1300, easing: Easing.out(Easing.cubic) });
    });
    const writeAt = 6900;
    at(writeAt, () => {
      setPhase("writing");
      playSound("pen", true);
      time.value = withTiming(ink.total + 600, { duration: ink.total + 600, easing: Easing.linear });
    });
    at(writeAt + ink.namesEnd, () => stopSound("pen"));
    at(writeAt + ink.subStart, () => playSound("pen", true));
    at(writeAt + ink.total, finish);
  };

  const replay = () => {
    clearTimers();
    stopAllSounds();
    for (const value of [seal, flap, glow, rise, present, leave, intro, time, shine, details]) {
      cancelAnimation(value);
      value.value = 0;
    }
    scroll.current?.scrollTo({ y: 0, animated: false });
    setCardOnTop(false);
    setPhase("closed");
  };

  const toggleSound = () => {
    setSoundMuted(!muted);
    setMuted(!muted);
  };

  // Every layer of the envelope moves as one object: it floats while it waits, sinks as the card rises, then falls away.
  const envelopeStyle = useAnimatedStyle(() => {
    const calm = 1 - seal.value;
    return {
      opacity: interpolate(leave.value, [0.5, 1], [1, 0], "clamp"),
      transform: [
        { translateY: (float.value - 0.5) * 14 * calm + rise.value * dropBy + leave.value * H * 0.5 },
        { rotate: `${(float.value - 0.5) * 1.4 * calm}deg` },
        { scale: 1 + (flap.value / 180) * 0.05 },
      ],
    };
  });
  const shadowStyle = useAnimatedStyle(() => ({
    opacity: interpolate(leave.value, [0, 0.6], [1, 0], "clamp") * (0.75 + float.value * 0.25),
    transform: [{ translateY: rise.value * dropBy }, { scaleX: 0.92 + float.value * 0.08 }],
  }));
  const cardStyle = useAnimatedStyle(() => {
    const calm = 1 - seal.value;
    const inEnvelope = insideY + (float.value - 0.5) * 14 * calm + rise.value * (dropBy - riseBy);
    const p = present.value;
    return {
      opacity: flap.value > 60 ? 1 : 0,
      transform: [
        { perspective: 1100 },
        { translateY: inEnvelope * (1 - p) },
        { rotateX: `${Math.sin(p * Math.PI) * -14}deg` },
        { rotate: `${(float.value - 0.5) * 1.4 * calm}deg` },
        { scale: tucked + (1 - tucked) * p + Math.sin(p * Math.PI) * 0.04 },
      ],
    };
  });
  const hintStyle = useAnimatedStyle(() => ({ opacity: hint.value * interpolate(seal.value, [0, 0.3], [1, 0], "clamp") }));
  const titleStyle = useAnimatedStyle(() => ({ opacity: interpolate(seal.value, [0, 0.3], [1, 0], "clamp") }));
  const afterStyle = useAnimatedStyle(() => ({ opacity: interpolate(details.value, [0.7, 1], [0, 1], "clamp") }));
  const lightStyle = useAnimatedStyle(() => ({ transform: [{ scale: 1.08 + (flap.value / 180) * 0.1 + present.value * 0.06 }] }));

  const onCardLayout = (event: LayoutChangeEvent) => {
    const next = Math.round(event.nativeEvent.layout.height);
    if (Math.abs(next - cardH) > 1) setCardH(next);
  };

  const layer = { position: "absolute", left: envLeft, top: envTop, width: envW, height: envH } as const;
  const caps = { fontFamily: "CormorantSC_600SemiBold", textAlign: "center" } as const;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <StatusBar style={scheme === "dark" ? "light" : "dark"} />
      {/* Warm champagne light, fixed behind everything. */}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, lightStyle]}>
        <Svg width={W} height={H}>
          <Defs>
            <RadialGradient id="light" cx="50%" cy="42%" r="75%">
              <Stop offset="0" stopColor={colors.groundCenter} />
              <Stop offset="1" stopColor={colors.groundEdge} />
            </RadialGradient>
          </Defs>
          <Rect width={W} height={H} fill="url(#light)" />
        </Svg>
      </Animated.View>
      <GoldDust width={W} height={H} />

      <ScrollView
        ref={scroll}
        scrollEnabled={phase === "done" || phase === "writing"}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ height: contentH }}
      >
        {phase !== "done" ? (
          <>
            <Animated.View pointerEvents="none" style={[{ position: "absolute", left: 0, right: 0, top: envTop - 84 }, titleStyle]}>
              <Text style={[caps, { color: colors.foreground, fontSize: 15, lineHeight: 20, letterSpacing: 6 }]}>Pozivnica</Text>
              <Text style={[caps, { color: colors.mutedForeground, fontSize: 13, lineHeight: 18, letterSpacing: 2, marginTop: 4 }]}>
                07.08.2027. · Kruševac
              </Text>
            </Animated.View>
            <Animated.View
              pointerEvents="none"
              style={[{ position: "absolute", left: (W - envW * 1.25) / 2, top: envTop + envH - 8, zIndex: 0 }, shadowStyle]}
            >
              <EnvelopeShadow size={env} />
            </Animated.View>
            <Animated.View pointerEvents="none" style={[layer, { zIndex: 1 }, envelopeStyle]}>
              <EnvelopeInside size={env} glow={glow} />
              <EnvelopeFlap size={env} flap={flap} side="inner" />
            </Animated.View>
            <Animated.View pointerEvents="none" style={[layer, { zIndex: 4 }, envelopeStyle]}>
              <EnvelopePocket size={env} flap={flap} />
              <EnvelopeFlap size={env} flap={flap} side="outer" />
              <View style={{ position: "absolute", left: (envW - sealSize) / 2, top: flapHeight(env) - sealSize * 0.6 }}>
                <WaxSeal diameter={sealSize} broken={seal} drop={envH * 0.75} />
              </View>
            </Animated.View>
            <Animated.View pointerEvents="none" style={[{ position: "absolute", left: 0, right: 0, top: envTop + envH + 44 }, hintStyle]}>
              <Text style={[caps, { color: colors.foreground, fontSize: 15, lineHeight: 20, letterSpacing: 2 }]}>
                Dodirnite pečat da otvorite
              </Text>
            </Animated.View>
          </>
        ) : undefined}

        <Animated.View
          onLayout={onCardLayout}
          pointerEvents={phase === "done" ? "auto" : "none"}
          style={[{ position: "absolute", left: (W - cardW) / 2, top: cardTop, width: cardW, zIndex: cardOnTop ? 10 : 3 }, cardStyle]}
        >
          <InvitationCard
            width={cardW}
            intro={intro}
            time={time}
            shine={shine}
            details={details}
            interactive={phase === "done"}
          />
        </Animated.View>

        {phase === "closed" ? (
          <Pressable
            onPress={open}
            accessibilityRole="button"
            accessibilityLabel="Otvori pozivnicu"
            style={{ position: "absolute", left: envLeft - 16, top: envTop - 16, width: envW + 32, height: envH + 96, zIndex: 20 }}
          />
        ) : undefined}

        {phase === "done" ? (
          <Animated.View
            style={[{ position: "absolute", left: 0, right: 0, top: cardTop + cardH + 12, alignItems: "center", zIndex: 11 }, afterStyle]}
          >
            <Pressable
              onPress={replay}
              accessibilityRole="button"
              className="active:opacity-60"
              style={{ minHeight: 44, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16 }}
            >
              <SymbolView {...symbolProps("envelope")} size={18} tintColor={colors.primary} />
              <Text style={[caps, { color: colors.foreground, fontSize: 15, lineHeight: 20, letterSpacing: 1.5 }]}>Otvori ponovo</Text>
            </Pressable>
          </Animated.View>
        ) : undefined}
      </ScrollView>

      <Pressable
        onPress={toggleSound}
        accessibilityRole="button"
        accessibilityLabel={muted ? "Uključi zvuk" : "Isključi zvuk"}
        className="active:opacity-60"
        style={{
          position: "absolute",
          right: 12,
          top: insets.top + 4,
          width: 44,
          height: 44,
          alignItems: "center",
          justifyContent: "center",
          opacity: phase === "done" ? 0.55 : 0.9,
        }}
      >
        <SymbolView {...symbolProps(muted ? "speaker.slash" : "speaker.wave.2")} size={22} tintColor={colors.primary} />
      </Pressable>
    </View>
  );
}
