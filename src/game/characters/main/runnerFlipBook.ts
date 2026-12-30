import * as THREE from "three";
import { SpriteFlipBook } from "../../animation/spriteFlipBook.ts";
import { getOutfit, onOutfitChange, Outfit } from "./outfits.ts";
import {
  drawRunnerAnimation,
  Frame,
  FRAME_SIZE,
  RunnerAnimation,
} from "./runnerArt.ts";

export function paintFrame(
  ctx: CanvasRenderingContext2D,
  frame: Frame,
  left = 0,
  top = 0,
  pixelSize = 1,
) {
  frame.forEach((row, y) => {
    row.forEach((color, x) => {
      if (color) {
        ctx.fillStyle = color;
        ctx.fillRect(
          left + x * pixelSize,
          top + y * pixelSize,
          pixelSize,
          pixelSize,
        );
      }
    });
  });
}

// One of the runner's animations, frames side by side, in the given outfit or
// else always in the one picked on the start screen
export function createRunnerFlipBook(
  animation: RunnerAnimation,
  duration: number,
  fixedOutfit?: Outfit,
  // Everyone is drawn facing right
  isFacingLeft = false,
) {
  const canvas = document.createElement("canvas");
  const frameCount = drawRunnerAnimation(animation, getOutfit()).length;
  canvas.width = FRAME_SIZE * frameCount;
  canvas.height = FRAME_SIZE;
  const ctx = canvas.getContext("2d")!;

  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.colorSpace = THREE.SRGBColorSpace;

  const paint = (outfit: Outfit) => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawRunnerAnimation(animation, outfit).forEach((frame, i) => {
      paintFrame(
        ctx,
        isFacingLeft ? frame.map((row) => [...row].reverse()) : frame,
        i * FRAME_SIZE,
      );
    });
    texture.needsUpdate = true;
  };
  paint(fixedOutfit ?? getOutfit());
  if (!fixedOutfit) {
    onOutfitChange(paint);
  }

  return new SpriteFlipBook(texture, frameCount, duration);
}
