import { requireOptionalNativeModule } from "expo";
import type * as AudioModule from "expo-audio";
import { Platform } from "react-native";

// Sound is optional: where the audio module is missing the invitation simply opens in silence.
const Audio: typeof AudioModule | null =
  Platform.OS === "web" || requireOptionalNativeModule("ExpoAudio") ? require("expo-audio") : null;

const sources = {
  seal: require("../assets/sounds/seal.mp3"),
  paper: require("../assets/sounds/paper.mp3"),
  slide: require("../assets/sounds/slide.mp3"),
  pen: require("../assets/sounds/pen.mp3"),
  shimmer: require("../assets/sounds/shimmer.mp3"),
} as const;

export type SoundName = keyof typeof sources;

const levels: Record<SoundName, number> = { seal: 0.9, paper: 0.7, slide: 0.55, pen: 0.35, shimmer: 0.6 };
const players: Partial<Record<SoundName, AudioModule.AudioPlayer>> = {};
let muted = false;

/** Creates the players. Call from the guest's first tap: sound never starts before they touch the screen. */
export function unlockSound() {
  if (!Audio) return;
  for (const name of Object.keys(sources) as SoundName[]) {
    if (players[name]) continue;
    try {
      const player = Audio.createAudioPlayer(sources[name]);
      player.volume = levels[name];
      player.muted = muted;
      players[name] = player;
    } catch {
      // A player that cannot be made stays silent.
    }
  }
}

export function playSound(name: SoundName, loop = false) {
  const player = players[name];
  if (!player) return;
  try {
    player.loop = loop;
    player.seekTo(0).catch(() => {});
    player.play();
  } catch {
    // Silent on failure.
  }
}

export function stopSound(name: SoundName) {
  try {
    players[name]?.pause();
  } catch {
    // Silent on failure.
  }
}

export function stopAllSounds() {
  for (const name of Object.keys(players) as SoundName[]) stopSound(name);
}

export function setSoundMuted(value: boolean) {
  muted = value;
  for (const player of Object.values(players)) {
    try {
      player.muted = value;
    } catch {
      // Silent on failure.
    }
  }
}
