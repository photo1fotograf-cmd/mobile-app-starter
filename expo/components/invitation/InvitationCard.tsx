import { Image } from "expo-image";
import { SymbolView } from "expo-symbols";
import { type ReactNode } from "react";
import { Linking, Pressable, Text, type TextStyle, View } from "react-native";
import Animated, { interpolate, type SharedValue, useAnimatedStyle } from "react-native-reanimated";

import { Handwriting } from "@/components/invitation/Handwriting";
import { invitation, mapLink, telLink } from "@/lib/invitation";
import { symbolProps } from "@/lib/symbols";
import { hairline, useThemeColors } from "@/lib/theme";

const CORNER = 104;
const corner = require("../../assets/corner.png");

// A printed line comes up onto the paper in turn: `index` of `count`, as `progress` runs 0–1.
function Line({
  progress,
  index,
  count,
  children,
}: {
  progress: SharedValue<number>;
  index: number;
  count: number;
  children: ReactNode;
}) {
  const style = useAnimatedStyle(() => {
    const p = interpolate(progress.value * (count + 1.5) - index, [0, 2.5], [0, 1], "clamp");
    return { opacity: p, transform: [{ translateY: (1 - p) * 10 }] };
  });
  return <Animated.View style={[{ alignSelf: "stretch", alignItems: "center" }, style]}>{children}</Animated.View>;
}

/**
 * The invitation itself: ivory cotton paper, gold corner ornaments, the names written in gold, and the printed facts.
 *
 * `intro` brings in the lines above the names, `time` writes the names, `details` brings in everything below.
 */
export function InvitationCard({
  width,
  intro,
  time,
  shine,
  details,
  interactive,
}: {
  width: number;
  intro: SharedValue<number>;
  time: SharedValue<number>;
  shine: SharedValue<number>;
  details: SharedValue<number>;
  interactive: boolean;
}) {
  const colors = useThemeColors();
  const caps: TextStyle = { fontFamily: "CormorantSC_600SemiBold", color: colors.paperInk, textAlign: "center" };
  const inkWidth = Math.min(width - 72, 300);

  return (
    <View
      style={{
        width,
        borderRadius: 6,
        backgroundColor: colors.paper,
        borderWidth: hairline,
        borderColor: colors.paperEdge,
        boxShadow: `0px 18px 40px ${colors.shadow}47, 0px 2px 6px ${colors.shadow}33`,
      }}
    >
      <Image
        source={require("../../assets/paper.jpg")}
        style={{ position: "absolute", left: 0, top: 0, right: 0, bottom: 0, borderRadius: 6, opacity: 0.55 }}
        contentFit="cover"
      />
      {/* A fine gold rule, as a letterpress plate leaves. */}
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          left: 10,
          top: 10,
          right: 10,
          bottom: 10,
          borderWidth: hairline,
          borderColor: colors.gold,
          borderRadius: 2,
          opacity: 0.7,
        }}
      />
      <Image source={corner} style={{ position: "absolute", left: 4, top: 4, width: CORNER, height: CORNER }} />
      <Image
        source={corner}
        style={{ position: "absolute", right: 4, top: 4, width: CORNER, height: CORNER, transform: [{ scaleX: -1 }] }}
      />
      <Image
        source={corner}
        style={{ position: "absolute", left: 4, bottom: 4, width: CORNER, height: CORNER, transform: [{ scaleY: -1 }] }}
      />
      <Image
        source={corner}
        style={{
          position: "absolute",
          right: 4,
          bottom: 4,
          width: CORNER,
          height: CORNER,
          transform: [{ scaleX: -1 }, { scaleY: -1 }],
        }}
      />

      <View style={{ paddingHorizontal: 36, paddingTop: 58, paddingBottom: 56, alignItems: "center" }}>
        {invitation.intro.map((line, i) => (
          <Line key={line} progress={intro} index={i} count={4}>
            <Text style={[caps, { fontSize: 15, lineHeight: 21, letterSpacing: 0.4 }]}>{line}</Text>
          </Line>
        ))}
        <Line progress={intro} index={3} count={4}>
          <Text
            style={[
              caps,
              { fontFamily: "CormorantSC_700Bold", color: colors.goldDeep, fontSize: 15, lineHeight: 21, letterSpacing: 4, marginTop: 16 },
            ]}
          >
            {invitation.occasion}
          </Text>
        </Line>

        <View style={{ marginTop: 4, marginBottom: 12 }}>
          <Handwriting width={inkWidth} time={time} shine={shine} />
        </View>

        <Line progress={details} index={0} count={7}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <View style={{ width: 28, height: hairline, backgroundColor: colors.gold }} />
            <Text style={[caps, { fontFamily: "CormorantSC_700Bold", fontSize: 28, lineHeight: 34, letterSpacing: 1.5 }]}>
              {invitation.date}
            </Text>
            <View style={{ width: 28, height: hairline, backgroundColor: colors.gold }} />
          </View>
        </Line>
        <Line progress={details} index={1} count={7}>
          <Text style={[caps, { fontSize: 17, lineHeight: 22, letterSpacing: 1 }]}>{invitation.time}</Text>
        </Line>
        <Line progress={details} index={2} count={7}>
          <Pressable
            disabled={!interactive}
            onPress={() => Linking.openURL(mapLink(invitation.mapQuery)).catch(() => {})}
            accessibilityRole="link"
            accessibilityLabel={`${invitation.venue}, otvori mapu`}
            className="active:opacity-60"
            style={{ minHeight: 44, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12 }}
          >
            <SymbolView {...symbolProps("mappin")} size={16} tintColor={colors.goldDeep} />
            <Text style={[caps, { fontSize: 17, lineHeight: 22, letterSpacing: 0.6, textDecorationLine: "underline", textDecorationColor: colors.gold }]}>
              {invitation.venue}
            </Text>
          </Pressable>
        </Line>
        <Line progress={details} index={3} count={7}>
          <Text style={[caps, { fontSize: 15, lineHeight: 21, marginTop: 8, color: colors.paperInkSoft }]}>{invitation.wish}</Text>
        </Line>
        <Line progress={details} index={4} count={7}>
          <Text style={[caps, { fontSize: 15, lineHeight: 21, marginTop: 12 }]}>{invitation.rsvp}</Text>
        </Line>
        <Line progress={details} index={5} count={7}>
          <View style={{ alignSelf: "stretch", flexDirection: "row", gap: 8, marginTop: 12 }}>
            {invitation.contacts.map((contact) => (
              <Pressable
                key={contact.name}
                disabled={!interactive}
                onPress={() => Linking.openURL(telLink(contact.phone)).catch(() => {})}
                accessibilityRole="link"
                accessibilityLabel={`Pozovi: ${contact.name}, ${contact.phone}`}
                className="active:opacity-60"
                style={{
                  flex: 1,
                  minHeight: 56,
                  alignItems: "center",
                  justifyContent: "center",
                  paddingVertical: 8,
                  paddingHorizontal: 4,
                  borderRadius: 12,
                  borderWidth: hairline,
                  borderColor: colors.gold,
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                  <SymbolView {...symbolProps("phone")} size={13} tintColor={colors.goldDeep} />
                  <Text style={[caps, { fontFamily: "CormorantSC_700Bold", fontSize: 15, lineHeight: 20 }]}>{contact.name}</Text>
                </View>
                <Text style={[caps, { fontSize: 13, lineHeight: 18, color: colors.paperInkSoft }]}>{contact.phone}</Text>
              </Pressable>
            ))}
          </View>
        </Line>
        <Line progress={details} index={6} count={7}>
          <Text style={[caps, { fontSize: 15, lineHeight: 21, marginTop: 16, letterSpacing: 0.6 }]}>{invitation.signature}</Text>
        </Line>
      </View>
    </View>
  );
}
