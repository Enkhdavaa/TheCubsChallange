import { course } from "./course.ts";
import { effort } from "./effort.ts";
import { Level } from "./levels.ts";
import { PaceZone } from "./pace.ts";
import { runState } from "./runState.ts";

// Keeps track of the fast repeats on interval runs: which one is up, how
// many were really run fast, and what to do next

// Share of a repeat to run fast for it to count; there's time to react
const fastShare = 0.7;
// Seconds of warning before a repeat starts
const warningSeconds = 1.8;
// Walk the rest below this share of energy, jog it above
const walkBelowEnergy = 0.6;

export type RepeatResult = "done" | "missed" | "current" | "ahead";
type IntervalEvent = "ready" | "fast" | "done" | "missed" | "cooldown";

// Repeats to run fast for the star: one may go wrong
export function getRepeatsForStar(level: Level) {
  return (level.intervals?.repeats ?? 1) - 1;
}

class Intervals {
  // World units run fast in each repeat
  private fastUnits: number[] = [];
  // The repeat being run or, between two, the next one
  private index = 0;
  private isRepeating = false;
  private isWarned = false;
  private lastUnits = 0;
  private listener: (event: IntervalEvent) => void = () => {};

  public onEvent(listener: (event: IntervalEvent) => void) {
    this.listener = listener;
  }

  public reset() {
    this.fastUnits = course.repeats.map(() => 0);
    this.index = 0;
    this.isRepeating = false;
    this.isWarned = false;
    this.lastUnits = 0;
  }

  // Call after the runner has moved
  public update(worldSpeed: number) {
    const units = runState.getDistanceUnits();
    const moved = units - this.lastUnits;
    this.lastUnits = units;
    const repeat = course.repeats[this.index];
    if (!repeat) {
      return;
    }

    if (this.isRepeating) {
      if (effort.zone === "fast") {
        this.fastUnits[this.index] += moved;
      }
      if (units >= repeat.endUnits) {
        const event = this.isDone(this.index) ? "done" : "missed";
        this.isRepeating = false;
        this.isWarned = false;
        this.index++;
        this.listener(event);
        if (this.index === course.repeats.length) {
          this.listener("cooldown");
        }
      }
    } else if (units >= repeat.startUnits) {
      this.isRepeating = true;
      this.listener("fast");
    } else if (
      !this.isWarned && repeat.startUnits - units < worldSpeed * warningSeconds
    ) {
      this.isWarned = true;
      this.listener("ready");
    }
  }

  // Counting from 1
  public getNumber() {
    return this.index + 1;
  }

  public countDone() {
    return course.repeats.filter((_, i) => this.isDone(i)).length;
  }

  public getResults(): RepeatResult[] {
    return course.repeats.map((_, i) =>
      i < this.index
        ? this.isDone(i) ? "done" : "missed"
        : i === this.index && this.isRepeating
        ? "current"
        : "ahead"
    );
  }

  public getLabel() {
    const { length } = course.repeats;
    if (this.isRepeating) {
      return `Fast ${this.getNumber()} of ${length}`;
    }
    return this.index === 0
      ? "Warm-up"
      : this.index === length
      ? "Cool-down"
      : "Rest";
  }

  // The pace to go for now; null when the current one is fine
  public getSuggestedZone(): PaceZone | null {
    if (course.repeats.length === 0 || effort.isExhausted) {
      return null;
    }
    if (this.isRepeating) {
      return effort.zone === "fast" ? null : "fast";
    }
    if (effort.zone === "walk" || effort.zone === "easy") {
      return null;
    }
    return effort.getEnergyShare() < walkBelowEnergy ? "walk" : "easy";
  }

  private isDone(index: number) {
    const { startUnits, endUnits } = course.repeats[index];
    return this.fastUnits[index] >= (endUnits - startUnits) * fastShare;
  }
}

export const intervals = new Intervals();
