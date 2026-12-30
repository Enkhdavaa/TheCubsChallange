import * as THREE from "three";
import { getCameraBounds } from "../camera.ts";
import { Outfit, OUTFITS } from "../characters/main/outfits.ts";
import { createRunnerFlipBook } from "../characters/main/runnerFlipBook.ts";
import { FOUNDER } from "../club.ts";
import { course } from "../course.ts";
import { getCharacterPosition } from "../positions.ts";
import { runState } from "../runState.ts";
import { SETTINGS } from "../settings.ts";
import { boxTop, createNameBox, Speech } from "./nameBox.ts";

// The club's founder welcomes everyone just past the finish of every run,
// waving the club flag

const OUTFIT: Outfit = {
  ...OUTFITS[0],
  hasFlag: true,
  shorts: "#f8f9fa",
  shortsShade: "#adb5bd",
  shoe: "#ffd43b",
  shoeShade: "#d9a406",
};

const unitsPastFinish = 2.7;
const waveSeconds = 0.7;
const z = -0.45;
// Heard from just outside the screen, so there's time to read it
const hearingUnits = 2;
const speechOffsetY = 2.1;

export class Founder {
  private flipBook = createRunnerFlipBook("flag", waveSeconds, OUTFIT, true);
  private box: THREE.Sprite | null = null;
  private isVisible = false;
  private speech: Speech | null = null;

  public reset() {
    // Drawn the first time it's needed, when the font has loaded
    this.box ??= createNameBox(FOUNDER);
  }

  public update() {
    this.speech = null;
    const { left, right } = getCameraBounds();
    const halfWidth = SETTINGS.MAIN_CHARACTER_SCALE / 2;
    const x = getCharacterPosition().x - runState.getDistanceUnits() +
      course.goalUnits + unitsPastFinish;
    const isRun = runState.phase !== "ready" && this.box !== null;
    this.show(isRun && x > left - halfWidth && x < right + halfWidth);
    if (isRun && x < right + hearingUnits) {
      this.speech = {
        text: "Welcome to the Cubs!",
        x,
        y: boxTop + speechOffsetY,
      };
    }
    if (this.isVisible) {
      this.flipBook.setPosition(x, boxTop + SETTINGS.PLAYER_FEET_OFFSET, z);
      this.flipBook.update();
      this.box!.position.set(x, boxTop - this.box!.scale.y / 2, z - 0.01);
    }
  }

  // Null while there's nothing to say, or nobody to say it
  public getSpeech() {
    return this.speech;
  }

  private show(isVisible: boolean) {
    if (isVisible === this.isVisible) {
      return;
    }
    this.isVisible = isVisible;
    this.box!.visible = isVisible;
    if (isVisible) {
      this.flipBook.show();
    } else {
      this.flipBook.hide();
    }
  }
}
