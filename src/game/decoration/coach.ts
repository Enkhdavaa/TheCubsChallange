import * as THREE from "three";
import { getCameraBounds } from "../camera.ts";
import { Outfit, OUTFITS } from "../characters/main/outfits.ts";
import { RunnerAnimation } from "../characters/main/runnerArt.ts";
import { createRunnerFlipBook } from "../characters/main/runnerFlipBook.ts";
import { getCoach } from "../club.ts";
import { course } from "../course.ts";
import { intervals } from "../intervals.ts";
import { getCharacterPosition } from "../positions.ts";
import { runState } from "../runState.ts";
import { SETTINGS } from "../settings.ts";
import { boxTop, createNameBox, Speech } from "./nameBox.ts";

// The coach of an interval run stands on a box beside the track: at the
// start, where every repeat starts and ends, and at the finish

const OUTFIT: Outfit = {
  ...OUTFITS[0],
  isCoach: true,
  shirt: "#ffd43b",
  shirtLight: "#ffe98a",
  shirtShade: "#d9a406",
  shorts: "#26324a",
  shortsShade: "#18202f",
  shoe: "#f8f9fa",
  shoeShade: "#adb5bd",
  headwear: {
    rows: [
      "..ggggggg....",
      ".ggggggggg...",
      ".ggggwwggg...",
      ".gggggggggggg",
      ".dddddddddddd",
    ],
    palette: { g: "#12805f", d: "#0b5a43", w: "#ffffff" },
    x: 0,
    y: -2,
  },
};

// World units past the sign, so there's time to see and hear the coach
const unitsPastSign = 5;
const startUnits = 8;
// Next to the founder, see founder.ts
const unitsPastFinish = 5.2;
const z = -0.45;
// Clear of the cap and a raised arm
const speechOffsetY = 1.75;

type Pose = Extract<RunnerAnimation, "idle" | "signal" | "calm" | "cheer">;
const poseSeconds: Record<Pose, number> = {
  idle: 1.6,
  signal: 0.6,
  calm: 0.8,
  cheer: 0.55,
};

interface Spot {
  units: number;
  kind: "start" | "turbo" | "chill" | "finish";
  // Which repeat, counting from 0
  index: number;
}

export class Coach {
  private flipBooks = Object.fromEntries(
    (Object.keys(poseSeconds) as Pose[]).map((pose) => [
      pose,
      createRunnerFlipBook(pose, poseSeconds[pose], OUTFIT, true),
    ]),
  ) as Record<Pose, ReturnType<typeof createRunnerFlipBook>>;
  private box: THREE.Sprite | null = null;
  private pose: Pose | null = null;
  private spots: Spot[] = [];
  private speech: Speech | null = null;

  public reset() {
    const coach = getCoach(course.level.clubRun);
    const { repeats, goalUnits } = course;
    this.spots = coach === null || repeats.length === 0 ? [] : [
      { units: startUnits, kind: "start", index: 0 },
      ...repeats.flatMap((repeat, index): Spot[] => [
        { units: repeat.startUnits + unitsPastSign, kind: "turbo", index },
        { units: repeat.endUnits + unitsPastSign, kind: "chill", index },
      ]),
      { units: goalUnits + unitsPastFinish, kind: "finish", index: 0 },
    ];
    if (coach !== null) {
      // Drawn the first time it's needed, when the font has loaded
      this.box ??= createNameBox(coach.replace("Coach ", ""));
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
    this.show(this.getPose(spot));
    const flipBook = this.flipBooks[this.pose!];
    flipBook.setPosition(x, boxTop + SETTINGS.PLAYER_FEET_OFFSET, z);
    flipBook.update();
    this.box!.position.set(x, boxTop - this.box!.scale.y / 2, z - 0.01);

    const text = this.getText(spot);
    if (text && x > left + 0.3 && x < right - 0.5) {
      this.speech = { text, x, y: boxTop + speechOffsetY };
    }
  }

  // Null while there's nothing to say, or nobody to say it
  public getSpeech() {
    return runState.phase === "running" ? this.speech : null;
  }

  private getPose({ kind, index }: Spot): Pose {
    switch (kind) {
      case "start":
        return "idle";
      case "turbo":
        return intervals.getResults()[index] === "ahead" ? "signal" : "cheer";
      case "chill":
        return "calm";
      case "finish":
        return "cheer";
    }
  }

  private getText({ kind, index }: Spot) {
    const result = intervals.getResults()[index];
    const isLast = index === course.repeats.length - 1;
    switch (kind) {
      case "start":
        return "Hi, Cubs!";
      case "turbo":
        return result !== "ahead" ? "TURBO!" : isLast ? "Last one!" : "Ready?";
      case "chill":
        if (result === "current") {
          return "Keep going!";
        }
        return result === "missed"
          ? "Sooner next time!"
          : isLast
          ? "Great work!"
          : "And chill!";
      case "finish":
        // The founder does the talking there
        return null;
    }
  }

  private show(pose: Pose | null) {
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
