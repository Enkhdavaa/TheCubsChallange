import * as THREE from "three";
import { PIXEL_FONT } from "../helper/pixelFont.ts";
import { ROAD_BACK_Y } from "../positions.ts";
import { scene } from "../scene.ts";

// What the people of the club stand on beside the track, with their name

// In art pixels of the same size as the signs
const boxHeight = 11;
const artPixel = 0.06;
export const boxTop = ROAD_BACK_Y - 0.1 + boxHeight * artPixel;

export interface Speech {
  text: string;
  // World position of the tail of the bubble
  x: number;
  y: number;
}

// Hidden until it's placed. Create it once the font has loaded
export function createNameBox(
  name: string,
  material: "wood" | "rock" = "wood",
) {
  const boxWidth = name.length * 6 + 6;
  // Drawn at 4 canvas pixels per art pixel so the text stays sharp
  const scale = 4;
  const canvas = document.createElement("canvas");
  canvas.width = boxWidth * scale;
  canvas.height = boxHeight * scale;
  const ctx = canvas.getContext("2d")!;
  const rect = (x: number, y: number, w: number, h: number, fill: string) => {
    ctx.fillStyle = fill;
    ctx.fillRect(x * scale, y * scale, w * scale, h * scale);
  };
  if (material === "wood") {
    rect(0, 0, boxWidth, boxHeight, "#3d2614");
    rect(1, 1, boxWidth - 2, boxHeight - 2, "#a0703c");
    rect(1, 1, boxWidth - 2, 1, "#c08a52");
  } else {
    // Wider towards the ground, with a flat top
    for (let y = 0; y < boxHeight; y++) {
      const inset = Math.max(0, 3 - Math.floor(y / 2));
      rect(inset, y, boxWidth - 2 * inset, 1, "#343a40");
      if (y > 0) {
        const color = y === 1 ? "#adb5bd" : y > 8 ? "#5c636a" : "#737b83";
        rect(inset + 1, y, boxWidth - 2 * inset - 2, 1, color);
      }
    }
    rect(4, 8, 2, 1, "#5c636a");
    rect(boxWidth - 6, 4, 2, 1, "#5c636a");
  }

  ctx.font = `${8 * scale}px ${PIXEL_FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffffff";
  ctx.fillText(name.toUpperCase(), (boxWidth / 2) * scale, 6.2 * scale);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture }));
  sprite.scale.set(boxWidth * artPixel, boxHeight * artPixel, 1);
  sprite.visible = false;
  scene.add(sprite);
  return sprite;
}
