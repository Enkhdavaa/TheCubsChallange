import { OUTFITS } from "./characters/main/outfits.ts";
import { effort } from "./effort.ts";
import { readItem, writeItem } from "./helper/storage.ts";
import { Level, LEVELS } from "./levels.ts";
import { formatDuration } from "./pace.ts";
import { loadBest } from "./personalBest.ts";

// Every run has three stars to earn. They don't have to come from the same
// attempt, and once earned they stay
type GoalId = "finish" | "breath" | "time";

export interface Goal {
  id: GoalId;
  label: string;
  // For the results, where all three share a line
  shortLabel: string;
}

const storageKey = (levelId: string) => `cubs-run:stars:${levelId}`;

export function getGoals(level: Level): Goal[] {
  const target = formatDuration(level.targetSeconds);
  return [
    { id: "finish", label: "Finish the run", shortLabel: "Finished" },
    {
      id: "breath",
      label: "Never run out of breath",
      shortLabel: "Never out of breath",
    },
    {
      id: "time",
      label: `Finish within ${target}`,
      shortLabel: `Within ${target}`,
    },
  ];
}

export function loadEarned(levelId: string): Set<string> {
  const earned = new Set(
    (readItem(storageKey(levelId)) ?? "").split(",").filter(Boolean),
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
  if (seconds <= level.targetSeconds) {
    met.add("time");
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
