import * as THREE from "three";
import { PIXEL_FONT } from "../helper/pixelFont.ts";
import { ROAD_BACK_Y } from "../positions.ts";
import { scene } from "../scene.ts";

// The wooden boxes the people of the club stand on beside the track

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
export function createNameBox(name: string) {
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
  rect(0, 0, boxWidth, boxHeight, "#3d2614");
  rect(1, 1, boxWidth - 2, boxHeight - 2, "#a0703c");
  rect(1, 1, boxWidth - 2, 1, "#c08a52");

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
