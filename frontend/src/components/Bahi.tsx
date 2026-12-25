import { useEffect, useRef, useState } from "react";
import "./Bahi.css";

export type BahiPose =
  | "idle" | "wave" | "happy" | "love" | "giggle" | "sleep" | "yawn"
  | "confused" | "dizzy" | "shy" | "peek" | "count" | "party" | "walk";

export interface BahiProps {
  pose?: BahiPose;
  size?: number;
  interactive?: boolean;
  className?: string;
  label?: string;
}

// r cover, d shade, p/q pages, h thread, c coin edge, i ink, k blush,
// b blue, z sleep, m pink, n marigold, e leaf, w white
const COLORS: Record<string, string> = {
  r: "#D8432F", d: "#9C2A22", p: "#FFF6DF", q: "#E3CFA4", h: "#F7B92B", c: "#B9740F",
  i: "#2A0F0C", k: "#F58A6B", b: "#4FB2E5", z: "#8794F2", m: "#FF8DB4", n: "#FF8A1F",
  e: "#3FA873", w: "#FFFFFF",
};

/** A string grid placed at (x, y); "." is transparent. */
type Stamp = [x: number, y: number, ...rows: string[]];

const BODY = [
  "...rrrrrrrrrr...",
  "..rrrrrrrrrrrp..",
  "..rrrrrrrrrrrq..",
  "..rrrrrrrrrrrp..",
  "..rrrrrrrrrrrq..",
  "..rrrrrrrrrrrp..",
  "..rrrrrrrrrrrq..",
  "..hhhhhhhhhhhh..",
  "..rrrrrrrrrrrp..",
  "..dddddddddddd..",
  "...ddddddddddd..",
];
// breathing / hop: one page row less or more, the bottom stays put
const BODIES: Record<number, Stamp> = {
  [-1]: [0, 4, ...BODY.filter((_, i) => i !== 2)],
  [0]: [0, 3, ...BODY],
  [1]: [0, 2, BODY[0], BODY[1], BODY[2], ...BODY.slice(1)],
};

const FEET: Record<string, Stamp[]> = {
  stand: [[4, 14, "dd...dd"]],
  left: [[3, 14, "dd"], [9, 14, "dd"], [3, 15, "dd"]], // right foot lifted
  right: [[4, 14, "dd"], [10, 14, "dd"], [10, 15, "dd"]],
  tucked: [[3, 14, "d........d"]],
};

const TAIL: Record<string, Stamp> = {
  up: [8, 0, ".h", "hh", "h."],
  left: [5, 0, "hh..", ".hh.", "..hh"],
  right: [8, 0, "..hh", ".hh.", "h..."],
  flop: [8, 2, "hhhh.", "....h", "....h"],
  spike: [8, -1, "h", "h", "h", "h"],
};

const ARM = {
  downL: [1, 8, "d", "d"], downR: [14, 8, "d", "d"],
  outL: [0, 8, "dd"], outR: [14, 8, "dd"],
  upL: [0, 5, "d.", "d.", ".d"], upR: [14, 5, ".d", ".d", "d."],
  highL: [-1, 3, "dd.", "dd.", "..d", "..d"], highR: [14, 3, ".dd", ".dd", "d..", "d.."],
  midR: [14, 6, ".dd", "ddd"],
} satisfies Record<string, Stamp>;
const DOWN = [ARM.downL, ARM.downR];
const OUT = [ARM.outL, ARM.outR];
const UP = [ARM.upL, ARM.upR];

const HAND = [".k.k.", "kdkdk", "kkkkk", ".kkk."];
const coverL: Stamp[] = [[2, 4, ...HAND], [1, 7, "dd"]];
const coverR: Stamp[] = [[8, 4, ...HAND], [13, 7, "dd"]];
// right hand dropped to the side
const lowered: Stamp[] = [[13, 8, ".k.k", "kdkd", "kkkk", ".kk."]];

const EYES: Stamp = [5, 5, "i...i", "i...i"];
const BLUSH: Stamp = [4, 8, "k.....k"];
const SHUT: Stamp = [4, 6, "ii...ii"];
const GLAD: Stamp = [3, 5, ".i.....i.", "i.i...i.i"]; // ^ ^
const SQUINT: Stamp = [3, 5, "i.......i", ".i.....i.", "i.......i"]; // > <
const DOT: Stamp = [7, 8, "i"];
const SMILE: Stamp = [6, 8, "i.i", ".i."];
const GRIN: Stamp = [6, 8, "iii", ".m."];
const OH: Stamp = [6, 8, "iii", "imi"];
const WOBBLE: Stamp = [6, 8, ".i.i", "i.i."];

const HEART = ["m.m", "mmm", ".m."];
const BIGHEART = [".m.m.", "mmmmm", ".mmm.", "..m.."];
const Z = ["zzzzz", "...z.", "..z..", ".z...", "zzzzz"];
const z = ["zzzz", "..z.", ".z..", "zzzz"];
const ASK = [".bbb.", "b...b", "...b.", "..b..", ".....", "..b.."];
const CROSS = ["i.i", ".i.", "i.i"];
const PLUS = [".i.", "iii", ".i."];
const STAR = [".h.", "hwh", ".h."];
const PAGE = ["ppppq", "pccpq", "ppppq", "pccpq", "ppppq", "qqqqq"];
const COIN = ["hhh", "ccc"];
const coins = (n: number): Stamp[] =>
  Array.from({ length: n }, (_, i): Stamp => [-3 + (i % 2), 14 - i * 2, ...COIN]);

interface Frame {
  face?: Stamp[];
  eyes?: Stamp; // open eyes, can follow the pointer
  arms?: Stamp[];
  extra?: Stamp[]; // props: never lean or hop with the body
  tail?: keyof typeof TAIL;
  feet?: keyof typeof FEET;
  h?: -1 | 0 | 1; // squash / stretch
  hop?: number;
  lean?: number;
  lid?: number; // rows the top cover lifts, showing pages
}

const idle: Frame = { eyes: EYES, face: [BLUSH, DOT], arms: DOWN };

const POSES: Record<BahiPose, Frame[]> = {
  idle: [
    idle,
    { ...idle, h: -1, tail: "right" },
    { face: [SHUT, BLUSH, DOT], arms: DOWN },
  ],
  wave: [
    { eyes: EYES, face: [BLUSH, GRIN], arms: [ARM.downL, ARM.highR], tail: "left" },
    { eyes: EYES, face: [BLUSH, GRIN], arms: [ARM.downL, ARM.midR], tail: "right", lean: -1 },
    { face: [[5, 5, "i", "i"], [8, 6, "iii"], BLUSH, GRIN], arms: [ARM.downL, ARM.highR], tail: "left" },
  ],
  happy: [
    { face: [GLAD, BLUSH, GRIN], arms: UP, h: 1, hop: -2, feet: "tucked", tail: "spike" },
    { face: [GLAD, BLUSH, [6, 7, "iii", ".m."]], arms: OUT, h: -1, tail: "flop" },
    { face: [GLAD, BLUSH, GRIN], arms: UP, tail: "right" },
  ],
  love: [
    { face: [[3, 5, ...HEART], [9, 5, ...HEART], BLUSH, SMILE], arms: OUT, extra: [[-3, 3, ...HEART], [15, 0, ...HEART]] },
    { face: [[2, 4, ...BIGHEART], [8, 4, ...BIGHEART], GRIN], arms: UP, extra: [[-3, 0, ...HEART], [15, -3, ...HEART]], h: -1 },
    { face: [[3, 5, ...HEART], [9, 5, ...HEART], BLUSH, SMILE], arms: OUT, extra: [[-2, -3, ...HEART], [15, 3, ...HEART]], tail: "right" },
  ],
  giggle: [
    { face: [SQUINT, BLUSH, OH], arms: OUT, lid: 2, tail: "left" },
    { face: [SQUINT, BLUSH, [6, 7, "iii", ".m."]], arms: DOWN, h: -1, tail: "right" },
    { face: [SQUINT, BLUSH, GRIN], arms: UP, lid: 1, tail: "up", lean: 1 },
  ],
  sleep: [
    { face: [SHUT, BLUSH, DOT, [8, 7, "bb", "bb"]], arms: [[1, 9, "d", "d"], [14, 9, "d", "d"]], h: -1, tail: "flop", extra: [[13, -1, ...z]] },
    { face: [SHUT, BLUSH, DOT, [8, 7, ".bb.", "bwbb", "bbbb", ".bb."]], arms: [[1, 10, "d", "d"], [14, 10, "d", "d"]], h: -1, tail: "flop", extra: [[12, 0, ...z], [14, -6, ...Z]], lean: 1 },
    { face: [SHUT, BLUSH, DOT, [8, 7, "b...b", ".....", ".....", "b...b"]], arms: [[1, 9, "d", "d"], [14, 9, "d", "d"]], h: -1, tail: "flop", extra: [[14, -5, ...Z]] },
  ],
  yawn: [
    { face: [SHUT, BLUSH, [6, 7, "iii", "imi", ".m."]], arms: [ARM.highL, ARM.highR], lid: 2, h: 1, extra: [[11, 7, "b", "b"]] },
    { face: [SHUT, BLUSH, DOT], arms: DOWN, h: -1, tail: "flop" },
    { face: [SHUT, BLUSH, OH], arms: OUT, lid: 1 },
  ],
  confused: [
    { face: [[5, 5, "i", "i"], [8, 4, "ii", "ii", "ii"], WOBBLE], arms: [ARM.downL, [14, 6, "d", "d"], [13, 4, "d", "d"]], lean: 1, tail: "right", extra: [[-3, -2, ...ASK]] },
    { face: [[5, 6, "i"], [8, 4, "ii", "ii", "ii"], WOBBLE], arms: [ARM.downL, [14, 6, "d", "d"], [14, 4, "d", "d"]], lean: 1, tail: "spike", extra: [[-3, -3, ...ASK]] },
  ],
  dizzy: [
    { face: [[4, 4, ...CROSS], [8, 4, ...PLUS], WOBBLE], arms: OUT, lean: -1, tail: "left", extra: [[1, -2, ...STAR], [13, 0, ...STAR]] },
    { face: [[4, 4, ...PLUS], [8, 4, ...CROSS], OH], arms: [ARM.upL, ARM.outR], tail: "up", extra: [[5, -3, ...STAR], [11, -2, ...STAR]] },
    { face: [[4, 4, ...CROSS], [8, 4, ...CROSS], WOBBLE], arms: OUT, lean: 1, tail: "right", extra: [[-1, 0, ...STAR], [9, -3, ...STAR]] },
  ],
  shy: [
    { face: [[3, 8, "mm.....mm"], [6, 8, ".i.i", "i.i."]], arms: [...coverL, ...coverR], tail: "flop" },
    // fingers part, one eye sneaks a look
    { face: [[3, 8, "mm.....mm"], [6, 8, ".i.i", "i.i."]], arms: [...coverL, ...coverR, [9, 4, "www", "wiw", "wiw"]], tail: "right", h: -1 },
  ],
  peek: [
    { face: [BLUSH, SMILE], eyes: [9, 4, "i", "i", "i"], arms: [...coverL, ...lowered], tail: "right" },
    { face: [BLUSH, SMILE], eyes: [9, 4, "i", "i", "i"], arms: [...coverL, ...lowered], tail: "up" },
    { face: [BLUSH, SMILE, [8, 6, "iii"]], arms: [...coverL, ...lowered], tail: "right" },
  ],
  count: [
    { face: [BLUSH, [6, 8, "ii", ".m"]], eyes: [4, 6, "i...i", "i...i"], arms: [[1, 7, "d"], [0, 8, "d"], [14, 7, "dd"]], extra: [...coins(2), [15, 4, ...PAGE]] },
    { face: [BLUSH, [6, 8, "ii", ".m"]], eyes: [4, 6, "i...i", "i...i"], arms: [[1, 7, "d"], [0, 8, "d"], [14, 7, "dd"]], lid: 1, extra: [...coins(3), [14, -3, ...PAGE]] },
    { face: [GLAD, BLUSH, GRIN], arms: [ARM.upL, ARM.outR], extra: [...coins(5), [15, 10, ...PAGE], [-2, 2, ".w.", "www", ".w."]] },
  ],
  party: [
    { face: [GLAD, BLUSH, OH], arms: [ARM.highL, ARM.upR], tail: "left", lean: -1, extra: [[-2, 0, "nn", "n."], [2, -3, "m"], [13, -2, "ee"], [16, 4, "h", "h"], [-3, 9, "z"], [5, -1, "h"], [15, 11, "n"]] },
    { face: [GLAD, BLUSH, GRIN], arms: UP, h: 1, hop: -1, feet: "tucked", extra: [[-3, 3, "nn", ".n"], [1, 0, "m", "m"], [13, 1, "e"], [15, 7, "hh"], [-2, 12, "z"], [4, -3, "h"], [16, -1, "nn"]] },
    { face: [GLAD, BLUSH, OH], arms: [ARM.upL, ARM.highR], tail: "right", lean: 1, extra: [[-2, 6, "nn", "n."], [1, 3, "m"], [14, 3, "ee"], [16, 11, "h"], [-3, -1, "z", "z"], [6, -3, "n"], [13, -2, "m"]] },
  ],
  walk: [
    { eyes: EYES, face: [BLUSH, DOT], arms: [ARM.upL, ARM.downR], lean: -1, feet: "left", tail: "right", hop: -1 },
    { eyes: EYES, face: [BLUSH, DOT], arms: DOWN, h: -1 },
    { eyes: EYES, face: [BLUSH, DOT], arms: [ARM.downL, ARM.upR], lean: 1, feet: "right", tail: "left", hop: -1 },
  ],
};

type Pixels = Map<string, string>;

function paint(px: Pixels, [x, y, ...rows]: Stamp, dx = 0, dy = 0) {
  rows.forEach((row, j) =>
    [...row].forEach((c, i) => {
      if (c !== ".") px.set(`${x + i + dx},${y + j + dy}`, c);
    }),
  );
}

/** One path per colour, horizontal runs merged. */
function toPaths(px: Pixels) {
  const byColor: Record<string, [number, number][]> = {};
  px.forEach((c, key) => {
    const [x, y] = key.split(",").map(Number);
    (byColor[c] ??= []).push([x, y]);
  });
  return Object.entries(byColor).map(([c, cells]) => {
    cells.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
    let d = "";
    for (let i = 0; i < cells.length; ) {
      const [x, y] = cells[i];
      let w = 1;
      while (cells[i + w]?.[1] === y && cells[i + w][0] === x + w) w++;
      d += `M${x} ${y}h${w}v1h${-w}z`;
      i += w;
    }
    return { fill: COLORS[c], d };
  });
}

function compose({ face = [], eyes, arms = [], extra = [], tail = "up", feet = "stand", h = 0, hop = 0, lean = 0, lid = 0 }: Frame) {
  const px: Pixels = new Map();
  // leaning shifts only the top half, so the feet stay planted
  const put = (s: Stamp, dy: number) => {
    const [x, y, ...rows] = s;
    rows.forEach((row, j) => paint(px, [x, y + j, row], y + j + dy < 8 ? lean : 0, dy));
  };
  put(TAIL[tail], hop - h - lid);
  const [bx, by, ...body] = BODIES[h];
  if (lid) {
    put([bx, by - lid, body[0], ...Array<string>(lid).fill("..pqppqppqppqp..")], hop);
    put([bx, by + 1, ...body.slice(1)], hop);
  } else {
    put(BODIES[h], hop);
  }
  FEET[feet].forEach((s) => put(s, hop));
  face.forEach((s) => put(s, hop - h));
  arms.forEach((s) => put(s, hop - h));
  const outline = toPaths(px);
  extra.forEach((s) => paint(px, s));
  const pupils: Pixels = new Map();
  if (eyes) paint(pupils, eyes, eyes[1] + hop - h < 8 ? lean : 0, hop - h);
  return { rim: outline.map((p) => p.d).join(""), paths: toPaths(px), eyes: toPaths(pupils) };
}

const FRAMES = Object.fromEntries(
  Object.entries(POSES).map(([pose, frames]) => [pose, frames.map(compose)]),
) as Record<BahiPose, ReturnType<typeof compose>[]>;

type Reaction = "giggle" | "dizzy" | "love" | "sleep";
const REACTION_MS = { giggle: 1400, dizzy: 2600, love: 2200 };
const SLEEP_AFTER_MS = 25_000;
const HOLD_MS = 500;
const QUICK_TAPS_MS = 1500;

export function Bahi({ pose = "idle", size = 96, interactive = false, className, label }: BahiProps) {
  const [reaction, setReaction] = useState<Reaction | null>(null);
  const root = useRef<HTMLButtonElement>(null);
  const timers = useRef<{ react?: number; hold?: number; sleep?: number }>({});
  const taps = useRef<number[]>([]);
  const held = useRef(false);
  const shown: BahiPose = pose !== "idle" ? pose : (interactive && reaction) || "idle";

  const react = (next: keyof typeof REACTION_MS) => {
    window.clearTimeout(timers.current.react);
    setReaction(next);
    timers.current.react = window.setTimeout(() => setReaction(null), REACTION_MS[next]);
  };

  useEffect(() => {
    if (!interactive) return;
    const t = timers.current;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let x = 0;
    let y = 0;
    const awake = () => {
      setReaction((r) => (r === "sleep" ? null : r));
      window.clearTimeout(t.sleep);
      t.sleep = window.setTimeout(() => setReaction("sleep"), SLEEP_AFTER_MS);
    };
    const look = () => {
      raf = 0;
      const el = root.current;
      if (!el) return;
      const box = el.getBoundingClientRect();
      const step = (d: number) => (Math.abs(d) < box.width / 2 ? 0 : Math.sign(d));
      el.style.setProperty("--bahi-x", `${step(x - box.left - box.width / 2)}px`);
      el.style.setProperty("--bahi-y", `${step(y - box.top - box.height / 2)}px`);
      el.dataset.follow = "";
    };
    const move = (e: PointerEvent) => {
      awake();
      x = e.clientX;
      y = e.clientY;
      if (!still) raf ||= requestAnimationFrame(look);
    };
    awake();
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerdown", awake, { passive: true });
    window.addEventListener("keydown", awake);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", awake);
      window.removeEventListener("keydown", awake);
      cancelAnimationFrame(raf);
      window.clearTimeout(t.sleep);
      window.clearTimeout(t.react);
      window.clearTimeout(t.hold);
    };
  }, [interactive]);

  const sprite = (
    <svg
      className={interactive ? "bahi-svg" : ["bahi-svg", `bahi-${shown}`, className].filter(Boolean).join(" ")}
      viewBox="0 -1 16 16"
      width={size}
      height={size}
      shapeRendering="crispEdges"
      focusable="false"
      {...(!interactive && {
        "data-pose": shown,
        ...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true }),
      })}
    >
      {FRAMES[shown].map((frame, i) => (
        <g key={`${shown}${i}`} className={`bahi-f bahi-f${i}of${FRAMES[shown].length}`}>
          <path className="bahi-rim" d={frame.rim} />
          {frame.paths.map((p) => <path key={p.fill} {...p} />)}
          {frame.eyes.length > 0 && (
            <g className="bahi-eyes">{frame.eyes.map((p) => <path key={p.fill} {...p} />)}</g>
          )}
        </g>
      ))}
    </svg>
  );

  if (!interactive) return sprite;

  const release = () => window.clearTimeout(timers.current.hold);

  return (
    <button
      ref={root}
      type="button"
      className={["bahi-button", `bahi-${shown}`, className].filter(Boolean).join(" ")}
      data-pose={shown}
      aria-label={label ?? "Poke Bahi"}
      onPointerDown={() => {
        held.current = false;
        release();
        timers.current.hold = window.setTimeout(() => {
          held.current = true;
          react("love");
        }, HOLD_MS);
      }}
      onPointerUp={release}
      onPointerLeave={release}
      onPointerCancel={release}
      onContextMenu={(e) => e.preventDefault()}
      onClick={(e) => {
        // the click that ends a long press is not a tap (keyboard clicks have detail 0)
        if (held.current && e.detail) return;
        const now = Date.now();
        taps.current = [...taps.current.filter((at) => now - at < QUICK_TAPS_MS), now];
        const dizzy = taps.current.length >= 4;
        if (dizzy) taps.current = [];
        react(dizzy ? "dizzy" : "giggle");
      }}
    >
      {sprite}
    </button>
  );
}
