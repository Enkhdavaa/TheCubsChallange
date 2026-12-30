import { Outfit } from "./outfits.ts";

// The Cubs cheetah, drawn in code: a small skeleton posed per frame and
// painted pixel by pixel. No DOM in here, only a grid of colors, so a frame
// can be drawn anywhere

// Frames are square; the feet touch the ground at GROUND_ROW, which matches
// SETTINGS.PLAYER_FEET_OFFSET
export const FRAME_SIZE = 48;
const GROUND_ROW = 40;

export type Frame = (string | null)[][];

const COLORS = {
  outline: "#1d1512",
  fur: "#f2a93b",
  furShade: "#c97f24",
  cream: "#fff1d0",
  spot: "#4a2c17",
  sole: "#ffffff",
  mouth: "#a3303a",
};

// Facing right; "." is clear. The outline is added around the whole body
const HEAD = [
  ".oo.....oo....",
  "oppo...oppo...",
  "oppooooopooo..",
  ".ooosoosoooo..",
  ".soooooowwko..",
  ".oosooooowko..",
  ".ooooooookooo.",
  ".sosooocckccnn",
  ".oooooccckcccn",
  ".osoooocccmmm.",
  "..oooocccccc..",
  "...ooooccc....",
];
const HEAD_EYES_CLOSED = HEAD.map((row, y) =>
  y === 4 ? ".soooooooooo.." : y === 5 ? ".oosooookkko.." : row
);
// Mouth wide open: cheering, or out of breath
const HEAD_OPEN_MOUTH = HEAD.map((row, y) =>
  y === 9 ? ".osooocckmmm.." : y === 10 ? "..ooooccmmmm.." : row
);
const HEAD_PALETTE: Record<string, string> = {
  o: COLORS.fur,
  s: COLORS.spot,
  p: COLORS.furShade,
  c: COLORS.cream,
  w: "#ffffff",
  k: COLORS.outline,
  n: COLORS.outline,
  m: COLORS.mouth,
};
// Where the neck meets the head picture
const NECK = { x: 5, y: 11 };

const THIGH = 5;
const SHIN = 4;
const UPPER_ARM = 4;
const FOREARM = 4;
const TORSO = 8;

// Angles are in degrees: 0 hangs straight down, positive swings forward
interface Limb {
  swing: number;
  // Knees fold the shin back, elbows fold the forearm forward
  bend: number;
}

interface Pose {
  nearLeg: Limb;
  farLeg: Limb;
  nearArm: Limb;
  farArm: Limb;
  // Forward tilt of the body
  lean: number;
  // Pixels off the ground
  lift?: number;
  // Extra pixels the head sinks, e.g. when tired
  headDrop?: number;
  // Goes round once per loop, to wave the tail
  phase: number;
  tailLift?: number;
  // Longer arms, so they show above the head
  armStretch?: number;
  head?: string[];
}

interface Point {
  x: number;
  y: number;
}

const radians = (degrees: number) => (degrees * Math.PI) / 180;

function reach(from: Point, angle: number, length: number): Point {
  return {
    x: from.x + Math.sin(radians(angle)) * length,
    y: from.y + Math.cos(radians(angle)) * length,
  };
}

function getLeg(hip: Point, { swing, bend }: Limb) {
  const knee = reach(hip, swing, THIGH);
  const ankle = reach(knee, swing - bend, SHIN);
  return { knee, ankle, footAngle: swing - bend };
}

export function drawRunnerFrame(pose: Pose, outfit: Outfit): Frame {
  const frame: Frame = Array.from(
    { length: FRAME_SIZE },
    () => Array(FRAME_SIZE).fill(null),
  );

  const dot = (x: number, y: number, color: string) => {
    const column = Math.round(x);
    const row = Math.round(y);
    if (frame[row]?.[column] !== undefined) {
      frame[row][column] = color;
    }
  };
  const bone = (from: Point, to: Point, width: number, color: string) => {
    const steps = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) * 2);
    for (let i = 0; i <= steps; i++) {
      const x = from.x + ((to.x - from.x) * i) / steps - (width - 1) / 2;
      const y = from.y + ((to.y - from.y) * i) / steps - (width - 1) / 2;
      for (let dy = 0; dy < width; dy++) {
        for (let dx = 0; dx < width; dx++) {
          dot(Math.round(x) + dx, Math.round(y) + dy, color);
        }
      }
    }
  };

  // Stand on the lowest foot
  const origin = { x: 0, y: 0 };
  const lowest = Math.max(
    getLeg(origin, pose.nearLeg).ankle.y,
    getLeg(origin, pose.farLeg).ankle.y,
  );
  const hip = {
    x: 22,
    y: Math.round(GROUND_ROW - 2 - lowest - (pose.lift ?? 0)),
  };
  const shoulder = reach(hip, 180 - pose.lean, TORSO);

  // Tail: a wave that runs out to a dark tip
  const tailLength = 14;
  for (let i = 0; i <= tailLength * 2; i++) {
    const t = i / (tailLength * 2);
    const wave = Math.sin(pose.phase * Math.PI * 2 - t * 4) * 2.5 * t;
    const x = hip.x - 2 - t * tailLength;
    const y = hip.y - 1 - Math.sin(t * 2.4) * (5 + (pose.tailLift ?? 0)) + wave;
    const isBand = t > 0.9 || (t > 0.55 && t < 0.65) || (t > 0.74 && t < 0.83);
    const color = isBand ? COLORS.spot : COLORS.fur;
    dot(x, y, color);
    dot(x, y + 1, color);
  }

  const hasSleeves = outfit.isCoach || outfit.isHiker;
  const drawArm = (arm: Limb, isFar: boolean) => {
    const from = { x: shoulder.x + (isFar ? 1 : -1), y: shoulder.y + 1.5 };
    const stretch = pose.armStretch ?? 0;
    const elbow = reach(from, arm.swing, UPPER_ARM + stretch);
    const hand = reach(elbow, arm.swing + arm.bend, FOREARM + stretch);
    const fur = isFar ? COLORS.furShade : COLORS.fur;
    // A shaded rim sets the near arm apart from the shirt and head
    if (!isFar) {
      bone(from, elbow, 4, outfit.shirtShade);
      bone(elbow, hand, 4, COLORS.spot);
    }
    const sleeve = !hasSleeves ? fur : isFar ? outfit.shirtShade : outfit.shirt;
    bone(from, elbow, 2, sleeve);
    bone(elbow, hand, 2, sleeve);
    if (hasSleeves) {
      bone(hand, hand, 2, fur);
    }
    if (outfit.isHiker && isFar) {
      // The walking pole: on the ground, or held up with a raised hand
      const isRaised = hand.y < shoulder.y;
      const x = hand.x + 1;
      bone(
        { x, y: hand.y - (isRaised ? 6 : 2) },
        { x, y: isRaised ? hand.y + 8 : GROUND_ROW },
        1,
        "#dee2e6",
      );
      bone({ x, y: hand.y - 1 }, { x, y: hand.y + 1 }, 1, COLORS.outline);
    }
    if (outfit.isCoach && isFar) {
      // The stopwatch
      bone(
        { x: hand.x + 2, y: hand.y },
        { x: hand.x + 2, y: hand.y },
        3,
        "#f8f9fa",
      );
      dot(hand.x + 2, hand.y, COLORS.outline);
      dot(hand.x + 2, hand.y - 2, "#e03131");
    }
    bone(
      from,
      reach(from, arm.swing, 1.5),
      3,
      isFar ? outfit.shirtShade : outfit.shirtLight,
    );
    if (!isFar && !hasSleeves) {
      dot(elbow.x, elbow.y, COLORS.spot);
    }
    if (!isFar && outfit.hasFlag) {
      // Rippling behind the pole, in the club's colors
      const top = Math.round(hand.y) - 9;
      bone({ x: hand.x, y: hand.y + 1 }, { x: hand.x, y: top }, 1, "#f8f9fa");
      for (let i = 1; i <= 12; i++) {
        const ripple = Math.round(
          Math.sin((i / 12 + pose.phase) * Math.PI * 2),
        );
        for (let y = 0; y < 7; y++) {
          const isStripe = y === 3 || (y === 2 || y === 4) && i > 4 && i < 9;
          dot(
            Math.round(hand.x) - i,
            top + 1 + y + (i > 3 ? ripple : 0),
            isStripe ? "#ffd43b" : "#12805f",
          );
        }
      }
    }
  };

  const drawLeg = (leg: Limb, isFar: boolean) => {
    const from = { x: hip.x + (isFar ? 1 : 0), y: hip.y };
    const { knee, ankle, footAngle } = getLeg(from, leg);
    const fur = outfit.isCoach
      ? isFar ? outfit.shortsShade : outfit.shorts
      : isFar
      ? COLORS.furShade
      : COLORS.fur;
    bone(knee, ankle, outfit.isCoach ? 3 : 2, fur);
    bone(from, knee, 3, fur);
    bone(
      from,
      reach(from, leg.swing, 3),
      4,
      isFar ? outfit.shortsShade : outfit.shorts,
    );
    if (!isFar && !outfit.isCoach) {
      dot(knee.x, knee.y, COLORS.spot);
    }
    // Shoe: flat on the ground, or pointing down when kicked back
    const toe = reach(ankle, footAngle + 90, 3);
    const heel = reach(ankle, footAngle - 90, 1);
    const down = reach(origin, footAngle, 1);
    bone(heel, toe, 2, isFar ? outfit.shoeShade : outfit.shoe);
    bone(
      { x: heel.x + down.x * 1.5, y: heel.y + down.y * 1.5 },
      { x: toe.x + down.x * 1.5, y: toe.y + down.y * 1.5 },
      1,
      COLORS.sole,
    );
  };

  drawArm(pose.farArm, true);
  if (outfit.isHiker) {
    // A backpack with a rolled mat on top
    const middle = reach(hip, 180 - pose.lean, TORSO * 0.5);
    const top = reach(hip, 180 - pose.lean, TORSO * 0.9);
    bone(
      { x: middle.x - 5, y: middle.y + 1 },
      { x: top.x - 5, y: top.y },
      5,
      "#1864ab",
    );
    bone(
      { x: middle.x - 6, y: middle.y + 1 },
      { x: middle.x - 6, y: middle.y + 1 },
      3,
      "#0f4a82",
    );
    bone(
      { x: top.x - 6, y: top.y - 3 },
      { x: top.x - 4, y: top.y - 3 },
      2,
      "#ffd43b",
    );
  }
  drawLeg(pose.farLeg, true);
  drawLeg(pose.nearLeg, false);

  // Shirt with a light front edge and a race number
  const waist = reach(hip, 180 - pose.lean, 2.5);
  bone(waist, shoulder, 6, outfit.shirt);
  bone(
    { x: waist.x - 2, y: waist.y },
    { x: shoulder.x - 2, y: shoulder.y },
    2,
    outfit.shirtShade,
  );
  bone(
    { x: hip.x - 1.5, y: hip.y + 1 },
    { x: hip.x + 1.5, y: hip.y + 1 },
    3,
    outfit.shorts,
  );
  const chest = reach(hip, 180 - pose.lean, TORSO * 0.55);
  if (outfit.isCoach) {
    // The whistle on its cord
    bone({ x: shoulder.x + 1, y: shoulder.y }, chest, 1, "#e03131");
    bone(
      { x: chest.x + 1, y: chest.y + 1 },
      { x: chest.x + 2, y: chest.y + 1 },
      2,
      "#f8f9fa",
    );
  }
  if (outfit.isHiker) {
    // The strap of the backpack
    bone(
      { x: shoulder.x, y: shoulder.y },
      { x: chest.x, y: chest.y + 2 },
      1,
      "#0f4a82",
    );
  }
  for (let y = 0; y < 3 && !hasSleeves; y++) {
    for (let x = 0; x < 4; x++) {
      dot(
        Math.round(chest.x) + x,
        Math.round(chest.y) - 1 + y,
        y === 1 && (x === 1 || x === 2) ? COLORS.outline : "#ffffff",
      );
    }
  }

  const art = pose.head ?? HEAD;
  const headX = Math.round(shoulder.x) - NECK.x;
  const headY = Math.round(shoulder.y) - NECK.y + (pose.headDrop ?? 0);
  art.forEach((row, y) => {
    [...row].forEach((cell, x) => {
      if (HEAD_PALETTE[cell]) {
        dot(headX + x, headY + y, HEAD_PALETTE[cell]);
      }
    });
  });

  const { headwear } = outfit;
  headwear?.rows.forEach((row, y) => {
    [...row].forEach((cell, x) => {
      const color = headwear.palette[cell];
      if (color) {
        dot(headX + headwear.x + x, headY + headwear.y + y, color);
      }
    });
  });

  drawArm(pose.nearArm, false);
  return addOutline(frame);
}

// A dark rim keeps the runner readable on every scenery
function addOutline(frame: Frame): Frame {
  return frame.map((row, y) =>
    row.map((color, x) => {
      if (color) {
        return color;
      }
      const touchesBody = frame[y - 1]?.[x] || frame[y + 1]?.[x] ||
        row[x - 1] || row[x + 1];
      return touchesBody ? COLORS.outline : null;
    })
  );
}

// --- Animations -----------------------------------------------------------

// One leg through a stride, starting as its foot lands; the other leg is
// half a stride behind
const RUN_STRIDE: Limb[] = [
  { swing: 38, bend: 18 },
  { swing: 12, bend: 28 },
  { swing: -14, bend: 14 },
  { swing: -42, bend: 14 },
  { swing: -30, bend: 75 },
  { swing: 2, bend: 105 },
  { swing: 45, bend: 100 },
  { swing: 58, bend: 50 },
];
const WALK_STRIDE: Limb[] = [
  { swing: 26, bend: 4 },
  { swing: 13, bend: 10 },
  { swing: 0, bend: 3 },
  { swing: -14, bend: 3 },
  { swing: -26, bend: 14 },
  { swing: -8, bend: 45 },
  { swing: 16, bend: 45 },
  { swing: 30, bend: 16 },
];

function getStride(
  stride: Limb[],
  arms: { swing: number; bend: number },
  getPose: (step: number) => Partial<Pose>,
): Pose[] {
  const count = stride.length;
  return stride.map((nearLeg, i) => {
    // Arms swing against the legs
    const swing = Math.cos((i / count) * Math.PI * 2) * arms.swing;
    return {
      nearLeg,
      farLeg: stride[(i + count / 2) % count],
      nearArm: { swing: -swing, bend: arms.bend },
      farArm: { swing, bend: arms.bend },
      lean: 0,
      phase: i / count,
      ...getPose(i),
    };
  });
}

const standing: Pose = {
  nearLeg: { swing: -6, bend: 2 },
  farLeg: { swing: 12, bend: 4 },
  nearArm: { swing: -8, bend: 20 },
  farArm: { swing: 8, bend: 25 },
  lean: 0,
  phase: 0,
};

export type RunnerAnimation =
  | "idle"
  | "walk"
  | "run"
  | "jump"
  | "tired"
  | "breathless"
  | "cheer"
  // For the coach
  | "signal"
  | "calm"
  // For the founder
  | "flag";

// Frames where a foot lands, for dust and footsteps
export const STEP_FRAMES = [0, 4];

const POSES: Record<RunnerAnimation, () => Pose[]> = {
  // Breathing, with a blink at the end
  idle: () =>
    Array.from({ length: 10 }, (_, i) => ({
      ...standing,
      phase: i / 10,
      headDrop: i >= 5 ? 1 : 0,
      head: i === 9 ? HEAD_EYES_CLOSED : HEAD,
    })),
  walk: () =>
    getStride(WALK_STRIDE, { swing: 24, bend: 25 }, () => ({ lean: 3 })),
  run: () =>
    getStride(RUN_STRIDE, { swing: 48, bend: 85 }, (i) => ({
      lean: 14,
      // Both feet are off the ground just before each landing
      lift: i % 4 === 3 ? 2 : 0,
      tailLift: 2,
    })),
  // Crouched take-off, tucked in the air, legs reaching down to land
  jump: () => {
    const up = { swing: 70, bend: 45 };
    const tuck: Partial<Pose> = {
      nearLeg: { swing: 65, bend: 95 },
      farLeg: { swing: -15, bend: 85 },
      nearArm: up,
      farArm: { swing: -60, bend: 40 },
      lean: 12,
    };
    return [
      {
        nearLeg: { swing: 30, bend: 70 },
        farLeg: { swing: 40, bend: 75 },
        lean: 18,
      },
      {
        nearLeg: { swing: 50, bend: 60 },
        farLeg: { swing: -35, bend: 20 },
        nearArm: up,
        lean: 12,
      },
      tuck,
      tuck,
      {
        nearLeg: { swing: 40, bend: 30 },
        farLeg: { swing: 0, bend: 60 },
        nearArm: { swing: 80, bend: 30 },
        lean: 8,
      },
      {
        nearLeg: { swing: 28, bend: 20 },
        farLeg: { swing: 8, bend: 30 },
        lean: 6,
      },
    ].map((pose, i) => ({ ...standing, phase: i / 6, tailLift: -4, ...pose }));
  },
  // Hunched over, arms hanging, panting
  tired: () =>
    getStride(WALK_STRIDE, { swing: 10, bend: 8 }, (i) => ({
      lean: 24,
      headDrop: i % 4 < 2 ? 2 : 1,
      tailLift: -8,
      head: HEAD_OPEN_MOUTH,
    })),
  // Standing with hands on knees, shoulders heaving
  breathless: () =>
    [0, 1, 1, 0].map((drop, i) => ({
      nearLeg: { swing: 14, bend: 22 },
      farLeg: { swing: 30, bend: 34 },
      nearArm: { swing: 12, bend: 14 },
      farArm: { swing: 26, bend: 10 },
      lean: 38,
      phase: i / 4,
      headDrop: 1 + drop,
      tailLift: -8,
      head: i < 2 ? HEAD_OPEN_MOUTH : HEAD,
    })),
  // One arm straight up, eyes on the stopwatch: here it comes
  signal: () =>
    [0, 1, 2, 3].map((i) => ({
      ...standing,
      nearArm: { swing: -158 - (i % 2) * 6, bend: -8 },
      farArm: { swing: 30, bend: 75 },
      armStretch: 3,
      phase: i / 4,
      headDrop: i % 2,
    })),
  // Both arms pressing down: take it easy
  calm: () =>
    [0, 1, 2, 1].map((i, frame) => ({
      ...standing,
      nearArm: { swing: 78 - i * 14, bend: 8 },
      farArm: { swing: 84 - i * 14, bend: 8 },
      phase: frame / 4,
      head: HEAD_OPEN_MOUTH,
    })),
  // Waving the flag from side to side
  flag: () =>
    [0, 1, 2, 3, 2, 1].map((i, frame) => ({
      ...standing,
      nearArm: { swing: -196 + i * 9, bend: 0 },
      farArm: { swing: 100 + (i % 2) * 20, bend: 30 },
      armStretch: 2,
      lift: i === 1 || i === 2 ? 1 : 0,
      phase: frame / 6,
      head: HEAD_OPEN_MOUTH,
    })),
  // Hopping with both arms up
  cheer: () =>
    [0, 2, 4, 5, 4, 2, 0, 0].map((lift, i) => ({
      ...standing,
      nearLeg: lift > 1 ? { swing: -20, bend: 40 } : { swing: -6, bend: 14 },
      farLeg: lift > 1 ? { swing: 25, bend: 40 } : { swing: 14, bend: 14 },
      nearArm: { swing: -118 - (i % 2) * 16, bend: -25 },
      farArm: { swing: 112 + (i % 2) * 16, bend: 25 },
      phase: i / 8,
      lift,
      armStretch: 2,
      head: HEAD_OPEN_MOUTH,
    })),
};

export const RUNNER_ANIMATIONS = Object.keys(POSES) as RunnerAnimation[];

export function drawRunnerAnimation(
  animation: RunnerAnimation,
  outfit: Outfit,
): Frame[] {
  return POSES[animation]().map((pose) => drawRunnerFrame(pose, outfit));
}
