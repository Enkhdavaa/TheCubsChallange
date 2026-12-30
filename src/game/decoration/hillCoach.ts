import { OUTFITS } from "../characters/main/outfits.ts";
import { COACHES } from "../club.ts";
import { course, Stretch } from "../course.ts";
import { effort } from "../effort.ts";
import { runState } from "../runState.ts";
import { CoachProfile, CoachSpot, createFinishSpot } from "./coach.ts";

// Helps over the hills of a trail run: before each climb, at the top and on
// the way down

// World units past the sign of a hill
const unitsPastSign = 3;
// Hills with a sign, see HillSigns
const smallestGrade = 0.03;
// Where a steady pace costs too much energy
const steepGrade = 0.08;
// Below this, only walking gets them to the top without a stop
const lowEnergy = 25;

// Easing off is enough for whoever has energy left, and quicker than walking
function getSteepText() {
  if (effort.zone === "walk") {
    return "Walking is smart here!";
  }
  if (effort.energy < lowEnergy) {
    return "Steep! Walk this one!";
  }
  return effort.zone === "easy" ? "Steep! Keep it easy." : "Steep! Ease off!";
}

function createClimbSpots(
  climb: Stretch,
  isLast: boolean,
  isDownNext: boolean,
): CoachSpot[] {
  const isSteep = climb.grade >= steepGrade;
  let exhaustionsBefore = 0;
  const bottom: CoachSpot = {
    units: climb.startUnits + unitsPastSign,
    getPose: () => {
      if (runState.getDistanceUnits() < climb.startUnits) {
        exhaustionsBefore = effort.exhaustions;
      }
      return isSteep ? "calm" : "signal";
    },
    getText: () =>
      isSteep
        ? getSteepText()
        : isLast
        ? "Last climb!"
        : "Short steps, same effort!",
  };
  const isOutOfBreath = () => effort.exhaustions > exhaustionsBefore;
  const top: CoachSpot = {
    units: climb.endUnits,
    getPose: () => isOutOfBreath() ? "calm" : "cheer",
    getText: () =>
      isOutOfBreath() ? "Ease off sooner next time!" : "Nice climbing!",
  };
  // Going straight down again, the next spot is already there
  return isDownNext ? [bottom] : [bottom, top];
}

function createHillSpots(): CoachSpot[] {
  const { stretches } = course;
  const climbs = stretches.filter(({ grade }) => grade >= smallestGrade);
  return stretches.flatMap((stretch, i): CoachSpot[] => {
    if (stretch.grade >= smallestGrade) {
      const isDownNext = (stretches[i + 1]?.grade ?? 0) <= -smallestGrade;
      return createClimbSpots(
        stretch,
        stretch === climbs[climbs.length - 1],
        isDownNext,
      );
    }
    return stretch.grade > -smallestGrade ? [] : [{
      units: stretch.startUnits + unitsPastSign,
      getPose: () => "calm",
      getText: () => "Relax, quick feet!",
    }];
  });
}

export const HILL_COACH: CoachProfile = {
  name: COACHES.hills,
  standsOn: "rock",
  outfit: {
    ...OUTFITS[0],
    isHiker: true,
    shirt: "#e8590c",
    shirtLight: "#ff8c42",
    shirtShade: "#a83e06",
    shorts: "#495057",
    shortsShade: "#343a40",
    shoe: "#7a4a22",
    shoeShade: "#553419",
    headwear: {
      rows: ["bbbbbbbbbbbb", "wwwwwwwwwwww"],
      palette: { b: "#1864ab", w: "#ffffff" },
      x: 0,
      y: 2,
    },
  },
  createSpots: () =>
    course.stretches.length === 0 ? [] : [
      {
        units: 8,
        getPose: () => "idle",
        getText: () => "Hi, Cubs! Effort, not pace.",
      },
      ...createHillSpots(),
      createFinishSpot(course.goalUnits),
    ],
};
