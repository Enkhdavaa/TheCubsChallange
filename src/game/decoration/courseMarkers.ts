import * as THREE from "three";
import { scene } from "../scene.ts";
import { getCameraBounds } from "../camera.ts";
import { course } from "../course.ts";
import { createPixelArtTexture } from "../helper/pixelArt.ts";
import { PIXEL_FONT } from "../helper/pixelFont.ts";
import { intervals } from "../intervals.ts";
import { getCharacterPosition, ROAD_BACK_Y } from "../positions.ts";
import { runState } from "../runState.ts";

// World units per art pixel for the lights, crossings and signs
const artPixel = 0.06;

// Places a sprite at a spot along the course: it scrolls with the road
// and hides while off screen
export function placeOnCourse(
  sprite: THREE.Sprite,
  units: number,
  bottomY: number,
  z: number,
) {
  const x = getCharacterPosition().x + (units - runState.getDistanceUnits());
  const { left, right } = getCameraBounds();
  const halfWidth = sprite.scale.x / 2;
  sprite.visible = runState.phase !== "ready" &&
    x + halfWidth > left && x - halfWidth < right;
  sprite.position.set(x, bottomY + sprite.scale.y / 2, z);
}

function createSprite(texture: THREE.Texture) {
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture }));
  const { width, height } = texture.image as HTMLCanvasElement;
  sprite.scale.set(width * artPixel, height * artPixel, 1);
  sprite.visible = false;
  scene.add(sprite);
  return sprite;
}

function removeSprite(sprite: THREE.Sprite) {
  scene.remove(sprite);
  sprite.material.dispose();
}

// --- Traffic lights -------------------------------------------------------

const LIGHT_HEAD = [
  ".kkkkk.",
  "kkRRRkk",
  "kRRRRRk",
  "kRRRRRk",
  "kkRRRkk",
  "kkkkkkk",
  "kkGGGkk",
  "kGGGGGk",
  "kGGGGGk",
  "kkGGGkk",
  ".kkkkk.",
];
const LIGHT_ART = [...LIGHT_HEAD, ...Array(30).fill("..pP...")];
const lightPalette = { k: "#212529", p: "#adb5bd", P: "#6c757d" };
const redLight = createPixelArtTexture(LIGHT_ART, {
  ...lightPalette,
  R: "#ff4d4d",
  G: "#1b4d26",
});
const greenLight = createPixelArtTexture(LIGHT_ART, {
  ...lightPalette,
  R: "#5c1a1a",
  G: "#51cf66",
});

// White bars across the road
const CROSSING_ART = Array.from(
  { length: 28 },
  (_, row) => (row % 5 < 3 ? "w" : ".").repeat(16),
);
const crossing = createPixelArtTexture(CROSSING_ART, {
  w: "rgba(255, 255, 255, 0.85)",
});

// Seconds of play; a full cycle is red then green
const redSeconds = 2.5;
const greenSeconds = 3.5;
const cycleSeconds = redSeconds + greenSeconds;
// The runner waits this far before the crossing
const stopGap = 0.9;

interface TrafficLight {
  units: number;
  // Where in its cycle this light starts, so lights aren't in sync
  offset: number;
  pole: THREE.Sprite;
  crossing: THREE.Sprite;
}

// Crossings on city runs: a red light stops the runner until it turns green
export class TrafficLights {
  private lights: TrafficLight[] = [];

  public reset() {
    this.lights.forEach((light) => {
      removeSprite(light.pole);
      removeSprite(light.crossing);
    });
    this.lights = course.lightUnits.map((units) => ({
      units,
      offset: Math.random() * cycleSeconds,
      pole: createSprite(redLight),
      crossing: createSprite(crossing),
    }));
  }

  // The furthest the runner may go: just before the next light while red
  public getStopUnits() {
    const distance = runState.getDistanceUnits();
    for (const light of this.lights) {
      const stopUnits = light.units - stopGap;
      if (distance <= stopUnits + 0.001) {
        return this.isRed(light) ? stopUnits : Infinity;
      }
    }
    return Infinity;
  }

  public update() {
    this.lights.forEach((light) => {
      light.pole.material.map = this.isRed(light) ? redLight : greenLight;
      // The pole stands on the far side of the road; the crossing lies on it
      placeOnCourse(light.pole, light.units + 0.6, ROAD_BACK_Y, -0.5);
      placeOnCourse(light.crossing, light.units, -4.45, -0.9);
    });
  }

  private isRed(light: TrafficLight) {
    return (runState.getElapsed() + light.offset) % cycleSeconds < redSeconds;
  }
}

// --- Hill signs -----------------------------------------------------------

const signTextures = new Map<number, THREE.CanvasTexture>();

// A wooden sign with an up or down arrow and the grade, e.g. "9%"
function getSignTexture(percent: number) {
  const cached = signTextures.get(percent);
  if (cached) {
    return cached;
  }

  // Drawn at 4 canvas pixels per art pixel so the text stays sharp
  const scale = 4;
  const width = 26;
  const height = 22;
  const canvas = document.createElement("canvas");
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext("2d")!;
  const rect = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x * scale, y * scale, w * scale, h * scale);
  };

  // Post, then the board with a dark rim
  rect(12, 11, 2, 11, "#6b4423");
  rect(0, 0, 26, 12, "#3d2614");
  rect(1, 1, 24, 10, "#a0703c");
  rect(1, 1, 24, 1, "#c08a52");

  // Arrow: pointing up for a climb, down for a descent
  const isUp = percent > 0;
  for (let row = 0; row < 4; row++) {
    const y = isUp ? 4 + row : 7 - row;
    rect(5 - row, y, 1 + row * 2, 1, "#ffffff");
  }

  ctx.font = `${7 * scale}px ${PIXEL_FONT}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#3d2614";
  ctx.fillText(`${Math.abs(percent)}%`, 12 * scale + 4, 6.5 * scale + 4);
  ctx.fillStyle = "#ffffff";
  ctx.fillText(`${Math.abs(percent)}%`, 12 * scale, 6.5 * scale);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  signTextures.set(percent, texture);
  return texture;
}

// A board in a pace color that says what to do from here on
function createBoardTexture(text: string, color: string, textColor: string) {
  // Drawn at 4 canvas pixels per art pixel so the text stays sharp
  const scale = 4;
  const canvas = document.createElement("canvas");
  canvas.width = 30 * scale;
  canvas.height = 30 * scale;
  const ctx = canvas.getContext("2d")!;
  const rect = (x: number, y: number, w: number, h: number, fill: string) => {
    ctx.fillStyle = fill;
    ctx.fillRect(x * scale, y * scale, w * scale, h * scale);
  };
  rect(5, 12, 2, 18, "#495057");
  rect(23, 12, 2, 18, "#495057");
  rect(0, 0, 30, 14, "#10131c");
  rect(1, 1, 28, 12, "#f1f3f5");
  rect(2, 2, 26, 10, color);

  // Long words a bit smaller, to stay inside the rim
  ctx.font = `${(text.length > 4 ? 8 : 9) * scale}px ${PIXEL_FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = textColor;
  ctx.fillText(text, 15 * scale, 7.5 * scale);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// Boards where the pace should change: around each repeat of an interval run
// and at the start of a final push
export class PaceSigns {
  private signs: { units: number; sprite: THREE.Sprite }[] = [];
  private textures:
    | { turbo: THREE.Texture; chill: THREE.Texture; push: THREE.Texture }
    | null = null;

  public reset() {
    this.signs.forEach(({ sprite }) => removeSprite(sprite));
    this.signs = [];
    const { repeats, pushUnits } = course;
    if (repeats.length === 0 && pushUnits === null) {
      return;
    }
    // Drawn the first time they're needed, when the font has loaded
    this.textures ??= {
      turbo: createBoardTexture("TURBO", "#c92a2a", "#ffffff"),
      chill: createBoardTexture("CHILL", "#2b8a3e", "#ffffff"),
      push: createBoardTexture("1 KM", "#f59f00", "#10131c"),
    };
    const { turbo, chill, push } = this.textures;
    this.signs = repeats.flatMap(({ startUnits, endUnits }) => [
      { units: startUnits, sprite: createSprite(turbo) },
      { units: endUnits, sprite: createSprite(chill) },
    ]);
    if (pushUnits !== null) {
      this.signs.push({ units: pushUnits, sprite: createSprite(push) });
    }
    this.signs.forEach(({ sprite }) => sprite.scale.multiplyScalar(1 / 4));
  }

  public update() {
    this.signs.forEach(({ units, sprite }) => {
      placeOnCourse(sprite, units, ROAD_BACK_Y, -0.5);
    });
  }
}

// Arrows along the track, 32 art pixels apart
const ARROWS_ART = Array.from({ length: 27 }, (_, row) => {
  const tip = 13 - Math.abs(row - 13);
  const isInside = row >= 5 && row <= 21;
  return [...".".repeat(32)].map((_, x) => {
    const fromTip = x - tip;
    return isInside && fromTip >= 2 && fromTip < 8 ? "a" : "g";
  }).join("");
});

// The parts of the track to run in Turbo, which light up while doing so
export class TurboLanes {
  private lanes: { units: number; sprite: THREE.Sprite }[] = [];
  private texture: THREE.Texture | null = null;

  public reset() {
    this.lanes.forEach(({ sprite }) => removeSprite(sprite));
    if (course.repeats.length === 0) {
      this.lanes = [];
      return;
    }
    this.texture ??= createPixelArtTexture(ARROWS_ART, {
      g: "rgba(255, 146, 43, 0.55)",
      a: "#ffd43b",
    });
    this.lanes = course.repeats.map(({ startUnits, endUnits }) => {
      const sprite = createSprite(this.texture!);
      const width = endUnits - startUnits;
      // One texture will do: all repeats are equally long
      this.texture!.wrapS = THREE.RepeatWrapping;
      this.texture!.repeat.x = width / sprite.scale.x;
      sprite.scale.x = width;
      return { units: startUnits + width / 2, sprite };
    });
  }

  public update() {
    const opacity = intervals.isOnFire() ? 0.8 : 0.35;
    this.lanes.forEach(({ units, sprite }) => {
      sprite.material.opacity = opacity;
      placeOnCourse(sprite, units, -4.45, -0.9);
    });
  }
}

// Signs at the start of each climb and descent on trail runs
export class HillSigns {
  private signs: { units: number; sprite: THREE.Sprite }[] = [];

  public reset() {
    this.signs.forEach(({ sprite }) => removeSprite(sprite));
    this.signs = course.stretches
      .filter(({ grade }) => Math.abs(grade) >= 0.03)
      .map(({ startUnits, grade }) => {
        const sprite = createSprite(getSignTexture(Math.round(grade * 100)));
        // The texture is drawn at 4x, so scale back to art pixels
        sprite.scale.multiplyScalar(1 / 4);
        return { units: startUnits, sprite };
      });
  }

  public update() {
    this.signs.forEach(({ units, sprite }) => {
      placeOnCourse(sprite, units, ROAD_BACK_Y, -0.5);
    });
  }
}
