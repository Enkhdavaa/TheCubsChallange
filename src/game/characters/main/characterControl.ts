import { mainCharacter } from "./mainCharacter.ts";
import { runState } from "../../runState.ts";
import { effort } from "../../effort.ts";
import { shiftLevel } from "../../levels.ts";
import { course } from "../../course.ts";
import { sound } from "../../sound.ts";

const muteKeys = new Set(["m", "M"]);
const actionKeys = new Set(["ArrowUp", " ", "w", "W", "Enter"]);
const fasterKeys = new Set(["ArrowRight", "d", "D"]);
const slowerKeys = new Set(["ArrowLeft", "a", "A"]);

// One button does everything else: start, jump, and back to the start
// screen after finishing
const handleAction = () => {
  if (runState.phase === "running") {
    mainCharacter.pressJump();
  } else if (runState.phase === "ready") {
    runState.start();
  } else if (runState.canContinue()) {
    runState.showMenu();
  }
};

// Left and right change pace; the number keys pick one directly
const handlePaceKey = (key: string) => {
  if (fasterKeys.has(key)) {
    effort.shiftZone(1);
  } else if (slowerKeys.has(key)) {
    effort.shiftZone(-1);
  } else {
    const zone = course.paceOrder[Number(key) - 1];
    if (zone) {
      effort.selectZone(zone);
    }
  }
};

export const MainCharacterStart = () => {
  document.addEventListener("keydown", (event) => {
    if (actionKeys.has(event.key)) {
      // Space would otherwise scroll or press a focused element
      event.preventDefault();
      if (!event.repeat) {
        handleAction();
      }
    } else if (muteKeys.has(event.key)) {
      if (!event.repeat) {
        sound.toggleMute();
      }
    } else if (runState.phase === "running" && !event.repeat) {
      handlePaceKey(event.key);
    } else if (runState.phase === "ready" && !event.repeat) {
      // Left and right pick the run on the start screen
      if (fasterKeys.has(event.key)) {
        shiftLevel(1);
      } else if (slowerKeys.has(event.key)) {
        shiftLevel(-1);
      }
    }
  });

  // Covers mouse, pen and touch; anywhere outside the buttons acts
  document.addEventListener("pointerdown", (event) => {
    if (event.button === 0) {
      handleAction();
    }
  });

  // Letting go ends the climb of a jump, however it was started
  document.addEventListener("keyup", (event) => {
    if (actionKeys.has(event.key)) {
      mainCharacter.releaseJump();
    }
  });
  ["pointerup", "pointercancel"].forEach((type) => {
    document.addEventListener(type, () => mainCharacter.releaseJump());
  });
  globalThis.addEventListener("blur", () => mainCharacter.releaseJump());
};
