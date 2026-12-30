import { SpriteSelector } from "../../animation/spriteSelector.ts";
import * as THREE from "three";
import { addResizeCallback } from "../../helper/resizeCallback.ts";
import { getCharacterPosition } from "../../positions.ts";
import { getWorldSpeed, PaceZone } from "../../pace.ts";

import { STEP_FRAMES } from "./runnerArt.ts";
import { createRunnerFlipBook } from "./runnerFlipBook.ts";

const idle = createRunnerFlipBook("idle", 1.6);
const walk = createRunnerFlipBook("walk", 0.8);
const run = createRunnerFlipBook("run", 0.7);
// Its frames follow the height of the jump, not time
const jump = createRunnerFlipBook("jump", 1);
const tired = createRunnerFlipBook("tired", 0.95);
const breathless = createRunnerFlipBook("breathless", 0.7);
const cheer = createRunnerFlipBook("cheer", 0.6);

// Animation selector
const spriteSelector = new SpriteSelector(
  new Map([
    ["idle", idle],
    ["walk", walk],
    ["run", run],
    ["jump", jump],
    ["tired", tired],
    ["breathless", breathless],
    ["cheer", cheer],
  ]),
  "idle",
);

export type RunnerAction = "step" | "jump" | "land";

// Seconds per stride cycle at each pace
const strideDurations: Record<PaceZone, number> = {
  walk: 0.8,
  easy: 0.7,
  steady: 0.58,
  fast: 0.48,
};

const pickupTint = 0xc8ffc0;
const hitTint = 0xff9c9c;

class MainCharacter {
  private spriteSelector: SpriteSelector;
  private isMoving = false;
  private isWaiting = false;
  private isTired = false;
  // Out of breath: standing still until ready to walk
  private isCatchingBreath = false;
  private zone: PaceZone = "easy";
  // Below 1 uphill, above 1 downhill
  private hillFactor = 1;
  private actionListeners: ((action: RunnerAction) => void)[] = [];

  constructor() {
    this.spriteSelector = spriteSelector;
    [run, walk, tired].forEach((stride) => {
      stride.onFrame = (frame) => {
        if (this.isMoving && STEP_FRAMES.includes(frame)) {
          this.notify("step");
        }
      };
    });
    this.spriteSelector.onTakeOff = () => this.notify("jump");
    this.spriteSelector.onLand = () => this.notify("land");
    addResizeCallback(() => this.setPosition(getCharacterPosition()));
  }

  public getPosition() {
    return this.spriteSelector.getPosition();
  }

  public setPosition(position: THREE.Vector3) {
    this.spriteSelector.setPosition(position);
  }

  public getBoundingBox() {
    return this.spriteSelector.getPlayerBox();
  }

  public start(zone: PaceZone) {
    this.isMoving = true;
    this.isWaiting = false;
    this.isCatchingBreath = false;
    this.hillFactor = 1;
    this.setPace(zone);
  }

  // Arms up at the finish line
  public celebrate() {
    this.isMoving = false;
    spriteSelector.selectAnimation("cheer");
  }

  public stop() {
    this.isMoving = false;
    this.idle();
  }

  // Hears every footstep, take-off and landing
  public onAction(listener: (action: RunnerAction) => void) {
    this.actionListeners.push(listener);
  }

  private notify(action: RunnerAction) {
    this.actionListeners.forEach((listener) => listener(action));
  }

  // Stands still at a red light, then carries on at the same pace
  public setWaiting(isWaiting: boolean) {
    if (isWaiting === this.isWaiting) {
      return;
    }
    this.isWaiting = isWaiting;
    if (isWaiting) {
      this.idle();
    } else {
      this.setPace(this.zone, this.isTired, this.isCatchingBreath);
    }
  }

  public setHillFactor(factor: number) {
    this.hillFactor = factor;
  }

  public getHillFactor() {
    return this.hillFactor;
  }

  // Out of breath, the runner stops, then walks bent over
  public setPace(zone: PaceZone, isTired = false, isCatchingBreath = false) {
    this.zone = zone;
    this.isTired = isTired;
    this.isCatchingBreath = isCatchingBreath;
    if (!this.isMoving || this.isWaiting) {
      return;
    }

    if (isCatchingBreath) {
      spriteSelector.selectAnimation("breathless");
    } else if (isTired) {
      spriteSelector.selectAnimation("tired");
    } else if (zone === "walk") {
      walk.setDuration(strideDurations.walk);
      this.walk();
    } else {
      run.setDuration(strideDurations[zone]);
      this.run();
    }
  }

  // Hold on for a higher, longer jump
  public pressJump() {
    if (!this.isCatchingBreath) {
      spriteSelector.pressJump();
    }
  }

  public releaseJump() {
    spriteSelector.releaseJump();
  }

  public run() {
    spriteSelector.selectAnimation("run");
  }
  public walk() {
    spriteSelector.selectAnimation("walk");
  }

  public idle() {
    spriteSelector.selectAnimation("idle");
  }

  public getWorldSpeed() {
    if (!this.isMoving || this.isWaiting || this.isCatchingBreath) {
      return 0;
    }
    return getWorldSpeed(this.zone) * this.hillFactor;
  }

  public flashPickup() {
    this.spriteSelector.flash(pickupTint);
  }

  public flashHit() {
    this.spriteSelector.flash(hitTint);
  }
}

export const mainCharacter = new MainCharacter();
