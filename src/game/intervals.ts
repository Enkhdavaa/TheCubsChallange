import { course } from "./course.ts";
import { effort } from "./effort.ts";
import { getDeltaTime } from "./helper/frameCallback.ts";
import { Level } from "./levels.ts";
import { PaceZone } from "./pace.ts";
import { runState } from "./runState.ts";

// Keeps track of the Turbo repeats on interval runs: which one is up, how
// much of each was really run in Turbo, and what to do right now

// Share of a repeat to run in Turbo for it to count; there's time to react
export const TURBO_SHARE = 0.7;
// The countdown to a repeat: from 3, this many seconds per count
const countFrom = 3;
const countSeconds = 0.65;
// Seconds at the wrong pace before saying so
const reactionSeconds = 0.6;
// Seconds it takes to read a short explanation
const readingSeconds = 1.6;
// Seconds the first cue of the run stays up
const welcomeSeconds = 3;
// Seconds the result of a repeat stays up
const resultSeconds = 1.8;

export type RepeatResult = "done" | "missed" | "current" | "ahead";
export type IntervalEvent =
  | "count"
  | "turbo"
  | "done"
  | "missed"
  | "cooldown"
  // Not in Turbo during a repeat, or in Turbo outside of one
  | "late"
  | "early";

// What to show in the middle of the screen
export interface Cue {
  kind:
    | "welcome"
    | "count"
    | "turbo"
    | "late"
    | "early"
    | "done"
    | "missed"
    | "last";
  text: string;
}

// Repeats to run in Turbo for the star: one may go wrong
export function getRepeatsForStar(level: Level) {
  return (level.intervals?.repeats ?? 1) - 1;
}

class Intervals {
  // World units run in Turbo in each repeat
  private turboUnits: number[] = [];
  // The repeat being run or, between two, the next one
  private index = 0;
  private isRepeating = false;
  // 3, 2, 1, or null when no repeat is about to start
  private count: number | null = null;
  private secondsToTurbo = Infinity;
  private secondsAtWrongPace = 0;
  private resultTimeLeft = 0;
  private lastUnits = 0;
  private listener: (event: IntervalEvent) => void = () => {};

  public onEvent(listener: (event: IntervalEvent) => void) {
    this.listener = listener;
  }

  public reset() {
    this.turboUnits = course.repeats.map(() => 0);
    this.index = 0;
    this.isRepeating = false;
    this.count = null;
    this.secondsToTurbo = Infinity;
    this.secondsAtWrongPace = 0;
    this.resultTimeLeft = 0;
    this.lastUnits = 0;
  }

  // Call every frame while running
  public update(worldSpeed: number) {
    if (course.repeats.length === 0) {
      return;
    }
    const units = runState.getDistanceUnits();
    const moved = units - this.lastUnits;
    this.lastUnits = units;
    this.resultTimeLeft -= getDeltaTime();

    const repeat = course.repeats[this.index];
    if (this.isRepeating) {
      if (effort.zone === "fast") {
        this.turboUnits[this.index] += moved;
      }
      if (units >= repeat.endUnits) {
        this.finishRepeat();
      }
    } else if (repeat && units >= repeat.startUnits) {
      this.isRepeating = true;
      this.count = null;
      this.secondsAtWrongPace = 0;
      this.listener("turbo");
    } else if (repeat && worldSpeed > 0) {
      this.secondsToTurbo = (repeat.startUnits - units) / worldSpeed;
      this.countDown(this.secondsToTurbo);
    }
    this.checkPace();
  }

  // Turbo at the right moment
  public isOnFire() {
    return this.isRepeating && effort.zone === "fast";
  }

  // Getting their breath back between two repeats
  public isResting() {
    return this.index > 0 && !this.isRepeating && effort.zone !== "fast";
  }

  // A repeat is on or about to start: no time to read anything else
  public isBusy() {
    return this.isRepeating ||
      this.secondsToTurbo < countFrom * countSeconds + readingSeconds;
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
      return `Turbo ${this.index + 1} of ${length}`;
    }
    return this.index === 0
      ? "Warm-up"
      : this.index === length
      ? "Cool-down"
      : "Chill";
  }

  // Share of the current repeat run in Turbo so far; null outside of one
  public getTurboShare() {
    return this.isRepeating ? this.getShare(this.index) : null;
  }

  public getCue(): Cue | null {
    if (course.repeats.length === 0 || effort.isExhausted) {
      return null;
    }
    const isWrong = this.secondsAtWrongPace >= reactionSeconds;
    if (this.isRepeating) {
      return isWrong
        ? { kind: "late", text: "Turbo now!" }
        : { kind: "turbo", text: "Turbo!" };
    }
    if (this.count !== null) {
      return { kind: "count", text: String(this.count) };
    }
    if (isWrong) {
      return { kind: "early", text: "Chill!" };
    }
    if (this.resultTimeLeft > 0) {
      const last = this.index - 1;
      return this.isDone(last)
        ? {
          kind: "done",
          text: `Turbo ${last + 1} of ${course.repeats.length} done!`,
        }
        : { kind: "missed", text: "Missed: hit Turbo sooner" };
    }
    if (this.index === course.repeats.length - 1) {
      return { kind: "last", text: "Last one: all you have left!" };
    }
    return runState.getElapsed() < welcomeSeconds
      ? { kind: "welcome", text: "Warm up first!" }
      : null;
  }

  // The pace to go for now; null when the current one is fine
  public getSuggestedZone(): PaceZone | null {
    if (course.repeats.length === 0 || effort.isExhausted) {
      return null;
    }
    if (this.isRepeating) {
      return effort.zone === "fast" ? null : "fast";
    }
    // Going just before the whistle is fine
    return effort.zone === "fast" && this.count === null ? "easy" : null;
  }

  private countDown(secondsLeft: number) {
    const count = Math.ceil(secondsLeft / countSeconds);
    if (count >= 1 && count <= countFrom && count < (this.count ?? Infinity)) {
      this.count = count;
      this.listener("count");
    }
  }

  private finishRepeat() {
    const isDone = this.isDone(this.index);
    this.isRepeating = false;
    this.secondsAtWrongPace = 0;
    this.resultTimeLeft = resultSeconds;
    this.index++;
    this.secondsToTurbo = Infinity;
    this.listener(isDone ? "done" : "missed");
    if (this.index === course.repeats.length) {
      this.listener("cooldown");
    }
  }

  // Speaks up once each time the pace has been wrong for a moment
  private checkPace() {
    if (this.getSuggestedZone() === null) {
      this.secondsAtWrongPace = 0;
      return;
    }
    const before = this.secondsAtWrongPace;
    this.secondsAtWrongPace += getDeltaTime();
    if (
      before < reactionSeconds && this.secondsAtWrongPace >= reactionSeconds
    ) {
      this.listener(this.isRepeating ? "late" : "early");
    }
  }

  private getShare(index: number) {
    const { startUnits, endUnits } = course.repeats[index];
    return this.turboUnits[index] / (endUnits - startUnits);
  }

  private isDone(index: number) {
    return this.getShare(index) >= TURBO_SHARE;
  }
}

export const intervals = new Intervals();
