// Groups of items that ask for one or more jumps. Distances are in world
// units: at a walk a short hop covers about 2 and a held jump about 3.5; at
// the fastest pace about 4 and 6.5

export type PatternItem = {
  // "high" pickups are only reached by holding the jump; "road" hazards are
  // what lies on the ground, "setback" the red tiles standing on it
  type: "pickup" | "high" | "road" | "setback";
  // From the start of the pattern to the middle of the item
  at: number;
};

export interface Pattern {
  items: PatternItem[];
  // Shows up once the run is at least this hard, from 0 to 1
  minDifficulty: number;
  // How often it comes up compared with the others
  weight: number;
  // Too wide to clear at a very slow pace, like walking up a hill
  needsSpeed?: boolean;
}

// Room for a landing and another jump, even at the fastest pace
const twoJumps = 6;

export const PATTERNS: Pattern[] = [
  // One thing at a time
  { items: [{ type: "pickup", at: 1 }], minDifficulty: 0, weight: 5 },
  { items: [{ type: "road", at: 1 }], minDifficulty: 0, weight: 3 },
  {
    items: [{ type: "setback", at: 1 }],
    minDifficulty: 0,
    weight: 3,
    needsSpeed: true,
  },
  // Hold the jump
  { items: [{ type: "high", at: 1 }], minDifficulty: 0.15, weight: 3 },
  // A reward for a well-timed jump
  {
    items: [{ type: "road", at: 1 }, { type: "pickup", at: 1.3 }],
    minDifficulty: 0.25,
    weight: 3,
  },
  // Two jumps in a row
  {
    items: [{ type: "road", at: 1 }, { type: "road", at: 1 + twoJumps }],
    minDifficulty: 0.35,
    weight: 2,
  },
  {
    items: [{ type: "pickup", at: 1 }, { type: "setback", at: 1.5 + twoJumps }],
    minDifficulty: 0.45,
    weight: 2,
    needsSpeed: true,
  },
  // Side by side: a short hop lands in the second one
  {
    items: [{ type: "road", at: 1 }, { type: "road", at: 2.2 }],
    minDifficulty: 0.5,
    weight: 3,
    needsSpeed: true,
  },
  {
    items: [
      { type: "road", at: 1 },
      { type: "high", at: 1.6 },
      { type: "road", at: 2.2 },
    ],
    minDifficulty: 0.65,
    weight: 2,
    needsSpeed: true,
  },
  {
    items: [
      { type: "road", at: 1 },
      { type: "pickup", at: 1 + twoJumps },
      { type: "road", at: 1 + twoJumps * 2 },
    ],
    minDifficulty: 0.75,
    weight: 2,
  },
];

const isGood = ({ items }: Pattern) =>
  items.every(({ type }) => type === "pickup" || type === "high");

// isTurbo leaves out everything that costs energy
export function pickPattern(
  difficulty: number,
  isSlow: boolean,
  isTurbo: boolean,
): Pattern {
  const options = PATTERNS.filter((pattern) =>
    pattern.minDifficulty <= difficulty &&
    !(isSlow && pattern.needsSpeed) && !(isTurbo && !isGood(pattern))
  );
  const total = options.reduce((sum, { weight }) => sum + weight, 0);
  let roll = Math.random() * total;
  return options.find(({ weight }) => (roll -= weight) < 0) ?? options[0];
}

export function getPatternLength({ items }: Pattern) {
  return Math.max(...items.map(({ at }) => at)) + 1;
}
