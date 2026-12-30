import { OUTFITS } from "../characters/main/outfits.ts";
import { COACHES } from "../club.ts";
import { course } from "../course.ts";
import { intervals } from "../intervals.ts";
import { CoachProfile, CoachSpot, createFinishSpot } from "./coach.ts";

// Calls the repeats of an interval run where they start and end

// World units past the sign, so there's time to see and hear the coach
const unitsPastSign = 5;

function getEndText(index: number) {
  const result = intervals.getResults()[index];
  if (result === "current") {
    return "Keep going!";
  }
  if (result === "missed") {
    return "Sooner next time!";
  }
  return index === course.repeats.length - 1 ? "Great work!" : "And chill!";
}

function createRepeatSpots(index: number): CoachSpot[] {
  const { startUnits, endUnits } = course.repeats[index];
  const isAhead = () => intervals.getResults()[index] === "ahead";
  const isLast = index === course.repeats.length - 1;
  return [
    {
      units: startUnits + unitsPastSign,
      getPose: () => isAhead() ? "signal" : "cheer",
      getText: () => !isAhead() ? "TURBO!" : isLast ? "Last one!" : "Ready?",
    },
    {
      units: endUnits + unitsPastSign,
      getPose: () => "calm",
      getText: () => getEndText(index),
    },
  ];
}

export const INTERVAL_COACH: CoachProfile = {
  name: COACHES.intervals,
  standsOn: "wood",
  outfit: {
    ...OUTFITS[0],
    isCoach: true,
    shirt: "#ffd43b",
    shirtLight: "#ffe98a",
    shirtShade: "#d9a406",
    shorts: "#26324a",
    shortsShade: "#18202f",
    shoe: "#f8f9fa",
    shoeShade: "#adb5bd",
    headwear: {
      rows: [
        "..ggggggg....",
        ".ggggggggg...",
        ".ggggwwggg...",
        ".gggggggggggg",
        ".dddddddddddd",
      ],
      palette: { g: "#12805f", d: "#0b5a43", w: "#ffffff" },
      x: 0,
      y: -2,
    },
  },
  createSpots: () =>
    course.repeats.length === 0 ? [] : [
      { units: 8, getPose: () => "idle", getText: () => "Hi, Cubs!" },
      ...course.repeats.flatMap((_, index) => createRepeatSpots(index)),
      createFinishSpot(course.goalUnits),
    ],
};
