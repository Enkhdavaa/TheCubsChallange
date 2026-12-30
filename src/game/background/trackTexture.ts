import {
  createTileCanvas,
  disc,
  PARALLAX,
  PATH_TOP,
  randomInt,
  Rect,
  SceneryLayer,
  TILE_HEIGHT,
  TILE_WIDTH,
} from "./tileCanvas.ts";

// A repeating athletics track: trees far off, then the grass infield with
// floodlights, a stand and hurdles, and the red lanes in front
const width = TILE_WIDTH;
const height = TILE_HEIGHT;
const pathTop = PATH_TOP;
const horizon = 80;
const verge = pathTop - 3;

const steel = "#5c6773";

function floodlight(rect: Rect, x: number) {
  const top = 22;
  rect(x, top, 2, verge - top, steel);
  rect(x - 1, verge - 4, 4, 4, "#3d454d");
  rect(x - 8, top - 8, 18, 9, "#3d454d");
  for (let row = 0; row < 2; row++) {
    for (let lamp = 0; lamp < 4; lamp++) {
      rect(x - 7 + lamp * 4, top - 7 + row * 4, 3, 3, "#fff9db");
    }
  }
}

// Three rows of seats under a roof
function stand(rect: Rect, x: number) {
  const standWidth = 74;
  rect(x, 58, standWidth, verge - 58 - 6, "#8d99a6");
  rect(x - 4, 53, standWidth + 8, 4, "#12805f");
  rect(x - 4, 57, standWidth + 8, 1, "#0b5a43");
  rect(x + 2, 58, 2, 32, steel);
  rect(x + standWidth - 4, 58, 2, 32, steel);
  for (let row = 0; row < 3; row++) {
    const y = 70 + row * 7;
    rect(x, y + 4, standWidth, 3, "#6f7b87");
    for (let seat = x + 6; seat < x + standWidth - 6; seat += 5) {
      rect(seat, y, 4, 4, (seat + row) % 2 === 0 ? "#ffd43b" : "#1fa67d");
    }
  }
}

function hurdle(rect: Rect, x: number) {
  rect(x, verge - 9, 13, 3, "#f8f9fa");
  rect(x + 4, verge - 9, 5, 3, "#e03131");
  rect(x + 1, verge - 6, 1, 6, steel);
  rect(x + 11, verge - 6, 1, 6, steel);
}

function goal(rect: Rect, x: number) {
  rect(x, horizon + 1, 26, 1, "#f8f9fa");
  rect(x, horizon + 1, 1, 10, "#f8f9fa");
  rect(x + 25, horizon + 1, 1, 10, "#f8f9fa");
  for (let line = 3; line < 25; line += 3) {
    rect(x + line, horizon + 2, 1, 9, "rgba(248, 249, 250, 0.35)");
  }
}

function drawFar() {
  const { canvas, rect } = createTileCanvas();
  for (let x = 0; x < width; x += randomInt(8, 14)) {
    disc(rect, x, horizon - 1, randomInt(6, 9), "#8fb8a6");
  }
  for (let x = 4; x < width; x += randomInt(9, 15)) {
    disc(rect, x, horizon, randomInt(4, 6), "#6fa287");
  }
  return canvas;
}

function drawNear() {
  const nearWidth = width * 2;
  const { canvas, rect } = createTileCanvas(nearWidth);
  for (let y = horizon; y < pathTop; y += 3) {
    const color = (y - horizon) % 6 === 0 ? "#6db455" : "#62a84c";
    rect(0, y, nearWidth, 3, color);
  }
  goal(rect, 180);
  goal(rect, 400);
  stand(rect, 60);
  [20, 160, 290, 440].forEach((x) => floodlight(rect, x));
  [216, 236, 330, 350, 370].forEach((x) => hurdle(rect, x));
  return canvas;
}

// Red lanes between a white kerb and the outer edge
function drawGround() {
  const { canvas, rect } = createTileCanvas();
  rect(0, verge, width, pathTop - verge, "#62a84c");
  rect(0, pathTop, width, height - pathTop, "#c0553c");
  for (let i = 0; i < 170; i++) {
    const color = i % 2 === 0 ? "#cd674d" : "#ac4833";
    rect(
      randomInt(0, width - 1),
      randomInt(pathTop + 2, height - 8),
      1,
      1,
      color,
    );
  }
  rect(0, pathTop, width, 2, "#f1f3f5");
  for (let y = pathTop + 11; y < height - 8; y += 10) {
    rect(0, y, width, 1, "#eecfc4");
  }
  rect(0, height - 6, width, 1, "#f1f3f5");
  rect(0, height - 5, width, 5, "#62a84c");
  return canvas;
}

export function createTrackLayers(): SceneryLayer[] {
  return [
    { canvas: drawFar(), parallax: PARALLAX.far },
    { canvas: drawNear(), parallax: PARALLAX.near },
    { canvas: drawGround(), parallax: PARALLAX.ground },
  ];
}
