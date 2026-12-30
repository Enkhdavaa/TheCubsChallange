import * as THREE from "three";
import { scene } from "../scene.ts";
import { course } from "../course.ts";
import { getElapsedTime } from "../helper/frameCallback.ts";
import {
  disc,
  pick,
  PIXELS_PER_UNIT,
  randomInt,
  Rect,
} from "../background/tileCanvas.ts";
import { sceneryTint } from "../background/atmosphere.ts";
import { ROAD_BACK_Y } from "../positions.ts";
import { placeOnCourse } from "./courseMarkers.ts";

// Supporters behind a fence along the last stretch and past the finish, far
// enough to fill the widest screen. A whole number of fence panels
const width = 648;
const height = 44;
// World units from the start of the crowd to the finish line
const unitsBeforeFinish = 5;
const fenceHeight = 13;
const panelWidth = 24;
// Seconds between the two pictures while they cheer
const beatSeconds = 0.22;

const SKIN = ["#ffdbac", "#f1c27d", "#c68642", "#8d5524", "#5c3a1e"];
const HAIR = ["#2b1d14", "#5a3a22", "#a66a2c", "#e0b04a", "#7a7f87", "#b5432a"];
const SHIRTS = [
  "#12805f",
  "#e03131",
  "#1971c2",
  "#f59f00",
  "#9c36b5",
  "#f1f3f5",
];

export interface Look {
  skin: string;
  hair: string;
  shirt: string;
  // Pixels from the ground to the middle of the head
  size: number;
  hasFlag: boolean;
}

export function createLook(): Look {
  return {
    skin: pick(SKIN),
    hair: pick(HAIR),
    shirt: pick(SHIRTS),
    size: randomInt(20, 26),
    hasFlag: Math.random() < 0.2,
  };
}

export function drawPerson(
  rect: Rect,
  x: number,
  isCheering: boolean,
  look: Look,
  groundY = height,
) {
  const { skin, hair, shirt, size, hasFlag } = look;
  const hop = isCheering ? 2 : 0;
  const headY = groundY - size - hop;

  // Body, hidden below by the fence
  rect(x - 4, headY + 4, 9, size, shirt);
  rect(x - 4, headY + 4, 2, size, "rgba(0, 0, 0, 0.18)");
  disc(rect, x, headY, 3, skin);
  rect(x - 3, headY - 4, 7, 3, hair);
  rect(x - 4, headY - 2, 2, 4, hair);
  rect(x, headY, 1, 1, "#1d1512");
  rect(x + 2, headY, 1, 1, "#1d1512");
  rect(x, headY + 2, 3, 1, isCheering ? "#a3303a" : "#1d1512");

  if (isCheering) {
    rect(x - 6, headY - 5, 2, 11, shirt);
    rect(x + 5, headY - 5, 2, 11, shirt);
    rect(x - 6, headY - 7, 2, 3, skin);
    rect(x + 5, headY - 7, 2, 3, skin);
  } else {
    rect(x - 6, headY + 4, 2, 7, shirt);
    rect(x + 5, headY + 4, 2, 7, shirt);
  }

  if (hasFlag) {
    const top = headY - (isCheering ? 15 : 9);
    rect(x + 6, top, 1, 12, "#f1f3f5");
    rect(x + 7, top, 8, 5, "#12805f");
    rect(x + 7, top + 2, 8, 1, "#ffd43b");
  }
}

function drawFence(rect: Rect) {
  const top = height - fenceHeight;
  for (let x = 0; x < width; x += panelWidth) {
    const isGreen = (x / panelWidth) % 2 === 0;
    rect(x, top, panelWidth, fenceHeight, "#1d1512");
    rect(
      x + 1,
      top + 1,
      panelWidth - 2,
      fenceHeight - 3,
      isGreen ? "#12805f" : "#f1f3f5",
    );
    // A paw print on every panel
    const paw = isGreen ? "#ffd43b" : "#12805f";
    const middle = x + panelWidth / 2;
    rect(middle - 2, top + 6, 5, 3, paw);
    rect(middle - 1, top + 5, 3, 1, paw);
    rect(middle - 4, top + 4, 2, 2, paw);
    rect(middle - 1, top + 2, 1, 2, paw);
    rect(middle + 1, top + 2, 1, 2, paw);
    rect(middle + 3, top + 4, 2, 2, paw);
  }
}

function createCrowdTextures() {
  const people: { x: number; beat: number; look: Look }[] = [];
  for (let x = 9; x < width - 12; x += randomInt(11, 17)) {
    people.push({
      x,
      // Half of them cheer on one beat, half on the other
      beat: randomInt(0, 1),
      look: createLook(),
    });
  }

  return [0, 1].map((beat) => {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d")!;
    const rect: Rect = (x, y, w, h, color) => {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, w, h);
    };
    people.forEach((person) => {
      drawPerson(rect, person.x, person.beat === beat, person.look);
    });
    drawFence(rect);

    const texture = new THREE.CanvasTexture(canvas);
    texture.magFilter = THREE.NearestFilter;
    texture.minFilter = THREE.NearestFilter;
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  });
}

export class Crowd {
  private textures = createCrowdTextures();
  private sprite: THREE.Sprite;

  constructor() {
    this.sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: this.textures[0] }),
    );
    this.sprite.scale.set(width / PIXELS_PER_UNIT, height / PIXELS_PER_UNIT, 1);
    this.sprite.material.color = sceneryTint;
    this.sprite.visible = false;
    scene.add(this.sprite);
  }

  // Some runs end at a coffee place instead
  public update() {
    if (course.level.endsAtCafe) {
      this.sprite.visible = false;
      return;
    }
    const middle = course.goalUnits - unitsBeforeFinish +
      this.sprite.scale.x / 2;
    placeOnCourse(this.sprite, middle, ROAD_BACK_Y - 0.08, -0.7);
    const beat = Math.floor(getElapsedTime() / beatSeconds) % 2;
    this.sprite.material.map = this.textures[beat];
  }
}
