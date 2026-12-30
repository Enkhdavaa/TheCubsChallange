import * as THREE from "three";
import { sceneryTint } from "../background/atmosphere.ts";
import {
  disc,
  pick,
  PIXELS_PER_UNIT,
  randomInt,
  Rect,
} from "../background/tileCanvas.ts";
import { course } from "../course.ts";
import { getElapsedTime } from "../helper/frameCallback.ts";
import { ROAD_BACK_Y } from "../positions.ts";
import { scene } from "../scene.ts";
import { placeOnCourse } from "./courseMarkers.ts";
import { createLook, drawPerson, Look } from "./crowd.ts";

// Where the Saturday run ends: a coffee place with Cubs on its terrace
const width = 384;
const height = 92;
// World units from the start of the terrace to the finish line
const unitsBeforeFinish = 4;
const planterHeight = 10;
const planterWidth = 32;
// The building, from the left edge of the picture
const wallLeft = 58;
const wallWidth = 240;
const wallTop = 22;
// Seconds between the two pictures
const beatSeconds = 0.35;

const LETTERS: Record<string, string[]> = {
  C: [".###", "#...", "#...", "#...", "#...", "#...", ".###"],
  O: [".##.", "#..#", "#..#", "#..#", "#..#", "#..#", ".##."],
  F: ["####", "#...", "#...", "###.", "#...", "#...", "#..."],
  E: ["####", "#...", "#...", "###.", "#...", "#...", "####"],
};

function drawWord(
  rect: Rect,
  word: string,
  x: number,
  y: number,
  color: string,
) {
  [...word].forEach((letter, i) => {
    LETTERS[letter].forEach((row, rowIndex) => {
      [...row].forEach((pixel, column) => {
        if (pixel === "#") {
          rect(x + i * 6 + column, y + rowIndex, 1, 1, color);
        }
      });
    });
  });
}

function drawCup(rect: Rect, x: number, y: number, beat: number) {
  rect(x, y, 6, 5, "#ffffff");
  rect(x + 6, y + 1, 2, 1, "#ffffff");
  rect(x + 7, y + 2, 1, 1, "#ffffff");
  rect(x + 6, y + 3, 2, 1, "#ffffff");
  rect(x, y, 6, 1, "#5c3a1a");
  // Steam
  rect(x + 1 + beat, y - 3, 1, 2, "rgba(255, 255, 255, 0.8)");
  rect(x + 4 - beat, y - 5, 1, 3, "rgba(255, 255, 255, 0.8)");
}

function drawBuilding(rect: Rect) {
  rect(wallLeft, wallTop, wallWidth, height - wallTop, "#8a4b36");
  for (let y = wallTop + 3; y < height; y += 4) {
    const shift = (y / 4) % 2 < 1 ? 0 : 4;
    for (let x = wallLeft + shift; x < wallLeft + wallWidth; x += 8) {
      rect(x, y, 5, 1, "#7a402e");
    }
  }
  rect(wallLeft - 3, wallTop - 4, wallWidth + 6, 5, "#3d2614");

  // Big windows with warm light, and a door in between
  for (let x = wallLeft + 8; x < wallLeft + wallWidth - 30; x += 46) {
    rect(x, 46, 36, 36, "#3d2614");
    rect(x + 2, 48, 32, 32, "#ffe8a3");
    rect(x + 17, 48, 2, 32, "#3d2614");
    rect(x + 2, 62, 32, 1, "#3d2614");
    rect(x + 7, 52, 1, 4, "#3d2614");
    disc(rect, x + 7, 57, 2, "#ff922b");
  }

  // Awning
  for (let x = wallLeft; x < wallLeft + wallWidth; x += 8) {
    const color = ((x - wallLeft) / 8) % 2 === 0 ? "#12805f" : "#f8f9fa";
    rect(x, 38, 8, 7, color);
    rect(x + 1, 45, 6, 2, color);
  }
  rect(wallLeft, 38, wallWidth, 1, "rgba(0, 0, 0, 0.25)");

  // The sign, twice so it's in sight on any screen
  [wallLeft + 10, wallLeft + 128].forEach((x) => {
    rect(x, 24, 58, 12, "#1d1512");
    rect(x + 1, 25, 56, 10, "#2b211c");
    drawWord(rect, "COFFEE", x + 5, 27, "#ffd43b");
    drawCup(rect, x + 44, 29, 0);
  });
}

function drawPlanters(rect: Rect) {
  const top = height - planterHeight;
  // Dark between the planters, so nobody shows through
  rect(0, top, width, planterHeight, "#3d2614");
  for (let x = 0; x < width; x += planterWidth) {
    for (let leaf = 0; leaf < planterWidth - 4; leaf += 3) {
      const isFlower = (x + leaf) % 4 === 0;
      rect(x + 2 + leaf, top - 2, 3, 3, leaf % 2 === 0 ? "#2f9e44" : "#40a854");
      if (isFlower) {
        rect(x + 3 + leaf, top - 3, 2, 2, "#ff8787");
      }
    }
    rect(x + 1, top, planterWidth - 2, planterHeight, "#6b4423");
    rect(x + 1, top, planterWidth - 2, 1, "#a0703c");
    rect(x + 1, top + 5, planterWidth - 2, 1, "#553419");
  }
}

function createTextures() {
  const guests: { x: number; beat: number; look: Look; hasTable: boolean }[] =
    [];
  for (let x = 10; x < width - 14; x += randomInt(17, 25)) {
    guests.push({
      x,
      beat: randomInt(0, 1),
      look: { ...createLook(), hasFlag: false },
      hasTable: Math.random() < 0.6,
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
    drawBuilding(rect);
    guests.forEach(({ x, beat: ownBeat, look, hasTable }) => {
      // Those with a coffee stay seated, the others wave
      drawPerson(rect, x, !hasTable && ownBeat === beat, look, height);
      if (hasTable) {
        rect(x + 5, height - 17, 13, 2, "#d9b38c");
        rect(x + 11, height - 15, 1, 10, "#3d2614");
        drawCup(rect, x + 8, height - 22, beat);
      }
    });
    drawPlanters(rect);

    const texture = new THREE.CanvasTexture(canvas);
    texture.magFilter = THREE.NearestFilter;
    texture.minFilter = THREE.NearestFilter;
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  });
}

export class Cafe {
  private textures = createTextures();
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

  public update() {
    if (!course.level.endsAtCafe) {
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
