import * as THREE from "three";
import { getCameraBounds } from "../camera.ts";
import { Outfit } from "../characters/main/outfits.ts";
import { RunnerAnimation } from "../characters/main/runnerArt.ts";
import { createRunnerFlipBook } from "../characters/main/runnerFlipBook.ts";
import { getCharacterPosition } from "../positions.ts";
import { runState } from "../runState.ts";
import { SETTINGS } from "../settings.ts";
import { boxTop, createNameBox, Speech } from "./nameBox.ts";

// A coach beside the track: stands at a few spots along the course, with
// something to say at each

export type CoachPose = Extract<
  RunnerAnimation,
  "idle" | "signal" | "calm" | "cheer"
>;

export interface CoachSpot {
  units: number;
  // Asked every frame, so both can react to how the run goes
  getPose: () => CoachPose;
  getText: () => string | null;
}

export interface CoachProfile {
  name: string;
  outfit: Outfit;
  standsOn: "wood" | "rock";
  // In order along the current course; none if it isn't their run
  createSpots: () => CoachSpot[];
}

// Next to the founder, who does the talking there, see founder.ts
const unitsPastFinish = 5.6;
export function createFinishSpot(goalUnits: number): CoachSpot {
  return {
    units: goalUnits + unitsPastFinish,
    getPose: () => "cheer",
    getText: () => null,
  };
}

const z = -0.45;
// Clear of the cap and a raised arm
const speechOffsetY = 1.75;

const poseSeconds: Record<CoachPose, number> = {
  idle: 1.6,
  signal: 0.6,
  calm: 0.8,
  cheer: 0.55,
};

export class Coach {
  private flipBooks: Record<
    CoachPose,
    ReturnType<typeof createRunnerFlipBook>
  >;
  private box: THREE.Sprite | null = null;
  private pose: CoachPose | null = null;
  private spots: CoachSpot[] = [];
  private speech: Speech | null = null;

  constructor(private profile: CoachProfile) {
    const create = (pose: CoachPose) =>
      createRunnerFlipBook(pose, poseSeconds[pose], profile.outfit, true);
    this.flipBooks = {
      idle: create("idle"),
      signal: create("signal"),
      calm: create("calm"),
      cheer: create("cheer"),
    };
  }

  public reset() {
    this.spots = this.profile.createSpots();
    if (this.spots.length > 0) {
      // Drawn the first time it's needed, when the font has loaded
      this.box ??= createNameBox(this.profile.name, this.profile.standsOn);
    }
  }

  public update() {
    const { left, right } = getCameraBounds();
    const halfWidth = SETTINGS.MAIN_CHARACTER_SCALE / 2;
    const zeroX = getCharacterPosition().x - runState.getDistanceUnits();
    const spot = runState.phase === "ready" ? undefined : this.spots.find(
      ({ units }) =>
        zeroX + units > left - halfWidth && zeroX + units < right + halfWidth,
    );
    this.speech = null;
    if (!spot) {
      this.show(null);
      return;
    }

    const x = zeroX + spot.units;
    this.show(spot.getPose());
    const flipBook = this.flipBooks[this.pose!];
    flipBook.setPosition(x, boxTop + SETTINGS.PLAYER_FEET_OFFSET, z);
    flipBook.update();
    this.box!.position.set(x, boxTop - this.box!.scale.y / 2, z - 0.01);

    const text = spot.getText();
    if (text && x > left + 0.3 && x < right - 0.5) {
      this.speech = { text, x, y: boxTop + speechOffsetY };
    }
  }

  // Null while there's nothing to say, or nobody to say it
  public getSpeech() {
    return runState.phase === "running" ? this.speech : null;
  }

  private show(pose: CoachPose | null) {
    if (this.box) {
      this.box.visible = pose !== null;
    }
    if (pose === this.pose) {
      return;
    }
    if (this.pose) {
      this.flipBooks[this.pose].hide();
    }
    if (pose) {
      this.flipBooks[pose].show();
    }
    this.pose = pose;
  }
}
