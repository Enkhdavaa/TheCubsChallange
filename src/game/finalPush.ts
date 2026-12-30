import { course } from "./course.ts";
import { effort } from "./effort.ts";
import { PaceZone } from "./pace.ts";
import { runState } from "./runState.ts";

// Runs that stay easy until the last part and speed up there

// Share of each part to run at the right pace; there's time to react
const easyShare = 0.7;
const pushShare = 0.6;
// Seconds of warning before the push starts
const warningSeconds = 1.8;
// Steady first; a sprint for this many world units, with enough energy left
const sprintUnits = 26;
const sprintEnergy = 0.7;
// Going fast before that, ease off below this share of energy
const easeOffEnergy = 0.4;

type PushEvent = "ready" | "push";

const isEasy = (zone: PaceZone) => zone === "walk" || zone === "easy";

class FinalPush {
  // World units run at the right pace before and during the push
  private easyUnits = 0;
  private pushedUnits = 0;
  private lastUnits = 0;
  private isWarned = false;
  private isStarted = false;
  private listener: (event: PushEvent) => void = () => {};

  public onEvent(listener: (event: PushEvent) => void) {
    this.listener = listener;
  }

  public reset() {
    this.easyUnits = 0;
    this.pushedUnits = 0;
    this.lastUnits = 0;
    this.isWarned = false;
    this.isStarted = false;
  }

  // Call every frame while running
  public update(worldSpeed: number) {
    const { pushUnits } = course;
    if (pushUnits === null) {
      return;
    }
    const units = runState.getDistanceUnits();
    const moved = units - this.lastUnits;
    this.lastUnits = units;

    if (this.isStarted) {
      this.pushedUnits += isEasy(effort.zone) ? 0 : moved;
      return;
    }
    this.easyUnits += isEasy(effort.zone) ? moved : 0;
    if (units >= pushUnits) {
      this.isStarted = true;
      this.listener("push");
    } else if (
      !this.isWarned && pushUnits - units < worldSpeed * warningSeconds
    ) {
      this.isWarned = true;
      this.listener("ready");
    }
  }

  public isPushing() {
    return this.isStarted;
  }

  public wasEasyBefore() {
    return this.easyUnits >= (course.pushUnits ?? 0) * easyShare;
  }

  public wasStrongFinish() {
    const length = course.goalUnits - (course.pushUnits ?? 0);
    return this.pushedUnits >= length * pushShare;
  }

  // The pace to go for now; null when the current one is fine
  public getSuggestedZone(): PaceZone | null {
    if (course.pushUnits === null || effort.isExhausted) {
      return null;
    }
    if (!this.isStarted) {
      return isEasy(effort.zone) ? null : "easy";
    }
    if (isEasy(effort.zone)) {
      return "steady";
    }
    const energy = effort.getEnergyShare();
    const isSprint = runState.getRemainingUnits() < sprintUnits;
    if (effort.zone === "steady") {
      return isSprint && energy > sprintEnergy ? "fast" : null;
    }
    return !isSprint && energy < easeOffEnergy ? "steady" : null;
  }
}

export const finalPush = new FinalPush();
