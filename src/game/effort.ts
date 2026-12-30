import { course } from "./course.ts";
import { PaceZone } from "./pace.ts";

const maxEnergy = 100;
// After running out, the runner walks until energy is back to this
const recoveredEnergy = 50;
// Seconds standing still, hands on knees, after running out
const catchBreathSeconds = 3;
// Energy per second while standing at a red light
const restingEnergy = 20;

// Holding one running pace builds a rhythm, and a rhythm saves energy
const rhythmSeconds = 8;
const rhythmEnergy = 4;
// What's left of the rhythm after changing pace or hitting a setback
const rhythmKept = 0.5;

export type EffortEvent =
  | "zone"
  | "exhausted"
  | "walking"
  | "recovered"
  | "boost"
  | "drain"
  | "rhythm";
type EffortListener = (event: EffortEvent) => void;

function emptyZoneSeconds(): Record<PaceZone, number> {
  return { walk: 0, easy: 0, steady: 0, fast: 0 };
}

// The pace the runner picked and the energy it costs
class Effort {
  public zone: PaceZone = "easy";
  public energy = maxEnergy;
  public isExhausted = false;
  public exhaustions = 0;
  // Standing still to catch their breath, before walking on
  public isCatchingBreath = false;
  // 0 to 1; full after holding one running pace for a while
  public rhythm = 0;
  // Seconds of play spent in full rhythm this run
  public secondsInRhythm = 0;
  // Seconds of play spent at each pace this run, and waiting at lights
  public zoneSeconds = emptyZoneSeconds();
  public waitingSeconds = 0;

  private breathTimeLeft = 0;
  private listeners: EffortListener[] = [];

  public reset() {
    this.zone = "easy";
    this.energy = maxEnergy;
    this.isExhausted = false;
    this.exhaustions = 0;
    this.isCatchingBreath = false;
    this.rhythm = 0;
    this.secondsInRhythm = 0;
    this.zoneSeconds = emptyZoneSeconds();
    this.waitingSeconds = 0;
    this.notify("zone");
  }

  public selectZone(zone: PaceZone) {
    // Out of breath means walking until recovered
    if (this.isExhausted || zone === this.zone) {
      return;
    }
    this.zone = zone;
    this.rhythm *= rhythmKept;
    this.notify("zone");
  }

  // +1 is one pace faster, -1 one pace slower
  public shiftZone(steps: number) {
    const { paceOrder } = course;
    const index = paceOrder.indexOf(this.zone) + steps;
    const clamped = Math.max(0, Math.min(paceOrder.length - 1, index));
    this.selectZone(paceOrder[clamped]);
  }

  // hillEnergy is the extra cost of climbing (or gain going down)
  public update(deltaTime: number, isWaiting: boolean, hillEnergy: number) {
    if (isWaiting) {
      this.waitingSeconds += deltaTime;
      this.setEnergy(this.energy + restingEnergy * deltaTime);
      return;
    }

    if (this.isCatchingBreath) {
      this.breathTimeLeft -= deltaTime;
      if (this.breathTimeLeft <= 0) {
        this.isCatchingBreath = false;
        this.notify("walking");
      }
      return;
    }

    this.zoneSeconds[this.zone] += deltaTime;
    this.updateRhythm(deltaTime);
    const perSecond = course.paceZones[this.zone].energyPerSecond + hillEnergy +
      this.rhythm * rhythmEnergy;
    this.setEnergy(this.energy + perSecond * deltaTime);
  }

  public gainEnergy(amount: number) {
    this.notify("boost");
    this.setEnergy(this.energy + amount);
  }

  public loseEnergy(amount: number) {
    this.rhythm *= rhythmKept;
    this.notify("drain");
    this.setEnergy(this.energy - amount);
  }

  public isInRhythm() {
    return this.rhythm === 1;
  }

  // 0 when empty, 1 when full
  public getEnergyShare() {
    return this.energy / maxEnergy;
  }

  public onChange(listener: EffortListener) {
    this.listeners.push(listener);
  }

  // Walking is a break, so it doesn't build a rhythm. Intervals are about
  // changing pace, the opposite of one
  private updateRhythm(deltaTime: number) {
    if (this.zone === "walk" || course.level.intervals) {
      return;
    }
    if (this.isInRhythm()) {
      this.secondsInRhythm += deltaTime;
      return;
    }
    this.rhythm = Math.min(1, this.rhythm + deltaTime / rhythmSeconds);
    if (this.isInRhythm()) {
      this.notify("rhythm");
    }
  }

  private setEnergy(energy: number) {
    this.energy = Math.max(0, Math.min(maxEnergy, energy));

    if (!this.isExhausted && this.energy === 0) {
      this.isExhausted = true;
      this.exhaustions++;
      this.zone = "walk";
      this.isCatchingBreath = true;
      this.breathTimeLeft = catchBreathSeconds;
      this.rhythm = 0;
      this.notify("exhausted");
    } else if (this.isExhausted && this.energy >= recoveredEnergy) {
      // Start again gently rather than at the pace that ran out
      this.isExhausted = false;
      this.zone = "easy";
      this.notify("recovered");
    }
  }

  private notify(event: EffortEvent) {
    this.listeners.forEach((listener) => listener(event));
  }
}

export const effort = new Effort();
