import * as THREE from "three";
import { scene } from "../scene.ts";
import { course } from "../course.ts";
import { GROUND_Y } from "../positions.ts";
import { runState } from "../runState.ts";
import { placeOnCourse } from "./courseMarkers.ts";

// Pixel art arch, drawn at a size close to the runner's pixel scale
const pixelWidth = 48;
const pixelHeight = 64;
const unitsPerPixel = 0.05;
// Pixels; the tape hangs at chest height
const tapeHeight = 22;
const tapeThickness = 2;

function createArchTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = pixelWidth;
  canvas.height = pixelHeight;
  const ctx = canvas.getContext("2d")!;

  // Posts
  ctx.fillStyle = "#e9ecef";
  ctx.fillRect(2, 14, 4, pixelHeight - 14);
  ctx.fillRect(pixelWidth - 6, 14, 4, pixelHeight - 14);
  ctx.fillStyle = "#868e96";
  ctx.fillRect(5, 14, 1, pixelHeight - 14);
  ctx.fillRect(pixelWidth - 3, 14, 1, pixelHeight - 14);

  // Checkered banner
  const square = 4;
  for (let y = 2; y < 14; y += square) {
    for (let x = 0; x < pixelWidth; x += square) {
      const isDark = (x / square + (y - 2) / square) % 2 === 0;
      ctx.fillStyle = isDark ? "#212529" : "#ffffff";
      ctx.fillRect(x, y, square, square);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export class FinishLine {
  private sprite: THREE.Sprite;
  private tape: THREE.Sprite;

  constructor() {
    this.sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: createArchTexture() }),
    );
    this.sprite.scale.set(
      pixelWidth * unitsPerPixel,
      pixelHeight * unitsPerPixel,
      1,
    );
    this.sprite.visible = false;
    scene.add(this.sprite);

    // Between the posts; gone once the runner breaks it
    this.tape = new THREE.Sprite(new THREE.SpriteMaterial({ color: "#e03131" }));
    this.tape.scale.set(
      (pixelWidth - 12) * unitsPerPixel,
      tapeThickness * unitsPerPixel,
      1,
    );
    this.tape.visible = false;
    scene.add(this.tape);
  }

  // Sits exactly at the end of the course, behind the runner
  public update() {
    placeOnCourse(this.sprite, course.goalUnits, GROUND_Y, -0.5);
    placeOnCourse(
      this.tape,
      course.goalUnits,
      GROUND_Y + tapeHeight * unitsPerPixel,
      -0.4,
    );
    if (runState.phase === "finished") {
      this.tape.visible = false;
    }
  }
}
