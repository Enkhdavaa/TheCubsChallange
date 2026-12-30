import { OUTFITS } from "./characters/main/outfits.ts";
import { isChattingPace } from "./coach.ts";
import { effort } from "./effort.ts";
import { readItem, writeItem } from "./helper/storage.ts";
import { finalPush } from "./finalPush.ts";
import { getRepeatsForStar, intervals } from "./intervals.ts";
import { Level, LEVELS } from "./levels.ts";
import { formatDuration } from "./pace.ts";
import { loadBest } from "./personalBest.ts";

// Every run has three stars to earn. They don't have to come from the same
// attempt, and once earned they stay
type GoalId = "finish" | "breath" | "pace";

export interface Goal {
  id: GoalId;
  label: string;
  // For the results, where all three share a line
  shortLabel: string;
}

const storageKey = (levelId: string) => `cubs-run:stars:${levelId}`;

// The third star, about what the run is for
function describePaceGoal(level: Level) {
  if (level.intervals) {
    const count = getRepeatsForStar(level);
    return {
      label: `Run ${count} of ${level.intervals.repeats} repeats fast`,
      shortLabel: `${count} fast repeats`,
    };
  }
  if (level.pushKm) {
    const easyKm = level.distanceKm - level.pushKm;
    return {
      label: `Easy for ${easyKm} km, faster in the last`,
      shortLabel: "Strong finish",
    };
  }
  if (level.targetSeconds) {
    const target = formatDuration(level.targetSeconds);
    return { label: `Finish within ${target}`, shortLabel: `Within ${target}` };
  }
  return {
    label: "Chatting pace for most of the run",
    shortLabel: "Chatting pace",
  };
}

function meetsPaceGoal(level: Level, seconds: number) {
  if (level.intervals) {
    return intervals.countDone() >= getRepeatsForStar(level);
  }
  if (level.pushKm) {
    return finalPush.wasEasyBefore() && finalPush.wasStrongFinish();
  }
  return level.targetSeconds
    ? seconds <= level.targetSeconds
    : isChattingPace();
}

export function getGoals(level: Level): Goal[] {
  return [
    { id: "finish", label: "Finish the run", shortLabel: "Finished" },
    {
      id: "breath",
      label: "Never run out of breath",
      shortLabel: "Never out of breath",
    },
    { id: "pace", ...describePaceGoal(level) },
  ];
}

export function loadEarned(levelId: string): Set<string> {
  const earned = new Set(
    (readItem(storageKey(levelId)) ?? "").split(",").filter(Boolean)
      // What the third star was first stored as
      .map((id) => id === "time" ? "pace" : id),
  );
  // Runs finished before there were stars count too
  if (loadBest(levelId) !== null) {
    earned.add("finish");
  }
  return earned;
}

export function countStars() {
  return LEVELS.reduce((sum, { id }) => sum + loadEarned(id).size, 0);
}

export interface GoalResult {
  // Met in this run
  met: Set<string>;
  // Met for the first time
  newlyEarned: Set<string>;
  newOutfits: string[];
}

// Call before the best time is stored, which already counts as a finish
export function recordGoals(level: Level, seconds: number): GoalResult {
  const starsBefore = countStars();
  const earned = loadEarned(level.id);
  const met = new Set<string>(["finish"]);
  if (effort.exhaustions === 0) {
    met.add("breath");
  }
  if (meetsPaceGoal(level, seconds)) {
    met.add("pace");
  }

  const newlyEarned = new Set([...met].filter((id) => !earned.has(id)));
  writeItem(storageKey(level.id), [...earned, ...newlyEarned].join(","));

  const stars = starsBefore + newlyEarned.size;
  const newOutfits = OUTFITS
    .filter(({ starsNeeded }) =>
      starsNeeded > starsBefore && starsNeeded <= stars
    )
    .map(({ name }) => name);
  return { met, newlyEarned, newOutfits };
}
