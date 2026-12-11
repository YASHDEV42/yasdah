// Source (private repo): frontend/lib/brand/yasdah-motion.ts
// What: generates the CSS keyframes for the animated logo and its loader.
// Why it's interesting: one millisecond timeline drives both, with a reduced-motion fallback.

/**
 * Yasdah mark motion, SVG + CSS only. One timeline in
 * milliseconds drives both the play-once mark and the looping loader:
 * faces assemble, echo-1 drops in and closes the box, echo-2 and echo-3 rise
 * in, then the three waves bounce one after another (the echo). The loader
 * holds and fades before it loops. Reduced motion shows the static mark.
 */

export type MarkMotion = "once" | "loop";

/** Classes the parts carry, in the order the CSS refers to them. */
export const PART_CLASS = {
  leftFace: "ysd-lf",
  rightFace: "ysd-rf",
  echo1: "ysd-e1",
  echo2: "ysd-e2",
  echo2Highlight: "ysd-e2h",
  echo3: "ysd-e3",
} as const;

type Part = keyof typeof PART_CLASS;
type Stop = { at: number; x?: number; y?: number; o?: number; ease?: string };

const ENTER = "cubic-bezier(.16,1,.3,1)";
const BOUNCE_UP = "cubic-bezier(.3,0,.2,1)";
const SETTLE = "ease-in-out";

export const ONCE_MS = 1700;
/**
 * When the play-once mark reaches its wave stage: echo-1, the first wave,
 * starts its bounce. Motion that answers the mark (the landing hero's echo
 * lines) is delayed by this value so both run on one clock.
 */
export const ONCE_WAVE_AT_MS = 1180;
export const LOOP_MS = 2500;
const HOLD_UNTIL = 2150;
const FADED_AT = 2400;

/** The echo: up 3.5 px, past rest by 0.5 px, settle. */
function bounce(start: number): Stop[] {
  return [
    { at: start, ease: BOUNCE_UP },
    { at: start + 110, y: -3.5, ease: SETTLE },
    { at: start + 200, y: 0.5, ease: SETTLE },
    { at: start + 280 },
  ];
}

const echo2: Stop[] = [
  { at: 0, y: 5, o: 0 },
  { at: 680, y: 5, o: 0, ease: ENTER },
  { at: 980 },
  ...bounce(1300),
];

const ASSEMBLE: Record<Part, Stop[]> = {
  leftFace: [{ at: 0, x: -34, y: 14, o: 0, ease: ENTER }, { at: 520 }],
  rightFace: [
    { at: 0, x: 34, y: 14, o: 0 },
    { at: 80, x: 34, y: 14, o: 0, ease: ENTER },
    { at: 600 },
  ],
  echo1: [
    { at: 0, y: -30, o: 0 },
    { at: 360, y: -30, o: 0, ease: ENTER },
    { at: 760 },
    ...bounce(ONCE_WAVE_AT_MS),
  ],
  echo2,
  echo2Highlight: echo2,
  echo3: [
    { at: 0, y: 5, o: 0 },
    { at: 800, y: 5, o: 0, ease: ENTER },
    { at: 1100 },
    ...bounce(1420),
  ],
};

function timeline(part: Part, motion: MarkMotion): Stop[] {
  const stops = ASSEMBLE[part];
  if (motion === "once") return stops;
  return [
    ...stops,
    { at: HOLD_UNTIL, ease: "ease-in" },
    { at: FADED_AT, o: 0 },
    { at: LOOP_MS, o: 0 },
  ];
}

function percent(at: number, duration: number) {
  return `${Number(((at / duration) * 100).toFixed(2))}%`;
}

function frame(stop: Stop, duration: number) {
  const rules = [
    `transform:translate(${stop.x ?? 0}px,${stop.y ?? 0}px)`,
    `opacity:${stop.o ?? 1}`,
  ];
  if (stop.ease) rules.push(`animation-timing-function:${stop.ease}`);
  return `${percent(stop.at, duration)}{${rules.join(";")}}`;
}

/**
 * Keyframes and part rules for one motion. Scoped to `.ysd-<motion>` so an
 * inline mark and a static file use the same CSS.
 */
export function markMotionCss(motion: MarkMotion): string {
  const duration = motion === "once" ? ONCE_MS : LOOP_MS;
  const repeat = motion === "once" ? "1 both" : "infinite both";
  const css: string[] = [`.ysd-${motion} path{transform-box:fill-box}`];
  for (const part of Object.keys(PART_CLASS) as Part[]) {
    const name = `ysd-${motion}-${PART_CLASS[part]}`;
    const frames = timeline(part, motion)
      .map((stop) => frame(stop, duration))
      .join("");
    css.push(`@keyframes ${name}{${frames}}`);
    css.push(
      `.ysd-${motion} .${PART_CLASS[part]}{animation:${name} ${duration}ms linear ${repeat}}`,
    );
  }
  css.push(
    `@media (prefers-reduced-motion:reduce){.ysd-${motion} path{animation:none!important}}`,
  );
  return css.join("\n");
}
