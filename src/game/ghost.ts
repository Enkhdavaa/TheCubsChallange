import { createRunnerFlipBook } from "./characters/main/runnerFlipBook.ts";
import { course, getHillSpeedFactor } from "./course.ts";
import { readItem, writeItem } from "./helper/storage.ts";
import { isRace } from "./levels.ts";
import { getWorldSpeed } from "./pace.ts";
import { getCharacterPosition } from "./positions.ts";
import { runState } from "./runState.ts";

// A see-through runner repeating the fastest run on this course, to race
// against. A run is stored as the distance covered every half second
const storageKey = (levelId: string) => `cubs-run:ghost:${levelId}`;
const sampleSeconds = 0.5;
const opacity = 0.4;
// Behind the runner and the items
const z = -0.2;
// Slower than halfway between walking and easy looks like walking
const walkBelow = (getWorldSpeed("walk") + getWorldSpeed("easy")) / 2;

interface GhostRun {
  // Seconds of play to the finish
  seconds: number;
  // World units covered at 0, 0.5, 1 ... seconds
  distances: number[];
  // The course length it was run on, in case that ever changes
  goalUnits: number;
}

function loadGhost(levelId: string): GhostRun | null {
  try {
    const run = JSON.parse(readItem(storageKey(levelId)) ?? "null");
    const isUsable = Array.isArray(run?.distances) &&
      Number.isFinite(run.seconds) && run.goalUnits === course.goalUnits;
    return isUsable ? run : null;
  } catch {
    return null;
  }
}

export class Ghost {
  private run: GhostRun | null = null;
  private recorded: number[] = [];
  private flipBooks = {
    idle: createRunnerFlipBook("idle", 1.6),
    walk: createRunnerFlipBook("walk", 0.8),
    run: createRunnerFlipBook("run", 0.65),
  };
  private shown: keyof Ghost["flipBooks"] | null = null;

  constructor() {
    Object.values(this.flipBooks).forEach((flipBook) => {
      flipBook.setOpacity(opacity);
    });
  }

  // Loads the ghost of the course about to be run. Only where being quick is
  // the point
  public start() {
    this.run = isRace(course.level) ? loadGhost(course.level.id) : null;
    this.recorded = [];
    this.show(null);
  }

  // This run so far, or all of it once finished
  public getRecording() {
    return this.recorded.map((units) => Math.round(units * 10) / 10);
  }

  public hide() {
    this.show(null);
  }

  // Keeps this run as the new ghost if it was faster
  public finish() {
    this.hide();
    if (!isRace(course.level)) {
      return;
    }
    const seconds = runState.getElapsed();
    if (!this.run || seconds < this.run.seconds) {
      const run: GhostRun = {
        seconds,
        distances: this.getRecording(),
        goalUnits: course.goalUnits,
      };
      writeItem(storageKey(course.level.id), JSON.stringify(run));
    }
  }

  public update() {
    if (runState.phase !== "running") {
      return;
    }
    this.record();
    if (!this.run) {
      return;
    }

    const elapsed = runState.getElapsed();
    const distance = this.getDistanceAt(elapsed);
    const speed = (this.getDistanceAt(elapsed + 0.1) - distance) / 0.1;
    const effortSpeed = speed / getHillSpeedFactor(course.getGrade(distance));
    this.show(
      speed < 0.5 ? "idle" : effortSpeed < walkBelow ? "walk" : "run",
    );
    const flipBook = this.flipBooks[this.shown!];
    const { x, y } = getCharacterPosition();
    flipBook.setPosition(x + distance - runState.getDistanceUnits(), y, z);
    flipBook.update();
  }

  // 0 at the start, 1 at the finish line; null without a ghost
  public getProgress() {
    return this.run
      ? this.getDistanceAt(runState.getElapsed()) / course.goalUnits
      : null;
  }

  // Seconds of play the runner is behind the ghost; negative is ahead
  public getSecondsBehind() {
    return this.run
      ? runState.getElapsed() - this.getTimeAt(runState.getDistanceUnits())
      : null;
  }

  private record() {
    while (this.recorded.length * sampleSeconds <= runState.getElapsed()) {
      this.recorded.push(runState.getDistanceUnits());
    }
  }

  private getDistanceAt(seconds: number) {
    const { distances, seconds: total, goalUnits } = this.run!;
    if (seconds >= total) {
      return goalUnits;
    }
    const index = Math.floor(seconds / sampleSeconds);
    const from = distances[index] ?? goalUnits;
    const isLast = index + 1 >= distances.length;
    const to = isLast ? goalUnits : distances[index + 1];
    const duration = isLast ? total - index * sampleSeconds : sampleSeconds;
    return from + (to - from) * ((seconds - index * sampleSeconds) / duration);
  }

  private getTimeAt(units: number) {
    const { distances, seconds: total, goalUnits } = this.run!;
    const next = distances.findIndex((distance) => distance >= units);
    if (next === 0) {
      return 0;
    }
    const index = (next < 0 ? distances.length : next) - 1;
    const from = distances[index];
    const to = next < 0 ? goalUnits : distances[next];
    const duration = next < 0 ? total - index * sampleSeconds : sampleSeconds;
    const share = to > from ? (units - from) / (to - from) : 0;
    return index * sampleSeconds + duration * share;
  }

  private show(name: keyof Ghost["flipBooks"] | null) {
    if (name === this.shown) {
      return;
    }
    if (this.shown) {
      this.flipBooks[this.shown].hide();
    }
    this.shown = name;
    if (name) {
      this.flipBooks[name].show();
    }
  }
}
