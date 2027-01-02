import "@fontsource/cormorant-sc/500.css";
import "@fontsource/cormorant-sc/600.css";
import "@fontsource/cormorant-sc/700.css";
import "./invitation.css";

import { Mail, MapPin, Phone, Volume2, VolumeX } from "lucide-react";
import { type CSSProperties, type ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

import { ink } from "../../../expo/lib/ink";
import { invitation, mapLink, telLink } from "../../../expo/lib/invitation";
import cornerUrl from "../../assets/invitation/corner.png";
import paperUrl from "../../assets/invitation/paper.jpg";
import penUrl from "../../assets/invitation/pen.png";
import sealUrl from "../../assets/invitation/seal.png";
import paperSound from "../../assets/invitation/sounds/paper.mp3";
import penSound from "../../assets/invitation/sounds/pen.mp3";
import sealSound from "../../assets/invitation/sounds/seal.mp3";
import shimmerSound from "../../assets/invitation/sounds/shimmer.mp3";
import slideSound from "../../assets/invitation/sounds/slide.mp3";

// The web page twin of the phone app's invitation (expo/app/index.tsx and expo/components/invitation):
// the same sizes, timings and colors, drawn with plain DOM and SVG and moved by one animation frame loop.

// ---------- Colors (mirror of expo/lib/theme.ts) ----------
const palette = {
  light: {
    background: "#eadbbd", foreground: "#3a2c1a", primary: "#8a6418", mutedForeground: "#635238",
    groundCenter: "#fff7e6", groundEdge: "#d3b988", paper: "#fbf6ea", paperEdge: "#e3d3b0",
    paperInk: "#4a3a26", paperInkSoft: "#6f5c3e", envelope: "#f6ecd8", envelopeMid: "#eadcc0",
    envelopeShade: "#d8c7a2", envelopeLine: "#c2ad82", liner: "#c9a655", linerDeep: "#8f6a22",
    goldDeep: "#8c6316", gold: "#c2942f", goldLight: "#ecd28a", goldShine: "#fff4cf", glow: "#ffe6a0",
    shadow: "#3a2a10", shine: "#ffffffb3", shineClear: "#ffffff00",
  },
  dark: {
    background: "#17110a", foreground: "#f5ecd9", primary: "#d9b25a", mutedForeground: "#b8a684",
    groundCenter: "#4a3518", groundEdge: "#0d0904", paper: "#f6eedd", paperEdge: "#d9c8a4",
    paperInk: "#4a3a26", paperInkSoft: "#6f5c3e", envelope: "#eee2c9", envelopeMid: "#e0d0b0",
    envelopeShade: "#c9b68e", envelopeLine: "#ad976b", liner: "#c9a655", linerDeep: "#8f6a22",
    goldDeep: "#8c6316", gold: "#c2942f", goldLight: "#ecd28a", goldShine: "#fff4cf", glow: "#ffdf8f",
    shadow: "#000000", shine: "#ffffffb3", shineClear: "#ffffff00",
  },
} as const;
type Colors = { [K in keyof (typeof palette)["light"]]: string };

// ---------- Motion ----------
const linear = (t: number) => t;
const cubicIn = (t: number) => t * t * t;
const cubicOut = (t: number) => 1 - (1 - t) ** 3;
const cubicInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const sinInOut = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2;

/** The value at `x` on the line through the points (xs, ys), held flat beyond both ends. */
function track(x: number, xs: readonly number[], ys: readonly number[]): number {
  const n = xs.length;
  if (n === 0) return 0;
  if (x <= (xs[0] ?? 0)) return ys[0] ?? 0;
  if (x >= (xs[n - 1] ?? 0)) return ys[n - 1] ?? 0;
  let lo = 0;
  let hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if ((xs[mid] ?? 0) <= x) lo = mid;
    else hi = mid;
  }
  const a = xs[lo] ?? 0;
  const b = xs[hi] ?? 0;
  const from = ys[lo] ?? 0;
  return from + ((ys[hi] ?? 0) - from) * (b > a ? (x - a) / (b - a) : 0);
}

const keys = ["seal", "flap", "glow", "rise", "present", "leave", "intro", "time", "details"] as const;
type Key = (typeof keys)[number];
type Tween = { from?: number; to: number; start: number; duration: number; ease: (t: number) => number };
type Phase = "closed" | "opening" | "writing" | "done";

// ---------- Sound: only ever started by the guest's tap ----------
const soundFiles = { seal: sealSound, paper: paperSound, slide: slideSound, pen: penSound, shimmer: shimmerSound } as const;
type SoundName = keyof typeof soundFiles;
const levels: Record<SoundName, number> = { seal: 0.9, paper: 0.7, slide: 0.55, pen: 0.35, shimmer: 0.6 };

function useSounds() {
  const players = useRef<Partial<Record<SoundName, HTMLAudioElement>>>({});
  const muted = useRef(false);
  const unlock = useCallback(() => {
    for (const name of Object.keys(soundFiles) as SoundName[]) {
      if (players.current[name]) continue;
      try {
        const player = new Audio(soundFiles[name]);
        player.preload = "auto";
        player.volume = levels[name];
        player.muted = muted.current;
        players.current[name] = player;
      } catch {
        // A player that cannot be made stays silent.
      }
    }
  }, []);
  const play = useCallback((name: SoundName, loop = false) => {
    const player = players.current[name];
    if (!player) return;
    try {
      player.loop = loop;
      player.currentTime = 0;
      player.play().catch(() => {});
    } catch {
      // Silent on failure.
    }
  }, []);
  const stop = useCallback((name: SoundName) => players.current[name]?.pause(), []);
  const stopAll = useCallback(() => {
    for (const player of Object.values(players.current)) player.pause();
  }, []);
  const setMuted = useCallback((value: boolean) => {
    muted.current = value;
    for (const player of Object.values(players.current)) player.muted = value;
  }, []);
  return { unlock, play, stop, stopAll, setMuted };
}

function useMedia(query: string): boolean {
  const [matches, setMatches] = useState(() => typeof window !== "undefined" && window.matchMedia(query).matches);
  useEffect(() => {
    const media = window.matchMedia(query);
    const onChange = () => setMatches(media.matches);
    onChange();
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [query]);
  return matches;
}

// A fixed scatter, so the dust is the same quiet drift every time.
const motes = Array.from({ length: 18 }, (_, i) => {
  const r = (n: number) => {
    const v = Math.sin((i + 1) * 12.9898 * n) * 43758.5453;
    return v - Math.floor(v);
  };
  return { x: r(1), y: r(2), size: 2 + r(3) * 3.5, speed: 1 + Math.floor(r(4) * 3), phase: r(5), sway: 8 + r(6) * 18 };
});

const PEN_SIZE = 150;
const GLOW_SIZE = 64;
const CORNER = 104;
const MEET = 0.5;

type Els = Record<string, HTMLElement | SVGElement | null>;
type Setter = (name: string) => (node: HTMLElement | SVGElement | null) => void;

export function Invitation() {
  const dark = useMedia("(prefers-color-scheme: dark)");
  const reduce = useMedia("(prefers-reduced-motion: reduce)");
  const colors: Colors = palette[dark ? "dark" : "light"];
  const sound = useSounds();

  const root = useRef<HTMLDivElement>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ W: number; H: number } | null>(null);
  const [phase, setPhase] = useState<Phase>("closed");
  const [cardOnTop, setCardOnTop] = useState(false);
  const [muted, setMuted] = useState(false);
  const [cardHMeasured, setCardH] = useState<number | null>(null);

  useLayoutEffect(() => {
    const node = root.current;
    if (!node) return;
    const measure = () => setSize({ W: node.clientWidth, H: node.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const W = size?.W ?? 390;
  const H = size?.H ?? 844;
  const cardW = Math.min(W - 32, 440);
  const cardH = cardHMeasured ?? cardW * 2.1;

  // The envelope, upright as a phone is held, with the card tucked inside at a smaller scale.
  const envW = Math.round(Math.min(W * 0.76, 330));
  const envH = Math.round(Math.min(envW * 1.36, H * 0.56));
  const envLeft = (W - envW) / 2;
  const envTop = (H - envH) / 2;
  const sealSize = Math.round(envW * 0.34);
  const flapH = Math.round(envH * 0.56);

  const padTop = 52;
  const padBottom = 76;
  const contentH = Math.max(H, cardH + padTop + padBottom);
  const cardTop = Math.max(padTop, (contentH - padBottom + padTop - cardH) / 2);
  const tucked = Math.min((envW * 0.9) / cardW, (envH * 0.93) / cardH);
  const insideY = H / 2 - (cardTop + cardH / 2);
  const riseBy = envH / 2 + (cardH * tucked) / 2 + 6;
  const dropBy = envH * 0.62;
  const inkWidth = Math.min(cardW - 72, 300);
  const inkScale = inkWidth / ink.width;

  useLayoutEffect(() => {
    const node = card.current;
    if (!node) return;
    const measure = () => {
      const next = Math.round(node.offsetHeight);
      setCardH((previous) => (previous !== null && Math.abs(next - previous) <= 1 ? previous : next));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [size !== null]);

  // ---------- The moving parts ----------
  const els = useRef<Els>({});
  const lines = useRef<(HTMLElement | null)[]>([]);
  const strokes = useRef<(SVGPathElement | null)[]>([]);
  const dust = useRef<(HTMLElement | null)[]>([]);
  const r: Setter = (name) => (node) => {
    els.current[name] = node;
  };
  const vals = useRef<Record<Key, number>>({ seal: 0, flap: 0, glow: 0, rise: 0, present: 0, leave: 0, intro: 0, time: 0, details: 0 });
  const tweens = useRef<Partial<Record<Key, Tween>>>({});
  const born = useRef(0);
  const shineAt = useRef<number | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const layout = useRef({ W, H, envH, sealSize, insideY, riseBy, dropBy, tucked, inkScale, reduce });
  layout.current = { W, H, envH, sealSize, insideY, riseBy, dropBy, tucked, inkScale, reduce };

  const to = (key: Key, value: number, duration: number, ease: (t: number) => number, delay = 0) => {
    tweens.current[key] = { to: value, start: performance.now() + delay, duration, ease };
  };

  /** Moves every part to where it stands at `now`. */
  const frame = useCallback((now: number) => {
    const v = vals.current;
    for (const key of keys) {
      const tween = tweens.current[key];
      if (!tween || now < tween.start) continue;
      tween.from ??= v[key];
      const p = tween.duration <= 0 ? 1 : Math.min(1, (now - tween.start) / tween.duration);
      v[key] = tween.from + (tween.to - tween.from) * tween.ease(p);
      if (p >= 1) delete tweens.current[key];
    }
    const L = layout.current;
    const age = now - born.current;
    // The slow loops: the envelope floating, the hint breathing, light sweeping the seal, the foil catching light.
    let float = 0.5;
    let hint = 1;
    let sweep = 0;
    if (!L.reduce) {
      const leg = age / 3400;
      const along = sinInOut(leg % 1);
      float = Math.floor(leg) % 2 === 0 ? 0.5 + along * 0.5 : 1 - along * 0.5;
      const breath = age / 1500;
      const b = sinInOut(breath % 1);
      hint = Math.floor(breath) % 2 === 0 ? 1 - b * 0.55 : 0.45 + b * 0.55;
      const s = age % 2900;
      sweep = s < 1400 ? 0 : cubicInOut((s - 1400) / 1500);
    }
    let shine = 0;
    if (shineAt.current !== null) {
      const e = now - shineAt.current;
      if (e < 1700) shine = cubicInOut(e / 1700);
      else {
        const loop = (e - 1700) % 7100;
        shine = loop < 5200 ? 0 : cubicInOut((loop - 5200) / 1900);
      }
    }

    const style = (name: string) => els.current[name]?.style;
    const calm = 1 - v.seal;
    const turn = v.flap / 180;

    const light = style("light");
    if (light) light.transform = `scale(${1.08 + turn * 0.1 + v.present * 0.06})`;

    const envelopeOpacity = String(track(v.leave, [0.5, 1], [1, 0]));
    const envelopeTransform = `translateY(${(float - 0.5) * 14 * calm + v.rise * L.dropBy + v.leave * L.H * 0.5}px) rotate(${(float - 0.5) * 1.4 * calm}deg) scale(${1 + turn * 0.05})`;
    for (const name of ["envBack", "envFront"]) {
      const s = style(name);
      if (!s) continue;
      s.opacity = envelopeOpacity;
      s.transform = envelopeTransform;
    }
    const shadow = style("shadow");
    if (shadow) {
      shadow.opacity = String(track(v.leave, [0, 0.6], [1, 0]) * (0.75 + float * 0.25));
      shadow.transform = `translateY(${v.rise * L.dropBy}px) scaleX(${0.92 + float * 0.08})`;
    }
    const cardStyle = style("card");
    if (cardStyle) {
      const inEnvelope = L.insideY + (float - 0.5) * 14 * calm + v.rise * (L.dropBy - L.riseBy);
      const p = v.present;
      cardStyle.opacity = v.flap > 60 ? "1" : "0";
      cardStyle.transform = `perspective(1100px) translateY(${inEnvelope * (1 - p)}px) rotateX(${Math.sin(p * Math.PI) * -14}deg) rotate(${(float - 0.5) * 1.4 * calm}deg) scale(${L.tucked + (1 - L.tucked) * p + Math.sin(p * Math.PI) * 0.04})`;
    }
    const fade = track(v.seal, [0, 0.3], [1, 0]);
    const hintStyle = style("hint");
    if (hintStyle) hintStyle.opacity = String(hint * fade);
    const titleStyle = style("title");
    if (titleStyle) titleStyle.opacity = String(fade);
    const after = style("after");
    if (after) after.opacity = String(track(v.details, [0.7, 1], [0, 1]));

    const glow = style("glow");
    if (glow) {
      glow.opacity = String(v.glow);
      glow.transform = `scale(${0.7 + v.glow * 0.3})`;
    }
    const flapTransform = `perspective(900px) rotateX(${v.flap}deg)`;
    const outer = style("flapOuter");
    if (outer) {
      outer.opacity = v.flap < 90 ? "1" : "0";
      outer.transform = flapTransform;
    }
    const inner = style("flapInner");
    if (inner) {
      inner.opacity = v.flap < 90 ? "0" : "1";
      inner.transform = flapTransform;
    }
    const cast = style("cast");
    if (cast) cast.opacity = String(track(v.flap, [0, 70], [0.28, 0]));

    // The seal breaks in two and falls.
    const full = Math.round(L.sealSize / 2) * 2;
    const drop = L.envH * 0.75;
    const b = v.seal;
    const halves = String(track(b, [0.55, 1], [1, 0]));
    const left = style("sealLeft");
    if (left) {
      left.opacity = halves;
      left.transform = `translate(${-b * full * 0.42}px, ${b * b * drop}px) rotate(${-b * 34}deg)`;
    }
    const right = style("sealRight");
    if (right) {
      right.opacity = halves;
      right.transform = `translate(${b * full * 0.46}px, ${b * b * drop * 0.85}px) rotate(${b * 41}deg)`;
    }
    const sheen = style("sheen");
    if (sheen) {
      sheen.opacity = String(track(b, [0, 0.1], [1, 0]));
      sheen.transform = `translateX(${-full + sweep * full * 2}px) rotate(18deg)`;
    }
    const flash = style("flash");
    if (flash) {
      flash.opacity = String(track(b, [0, 0.12, 0.5], [0, 0.9, 0]));
      flash.transform = `scale(${0.6 + b * 1.6})`;
    }

    // The printed lines come up onto the paper in turn.
    for (const line of lines.current) {
      if (!line) continue;
      const progress = line.dataset["of"] === "intro" ? v.intro : v.details;
      const p = track(progress * (Number(line.dataset["count"]) + 1.5) - Number(line.dataset["index"]), [0, 2.5], [0, 1]);
      line.style.opacity = String(p);
      line.style.transform = `translateY(${(1 - p) * 10}px)`;
    }

    // The pen writes: each stroke is uncovered along its own path, and the nib follows.
    const t = v.time;
    ink.strokes.forEach((stroke, i) => {
      const path = strokes.current[i];
      if (!path) return;
      const p = Math.min(1, Math.max(0, (t - stroke.t0) / (stroke.t1 - stroke.t0)));
      path.style.strokeDashoffset = String((stroke.len + 2) * (1 - p));
      path.style.strokeOpacity = p > 0 ? "1" : "0";
    });
    const namesDone = style("namesDone");
    if (namesDone) namesDone.fillOpacity = String(track(t, [ink.namesEnd, ink.namesEnd + 350], [0, 1]));
    const subDone = style("subDone");
    if (subDone) subDone.fillOpacity = String(track(t, [ink.total - 1, ink.total + 349], [0, 1]));
    els.current["shineBand"]?.setAttribute("x", String(-320 + shine * (ink.width + 640)));
    const x = track(t, ink.penT, ink.penX) * L.inkScale;
    const y = track(t, ink.penT, ink.penY) * L.inkScale;
    const appear = track(t, [0, 60], [0, 1]);
    const pen = style("pen");
    if (pen) {
      const lift = track(t, [ink.total - 1, ink.total + 500], [0, 1]);
      pen.opacity = String(appear * (1 - lift));
      pen.transform = `translate(${x + lift * 40}px, ${y - PEN_SIZE - lift * 50}px) rotate(${Math.sin(t / 130) * 1.6 + Math.sin(t / 47) * 0.5}deg)`;
    }
    const nib = style("nib");
    if (nib) {
      nib.opacity = String(appear * track(t, [ink.total - 1, ink.total + 300], [1, 0]) * (0.75 + Math.sin(t / 60) * 0.25));
      nib.transform = `translate(${x - GLOW_SIZE / 2}px, ${y - GLOW_SIZE / 2}px)`;
    }

    // Gold dust drifting up through the light.
    const clock = (age / 38000) % 1;
    motes.forEach((mote, i) => {
      const node = dust.current[i];
      if (!node) return;
      const life = (clock * mote.speed + mote.phase) % 1;
      node.style.opacity = String(Math.sin(life * Math.PI) * 0.75);
      node.style.transform = `translate(${mote.x * L.W + Math.sin((life + mote.phase) * Math.PI * 4) * mote.sway}px, ${(mote.y + 0.15 - life * 0.3) * L.H}px)`;
    });
  }, []);

  useEffect(() => {
    born.current = performance.now();
    let id = requestAnimationFrame(function tick(now) {
      frame(now);
      id = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(id);
  }, [frame]);
  // Parts that have just been put on the page take their place before they are first painted.
  useLayoutEffect(() => {
    frame(performance.now());
  });

  const clearTimers = useCallback(() => {
    for (const timer of timers.current) clearTimeout(timer);
    timers.current = [];
  }, []);
  useEffect(
    () => () => {
      clearTimers();
      sound.stopAll();
    },
    [clearTimers, sound.stopAll],
  );
  const at = (ms: number, run: () => void) => {
    timers.current.push(setTimeout(run, ms));
  };

  const finish = () => {
    sound.stop("pen");
    sound.play("shimmer");
    shineAt.current = performance.now();
    to("details", 1, 2400, cubicOut);
    setPhase("done");
  };

  const open = () => {
    if (phase !== "closed") return;
    setPhase("opening");
    sound.unlock();

    if (reduce) {
      // No choreography: the finished invitation, at once.
      tweens.current = {};
      Object.assign(vals.current, { seal: 1, flap: 180, rise: 1, leave: 1, present: 1, intro: 1, time: ink.total + 400, details: 1 });
      setCardOnTop(true);
      setPhase("done");
      return;
    }

    // 1. The seal breaks.
    sound.play("seal");
    to("seal", 1, 900, cubicOut);
    // 2. The flap turns back on its hinge and warm light comes out.
    at(550, () => sound.play("paper"));
    to("flap", 180, 1300, cubicInOut, 550);
    to("glow", 1, 1000, cubicOut, 1050);
    // 3. The card rises out of the pocket.
    at(2000, () => sound.play("slide"));
    to("rise", 1, 2100, cubicInOut, 2000);
    // 4. Clear of the envelope, it comes forward to the guest and the envelope falls away.
    at(4150, () => {
      setCardOnTop(true);
      to("present", 1, 1600, cubicInOut);
      to("leave", 1, 1300, cubicIn);
      to("glow", 0, 900, cubicInOut);
    });
    // 5. The printed lines come up, then the pen writes the names.
    at(5700, () => to("intro", 1, 1300, cubicOut));
    const writeAt = 6900;
    at(writeAt, () => {
      setPhase("writing");
      sound.play("pen", true);
      to("time", ink.total + 600, ink.total + 600, linear);
    });
    at(writeAt + ink.namesEnd, () => sound.stop("pen"));
    at(writeAt + ink.subStart, () => sound.play("pen", true));
    at(writeAt + ink.total, finish);
  };

  const replay = () => {
    clearTimers();
    sound.stopAll();
    tweens.current = {};
    for (const key of keys) vals.current[key] = 0;
    shineAt.current = null;
    if (scroll.current) scroll.current.scrollTop = 0;
    setCardOnTop(false);
    setPhase("closed");
  };

  const toggleSound = () => {
    sound.setMuted(!muted);
    setMuted(!muted);
  };

  const caps: CSSProperties = { fontWeight: 600 };
  const layer: CSSProperties = { left: envLeft, top: envTop, width: envW, height: envH };
  const interactive = phase === "done";
  lines.current = [];

  const line = (of: "intro" | "details", index: number, count: number, children: ReactNode) => (
    <div
      key={`${of}-${index}`}
      className="v"
      data-of={of}
      data-index={index}
      data-count={count}
      ref={(node) => {
        if (node) lines.current.push(node);
      }}
      style={{ alignSelf: "stretch", alignItems: "center" }}
    >
      {children}
    </div>
  );
  const ink15: CSSProperties = { ...caps, color: colors.paperInk, fontSize: 15, lineHeight: "21px" };

  return (
    <div ref={root} className="inv" style={{ backgroundColor: colors.background, color: colors.foreground, colorScheme: dark ? "dark" : "light" }}>
      {size ? (
        <>
          {/* Warm champagne light, fixed behind everything. */}
          <div ref={r("light")} className="fill none">
            <svg width={W} height={H}>
              <defs>
                <radialGradient id="light" cx="50%" cy="42%" r="75%">
                  <stop offset="0" stopColor={colors.groundCenter} />
                  <stop offset="1" stopColor={colors.groundEdge} />
                </radialGradient>
              </defs>
              <rect width={W} height={H} fill="url(#light)" />
            </svg>
          </div>
          {reduce ? null : (
            <div className="fill none">
              {motes.map((mote, i) => (
                <div
                  key={mote.phase}
                  ref={(node) => {
                    dust.current[i] = node;
                  }}
                  className="abs"
                  style={{ left: 0, top: 0, width: mote.size, height: mote.size, borderRadius: mote.size, backgroundColor: colors.goldLight, opacity: 0 }}
                />
              ))}
            </div>
          )}

          <div ref={scroll} className={`scroll${phase === "done" || phase === "writing" ? " on" : ""}`}>
            <div className="v" style={{ height: contentH }}>
              {phase !== "done" ? (
                <>
                  <div ref={r("title")} className="v abs none" style={{ left: 0, right: 0, top: envTop - 84 }}>
                    <p className="t" style={{ ...caps, fontSize: 15, lineHeight: "20px", letterSpacing: 6 }}>Pozivnica</p>
                    <p className="t" style={{ ...caps, color: colors.mutedForeground, fontSize: 13, lineHeight: "18px", letterSpacing: 2, marginTop: 4 }}>
                      07.08.2027. · Kruševac
                    </p>
                  </div>
                  <div ref={r("shadow")} className="v abs none" style={{ left: (W - envW * 1.25) / 2, top: envTop + envH - 8, zIndex: 0 }}>
                    <svg width={envW * 1.25} height={46}>
                      <defs>
                        <radialGradient id="cast" cx="50%" cy="50%" r="50%">
                          <stop offset="0" stopColor={colors.shadow} stopOpacity={0.38} />
                          <stop offset="1" stopColor={colors.shadow} stopOpacity={0} />
                        </radialGradient>
                      </defs>
                      <ellipse cx={(envW * 1.25) / 2} cy={23} rx={(envW * 1.25) / 2} ry={23} fill="url(#cast)" />
                    </svg>
                  </div>
                  <div ref={r("envBack")} className="v abs none" style={{ ...layer, zIndex: 1 }}>
                    <EnvelopeInside width={envW} height={envH} colors={colors} r={r} />
                    <Flap width={envW} height={flapH} colors={colors} inside r={r} />
                  </div>
                  <div ref={r("envFront")} className="v abs none" style={{ ...layer, zIndex: 4 }}>
                    <Pocket width={envW} height={envH} flapH={flapH} colors={colors} r={r} />
                    <Flap width={envW} height={flapH} colors={colors} inside={false} r={r} />
                    <div className="v abs" style={{ left: (envW - sealSize) / 2, top: flapH - sealSize * 0.6 }}>
                      <Seal diameter={sealSize} colors={colors} r={r} />
                    </div>
                  </div>
                  <div ref={r("hint")} className="v abs none" style={{ left: 0, right: 0, top: envTop + envH + 44 }}>
                    <p className="t" style={{ ...caps, fontSize: 15, lineHeight: "20px", letterSpacing: 2 }}>Dodirnite pečat da otvorite</p>
                  </div>
                </>
              ) : null}

              <div
                ref={(node) => {
                  card.current = node;
                  els.current["card"] = node;
                }}
                className="v abs"
                style={{ left: (W - cardW) / 2, top: cardTop, width: cardW, zIndex: cardOnTop ? 10 : 3, pointerEvents: interactive ? "auto" : "none", opacity: 0 }}
              >
                {/* The invitation itself: ivory cotton paper, gold corner ornaments, the names written in gold, and the printed facts. */}
                <div
                  className="v"
                  style={{
                    width: cardW,
                    borderRadius: 6,
                    backgroundColor: colors.paper,
                    border: `1px solid ${colors.paperEdge}`,
                    boxShadow: `0px 18px 40px ${colors.shadow}47,0px 2px 6px ${colors.shadow}33`,
                  }}
                >
                  <img src={paperUrl} alt="" className="fill" style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: 6, opacity: 0.55 }} />
                  <div className="abs none" style={{ left: 10, top: 10, right: 10, bottom: 10, border: `1px solid ${colors.gold}`, borderRadius: 2, opacity: 0.7 }} />
                  <img src={cornerUrl} alt="" className="abs" style={{ left: 4, top: 4, width: CORNER, height: CORNER }} />
                  <img src={cornerUrl} alt="" className="abs" style={{ right: 4, top: 4, width: CORNER, height: CORNER, transform: "scaleX(-1)" }} />
                  <img src={cornerUrl} alt="" className="abs" style={{ left: 4, bottom: 4, width: CORNER, height: CORNER, transform: "scaleY(-1)" }} />
                  <img src={cornerUrl} alt="" className="abs" style={{ right: 4, bottom: 4, width: CORNER, height: CORNER, transform: "scale(-1, -1)" }} />

                  <div className="v" style={{ padding: "58px 36px 56px", alignItems: "center" }}>
                    {invitation.intro.map((text, i) =>
                      line("intro", i, 4, <p className="t" style={{ ...ink15, letterSpacing: 0.4 }}>{text}</p>),
                    )}
                    {line(
                      "intro",
                      3,
                      4,
                      <p className="t" style={{ ...ink15, fontWeight: 700, color: colors.goldDeep, letterSpacing: 4, marginTop: 16 }}>{invitation.occasion}</p>,
                    )}

                    <div className="v" style={{ marginTop: 4, marginBottom: 12 }}>
                      <Handwriting width={inkWidth} colors={colors} r={r} strokes={strokes} />
                    </div>

                    {line(
                      "details",
                      0,
                      8,
                      <div className="v" style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                        <div style={{ width: 28, height: 1, backgroundColor: colors.gold }} />
                        <p className="t" style={{ color: colors.paperInk, fontWeight: 700, fontSize: 28, lineHeight: "34px", letterSpacing: 1.5 }}>{invitation.date}</p>
                        <div style={{ width: 28, height: 1, backgroundColor: colors.gold }} />
                      </div>,
                    )}
                    {line("details", 1, 8, <p className="t" style={{ ...caps, color: colors.paperInk, fontSize: 17, lineHeight: "22px", letterSpacing: 1 }}>{invitation.time}</p>)}
                    {line("details", 2, 8, <Countdown colors={colors} />)}
                    {line(
                      "details",
                      3,
                      8,
                      <a
                        href="https://maps.app.goo.gl/iGH3NNNiHLXHQzGc8"
                        target="_blank"
                        rel="noreferrer"
                        tabIndex={interactive ? 0 : -1}
                        aria-label={`${invitation.venue}, otvori mapu`}
                        className="v press"
                        style={{ minHeight: 44, flexDirection: "row", alignItems: "center", gap: 6, padding: "0 12px" }}
                      >
                        <MapPin size={16} color={colors.goldDeep} />
                        <span
                          className="t"
                          style={{ ...caps, color: colors.paperInk, fontSize: 17, lineHeight: "22px", letterSpacing: 0.6, textDecoration: "underline", textDecorationColor: colors.gold }}
                        >
                          {invitation.venue}
                        </span>
                      </a>,
                    )}
                    {line("details", 4, 8, <p className="t" style={{ ...ink15, marginTop: 8, color: colors.paperInkSoft }}>{invitation.wish}</p>)}
                    {line("details", 5, 8, <p className="t" style={{ ...ink15, marginTop: 12 }}>{invitation.rsvp}</p>)}
                    {line(
                      "details",
                      6,
                      8,
                      <div className="v" style={{ alignSelf: "stretch", flexDirection: "row", gap: 8, marginTop: 12 }}>
                        {invitation.contacts.map((contact) => (
                          <a
                            key={contact.name}
                            href={telLink(contact.phone)}
                            tabIndex={interactive ? 0 : -1}
                            aria-label={`Pozovi: ${contact.name}, ${contact.phone}`}
                            className="v press"
                            style={{ flex: "1 1 0%", minHeight: 56, alignItems: "center", justifyContent: "center", padding: "8px 4px", borderRadius: 12, border: `1px solid ${colors.gold}` }}
                          >
                            <span className="v" style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                              <Phone size={13} color={colors.goldDeep} />
                              <span className="t" style={{ color: colors.paperInk, fontWeight: 700, fontSize: 15, lineHeight: "20px" }}>{contact.name}</span>
                            </span>
                            <span className="t" style={{ ...caps, fontSize: 13, lineHeight: "18px", color: colors.paperInkSoft }}>{contact.phone}</span>
                          </a>
                        ))}
                      </div>,
                    )}
                    {line("details", 7, 8, <p className="t" style={{ ...ink15, marginTop: 16, letterSpacing: 0.6 }}>{invitation.signature}</p>)}
                  </div>
                </div>
              </div>

              {phase === "closed" ? (
                <button
                  type="button"
                  onClick={open}
                  aria-label="Otvori pozivnicu"
                  className="abs"
                  style={{ left: envLeft - 16, top: envTop - 16, width: envW + 32, height: envH + 96, zIndex: 20 }}
                />
              ) : null}

              {phase === "done" ? (
                <div ref={r("after")} className="v abs" style={{ left: 0, right: 0, top: cardTop + cardH + 12, alignItems: "center", zIndex: 11, opacity: 0 }}>
                  <button type="button" onClick={replay} className="v press" style={{ minHeight: 44, flexDirection: "row", alignItems: "center", gap: 8, padding: "0 16px" }}>
                    <Mail size={18} color={colors.primary} />
                    <span className="t" style={{ ...caps, color: colors.foreground, fontSize: 15, lineHeight: "20px", letterSpacing: 1.5 }}>Otvori ponovo</span>
                  </button>
                </div>
              ) : null}
            </div>
          </div>

          <button
            type="button"
            onClick={toggleSound}
            aria-label={muted ? "Uključi zvuk" : "Isključi zvuk"}
            className="v abs press"
            style={{ right: 12, top: 4, width: 44, height: 44, alignItems: "center", justifyContent: "center", opacity: phase === "done" ? 0.55 : 0.9 }}
          >
            {muted ? <VolumeX size={22} color={colors.primary} /> : <Volume2 size={22} color={colors.primary} />}
          </button>
        </>
      ) : null}
    </div>
  );
}

/** The inside of the envelope: its lining, and the warm light that comes out when it opens. */
function EnvelopeInside({ width, height, colors, r }: { width: number; height: number; colors: Colors; r: Setter }) {
  const glowW = width * 1.9;
  const glowH = height * 1.5;
  return (
    <div className="v" style={{ width, height }}>
      <svg width={width} height={height}>
        <defs>
          <linearGradient id="lining" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={colors.linerDeep} />
            <stop offset="0.5" stopColor={colors.liner} />
            <stop offset="1" stopColor={colors.envelopeShade} />
          </linearGradient>
        </defs>
        <rect width={width} height={height} rx={6} fill="url(#lining)" />
      </svg>
      <div ref={r("glow")} className="v abs none" style={{ left: (width - glowW) / 2, top: -glowH * 0.55, width: glowW, height: glowH, opacity: 0 }}>
        <svg width={glowW} height={glowH}>
          <defs>
            <radialGradient id="inner" cx="50%" cy="50%" r="50%">
              <stop offset="0" stopColor={colors.goldShine} stopOpacity={0.95} />
              <stop offset="0.35" stopColor={colors.glow} stopOpacity={0.6} />
              <stop offset="1" stopColor={colors.glow} stopOpacity={0} />
            </radialGradient>
          </defs>
          <ellipse cx={glowW / 2} cy={glowH / 2} rx={glowW / 2} ry={glowH / 2} fill="url(#inner)" />
        </svg>
      </div>
    </div>
  );
}

/** The top flap, hinged along the top edge. Drawn twice: its outside over the pocket, its lining behind the card. */
function Flap({ width, height: h, colors, inside, r }: { width: number; height: number; colors: Colors; inside: boolean; r: Setter }) {
  const id = inside ? "flapIn" : "flapOut";
  const d = `M0 0 L${width} 0 L${width / 2 + 16} ${h - 11} Q${width / 2} ${h} ${width / 2 - 16} ${h - 11} Z`;
  return (
    <div ref={r(inside ? "flapInner" : "flapOuter")} className="v abs" style={{ left: 0, top: 0, width, height: h, transformOrigin: "50% 0%", opacity: inside ? 0 : 1 }}>
      <svg width={width} height={h} style={{ overflow: "visible" }}>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={inside ? colors.linerDeep : colors.envelopeMid} />
            <stop offset="1" stopColor={inside ? colors.liner : colors.envelope} />
          </linearGradient>
        </defs>
        <path d={d} fill={`url(#${id})`} stroke={inside ? colors.goldLight : colors.envelopeLine} strokeWidth={inside ? 1.5 : 0.75} strokeLinejoin="round" />
      </svg>
    </div>
  );
}

/** The front of the envelope: two side folds and the bottom fold that hold the card. */
function Pocket({ width, height, flapH: h, colors, r }: { width: number; height: number; flapH: number; colors: Colors; r: Setter }) {
  const cx = width / 2;
  const cy = height * MEET;
  return (
    <div className="v" style={{ width, height }}>
      <svg width={width} height={height}>
        <defs>
          <linearGradient id="foldL" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor={colors.envelope} />
            <stop offset="1" stopColor={colors.envelopeShade} />
          </linearGradient>
          <linearGradient id="foldR" x1="1" y1="0" x2="0" y2="0">
            <stop offset="0" stopColor={colors.envelope} />
            <stop offset="1" stopColor={colors.envelopeShade} />
          </linearGradient>
          <linearGradient id="foldB" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor={colors.envelope} />
            <stop offset="0.75" stopColor={colors.envelopeMid} />
            <stop offset="1" stopColor={colors.envelopeShade} />
          </linearGradient>
        </defs>
        <path d={`M6 0 Q0 0 0 6 L0 ${height - 6} Q0 ${height} 6 ${height} L${cx} ${cy} Z`} fill="url(#foldL)" />
        <path d={`M${width - 6} 0 Q${width} 0 ${width} 6 L${width} ${height - 6} Q${width} ${height} ${width - 6} ${height} L${cx} ${cy} Z`} fill="url(#foldR)" />
        <path d={`M0 0 L${cx} ${cy} L${width} 0`} fill="none" stroke={colors.envelopeLine} strokeWidth={0.75} />
        <polygon
          points={`0,${height} ${cx - 14},${cy + 6} ${cx + 14},${cy + 6} ${width},${height}`}
          fill="url(#foldB)"
          stroke={colors.envelopeLine}
          strokeWidth={0.75}
          strokeLinejoin="round"
        />
      </svg>
      {/* The shadow the closed flap casts on the pocket, gone once the flap lifts. */}
      <div ref={r("cast")} className="v abs none" style={{ left: 0, top: 5 }}>
        <svg width={width} height={h + 8}>
          <polygon points={`0,0 ${width},0 ${cx},${h + 4}`} fill={colors.shadow} />
        </svg>
      </div>
    </div>
  );
}

/** The gold wax seal with the couple's initials. It catches the light while it waits, and breaks in two when tapped. */
function Seal({ diameter, colors, r }: { diameter: number; colors: Colors; r: Setter }) {
  const half = Math.round(diameter / 2);
  const full = half * 2;
  const image: CSSProperties = { width: full, height: full, objectFit: "contain" };
  return (
    <div className="v" style={{ width: full, height: full }}>
      <div ref={r("flash")} className="v abs none" style={{ left: 0, top: 0, width: full, height: full, opacity: 0 }}>
        <svg width={full} height={full}>
          <defs>
            <radialGradient id="flash" cx="50%" cy="50%" r="50%">
              <stop offset="0" stopColor={colors.goldShine} stopOpacity={1} />
              <stop offset="1" stopColor={colors.glow} stopOpacity={0} />
            </radialGradient>
          </defs>
          <rect width={full} height={full} fill="url(#flash)" />
        </svg>
      </div>
      <div ref={r("sealLeft")} className="v abs" style={{ left: 0, top: 0, width: half, height: full, overflow: "hidden" }}>
        <img src={sealUrl} alt="" style={image} />
      </div>
      <div ref={r("sealRight")} className="v abs" style={{ left: half, top: 0, width: half, height: full, overflow: "hidden" }}>
        <img src={sealUrl} alt="" style={{ ...image, marginLeft: -half }} />
      </div>
      <div className="v abs none" style={{ left: full * 0.1, top: full * 0.1, width: full * 0.8, height: full * 0.8, borderRadius: full, overflow: "hidden" }}>
        <div
          ref={r("sheen")}
          style={{ width: full * 0.45, height: full, background: `linear-gradient(90deg, ${colors.shineClear}, ${colors.shine}, ${colors.shineClear})` }}
        />
      </div>
    </div>
  );
}

/**
- The names, written by a gold fountain pen: the gold-foil letterforms sit under a mask made of real pen strokes,
- each uncovered along its path in writing order while the nib follows the same path.
 */
function Handwriting({
  width,
  colors,
  r,
  strokes,
}: {
  width: number;
  colors: Colors;
  r: Setter;
  strokes: { current: (SVGPathElement | null)[] };
}) {
  const height = (ink.height * width) / ink.width;
  return (
    <div className="v" style={{ width, height }} role="img" aria-label="Natalija i Aleksandar, i krštenje Maksima">
      <svg width={width} height={height} viewBox={`0 0 ${ink.width} ${ink.height}`} style={{ overflow: "visible" }}>
        <defs>
          <linearGradient id="foil" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={colors.goldDeep} />
            <stop offset="0.22" stopColor={colors.gold} />
            <stop offset="0.42" stopColor={colors.goldLight} />
            <stop offset="0.58" stopColor={colors.gold} />
            <stop offset="0.8" stopColor={colors.goldDeep} />
            <stop offset="1" stopColor={colors.gold} />
          </linearGradient>
          <linearGradient id="band" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#000000" />
            <stop offset="0.5" stopColor="#ffffff" />
            <stop offset="1" stopColor="#000000" />
          </linearGradient>
          <mask id="written" maskUnits="userSpaceOnUse" x={0} y={0} width={ink.width} height={ink.height}>
            {ink.strokes.map((stroke, i) => (
              <path
                key={stroke.t0}
                ref={(node) => {
                  strokes.current[i] = node;
                }}
                d={stroke.d}
                fill="none"
                stroke="#ffffff"
                strokeWidth={stroke.w}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray={`${stroke.len + 2} ${stroke.len + 2}`}
                style={{ strokeDashoffset: stroke.len + 2, strokeOpacity: 0 }}
              />
            ))}
          </mask>
          <mask id="shine" maskUnits="userSpaceOnUse" x={0} y={0} width={ink.width} height={ink.height}>
            <rect ref={r("shineBand")} x={-320} y={0} width={320} height={ink.height} fill="url(#band)" />
          </mask>
        </defs>
        <g mask="url(#written)">
          <path d={ink.namesOutline} fill="url(#foil)" />
          <path d={ink.subOutline} fill="url(#foil)" />
        </g>
        {/* Once a line is written its letterforms stand complete, hairlines included. */}
        <path ref={r("namesDone")} d={ink.namesOutline} fill="url(#foil)" style={{ fillOpacity: 0 }} />
        <path ref={r("subDone")} d={ink.subOutline} fill="url(#foil)" style={{ fillOpacity: 0 }} />
        <g mask="url(#shine)">
          <path d={ink.namesOutline} fill={colors.goldShine} />
          <path d={ink.subOutline} fill={colors.goldShine} />
        </g>
      </svg>
      <div ref={r("nib")} className="v abs none" style={{ left: 0, top: 0, width: GLOW_SIZE, height: GLOW_SIZE, opacity: 0 }}>
        <svg width={GLOW_SIZE} height={GLOW_SIZE}>
          <defs>
            <radialGradient id="nibGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0" stopColor={colors.goldShine} stopOpacity={0.95} />
              <stop offset="0.35" stopColor={colors.glow} stopOpacity={0.5} />
              <stop offset="1" stopColor={colors.glow} stopOpacity={0} />
            </radialGradient>
          </defs>
          <rect width={GLOW_SIZE} height={GLOW_SIZE} fill="url(#nibGlow)" />
        </svg>
      </div>
      <div ref={r("pen")} className="v abs none" style={{ left: 0, top: 0, width: PEN_SIZE, height: PEN_SIZE, opacity: 0 }}>
        <img src={penUrl} alt="" style={{ width: PEN_SIZE, height: PEN_SIZE, objectFit: "contain" }} />
      </div>
    </div>
  );
}

/** Elegantni brojač do 07.08.2027. u bojama i fontovima pozivnice. */
function Countdown({ colors }: { colors: Colors }) {
  const target = new Date("2027-08-07T12:00:00+02:00").getTime();
  const [timeLeft, setTimeLeft] = useState(() => Math.max(0, target - Date.now()));

  useEffect(() => {
    const id = setInterval(() => {
      setTimeLeft(Math.max(0, target - Date.now()));
    }, 1000);
    return () => clearInterval(id);
  }, [target]);

  const days = Math.floor(timeLeft / (1000 * 60 * 60 * 24));
  const hours = Math.floor((timeLeft / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((timeLeft / (1000 * 60)) % 60);
  const seconds = Math.floor((timeLeft / 1000) % 60);

  if (timeLeft <= 0) {
    return (
      <p style={{ color: colors.goldDeep, fontWeight: 700, fontSize: 15, letterSpacing: 1, marginTop: 8 }}>
        Danas je naš dan!
      </p>
    );
  }

  const itemStyle: CSSProperties = {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    minWidth: 46,
  };
  const numStyle: CSSProperties = {
    color: colors.paperInk,
    fontWeight: 700,
    fontSize: 20,
    lineHeight: "22px",
    letterSpacing: 1,
  };
  const labelStyle: CSSProperties = {
    color: colors.paperInkSoft,
    fontSize: 10,
    lineHeight: "14px",
    letterSpacing: 1.5,
    textTransform: "uppercase",
    marginTop: 2,
  };

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 10,
        marginTop: 10,
        marginBottom: 8,
        padding: "8px 14px",
        borderRadius: 10,
        border: `1px solid ${colors.gold}66`,
        backgroundColor: `${colors.goldLight}1f`,
      }}
    >
      <div style={itemStyle}>
        <span style={numStyle}>{days}</span>
        <span style={labelStyle}>Dana</span>
      </div>
      <span style={{ color: colors.gold, fontSize: 16, fontWeight: 600 }}>:</span>
      <div style={itemStyle}>
        <span style={numStyle}>{String(hours).padStart(2, "0")}</span>
        <span style={labelStyle}>Sati</span>
      </div>
      <span style={{ color: colors.gold, fontSize: 16, fontWeight: 600 }}>:</span>
      <div style={itemStyle}>
        <span style={numStyle}>{String(minutes).padStart(2, "0")}</span>
        <span style={labelStyle}>Min</span>
      </div>
      <span style={{ color: colors.gold, fontSize: 16, fontWeight: 600 }}>:</span>
      <div style={itemStyle}>
        <span style={numStyle}>{String(seconds).padStart(2, "0")}</span>
        <span style={labelStyle}>Sek</span>
      </div>
    </div>
  );
}
