import * as THREE from "three";
import { PIXELS_PER_UNIT } from "../background/tileCanvas.ts";
import {
  GROUND_Y,
  HIGH_PICKUP_LANE_BOTTOM_Y,
  PICKUP_LANE_BOTTOM_Y,
} from "../positions.ts";
import {
  HIGH_PICKUP_ENERGY,
  PICKUP_ENERGY,
  SETBACK_ENERGY,
} from "./itemEnergy.ts";
import { drawItem, ItemStyle } from "./itemArt.ts";
import { SpriteObstacle } from "./spriteObstacle.ts";

const textures = new Map<string, THREE.CanvasTexture>();

export function createItemCanvas(name: string, style: ItemStyle) {
  const art = drawItem(name, style);
  const canvas = document.createElement("canvas");
  canvas.width = art[0].length;
  canvas.height = art.length;
  const ctx = canvas.getContext("2d")!;
  art.forEach((row, y) => {
    row.forEach((color, x) => {
      if (color) {
        ctx.fillStyle = color;
        ctx.fillRect(x, y, 1, 1);
      }
    });
  });
  return canvas;
}

// Drawn once per item and style
function getTexture(name: string, style: ItemStyle) {
  const key = `${name}|${style}`;
  let texture = textures.get(key);
  if (!texture) {
    texture = new THREE.CanvasTexture(createItemCanvas(name, style));
    texture.magFilter = THREE.NearestFilter;
    texture.minFilter = THREE.NearestFilter;
    texture.colorSpace = THREE.SRGBColorSpace;
    textures.set(key, texture);
  }
  return texture;
}

const LOOKS = {
  pickup: { energy: PICKUP_ENERGY, bottomY: PICKUP_LANE_BOTTOM_Y },
  high: { energy: HIGH_PICKUP_ENERGY, bottomY: HIGH_PICKUP_LANE_BOTTOM_Y },
  setback: { energy: SETBACK_ENERGY, bottomY: GROUND_Y },
};

// A good habit floating in the air, or a setback standing on the road
export class ItemObstacle extends SpriteObstacle {
  constructor(name: string, style: ItemStyle, centerX: number) {
    const texture = getTexture(name, style);
    const { width, height } = texture.image as HTMLCanvasElement;
    const isSetback = style === "setback";

    super({
      name,
      kind: isSetback ? "hazard" : "pickup",
      ...LOOKS[style],
      texture,
      width: width / PIXELS_PER_UNIT,
      height: height / PIXELS_PER_UNIT,
      centerX,
      isFloating: !isSetback,
      // Grabbing is generous, getting hit is not
      hitboxScale: isSetback ? { x: 0.85, y: 0.75 } : { x: 1.3, y: 1 },
    });
  }
}
