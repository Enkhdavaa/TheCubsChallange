import { drawScenery } from "./background/background.ts";
import { getOutfit } from "./characters/main/outfits.ts";
import { paintFrame } from "./characters/main/runnerFlipBook.ts";
import {
  drawRunnerAnimation,
  FRAME_SIZE,
} from "./characters/main/runnerArt.ts";
import { PIXEL_FONT } from "./helper/pixelFont.ts";
import { isRace, Level } from "./levels.ts";
import { formatDuration } from "./pace.ts";

// A picture of the result to send to friends, drawn from the same pixel art
const width = 1200;
const height = 630;
const artScale = 4;
const runnerScale = 9;

const ink = "#10131c";
const highlight = "#ffd43b";

const STAR = [
  "....#....",
  "...###...",
  "...###...",
  "#########",
  ".#######.",
  "..#####..",
  "..#####..",
  ".###.###.",
  ".#.....#.",
];

export interface ShareResult {
  level: Level;
  seconds: number;
  stars: number;
}

export function getShareText({ level, seconds, stars }: ShareResult) {
  const starText = "★".repeat(stars) + "☆".repeat(3 - stars);
  return `I ran the ${level.name} in ${
    formatDuration(seconds)
  } ${starText} in The Cubs Run Club. ${
    isRace(level) ? "Can you beat me?" : "Come run with us!"
  }`;
}

export function createShareImage(result: ShareResult): Promise<Blob | null> {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;

  // The course behind everything, standing on the bottom edge
  ctx.fillStyle = "#97cbe8";
  ctx.fillRect(0, 0, width, height);
  drawScenery[result.level.scenery]().forEach(({ canvas: layer }) => {
    const layerWidth = layer.width * artScale;
    const layerHeight = layer.height * artScale;
    for (let x = 0; x < width; x += layerWidth) {
      ctx.drawImage(layer, x, height - layerHeight, layerWidth, layerHeight);
    }
  });

  const runner = drawRunnerAnimation("cheer", getOutfit())[2];
  paintFrame(
    ctx,
    runner,
    20,
    height - FRAME_SIZE * runnerScale + 20,
    runnerScale,
  );

  // Text on a panel like the game's own cards
  const left = 460;
  const top = 60;
  const panelWidth = 680;
  const panelHeight = 400;
  ctx.fillStyle = "#f1f3f5";
  ctx.fillRect(left - 6, top - 6, panelWidth + 12, panelHeight + 12);
  ctx.fillStyle = "#1b2232";
  ctx.fillRect(left, top, panelWidth, panelHeight);

  const middle = left + panelWidth / 2;
  const text = (value: string, y: number, size: number, color: string) => {
    ctx.font = `${size}px ${PIXEL_FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = ink;
    ctx.fillText(value, middle + 4, y + 4);
    ctx.fillStyle = color;
    ctx.fillText(value, middle, y);
  };
  text("The Cubs Run Club", top + 55, 60, "#ffffff");
  text(result.level.name, top + 130, 48, "#ced4da");
  text(formatDuration(result.seconds), top + 225, 130, highlight);

  const starPixel = 8;
  const starStep = STAR.length * starPixel + 28;
  for (let i = 0; i < 3; i++) {
    const x = middle - starStep * 1.5 + 14 + i * starStep;
    ctx.fillStyle = i < result.stars ? highlight : "#495057";
    STAR.forEach((row, y) => {
      [...row].forEach((cell, column) => {
        if (cell === "#") {
          ctx.fillRect(
            x + column * starPixel,
            top + 305 + y * starPixel,
            starPixel,
            starPixel,
          );
        }
      });
    });
  }

  return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
}

export interface ShareOutcome {
  // What happened instead of the share menu
  isSaved: boolean;
  isCopied: boolean;
}

// Opens the phone's share menu; where there is none, saves the picture and
// copies the text instead
export async function shareResult(
  text: string,
  image: Blob | null,
): Promise<ShareOutcome> {
  const url = location.origin + location.pathname;
  const files = image
    ? [new File([image], "cubs-run-club.png", { type: "image/png" })]
    : [];
  const canShareFiles = files.length > 0 && navigator.canShare?.({ files });

  if (typeof navigator.share === "function") {
    try {
      await navigator.share({ text, url, ...(canShareFiles ? { files } : {}) });
      return { isSaved: false, isCopied: false };
    } catch (error) {
      if ((error as Error).name === "AbortError") {
        return { isSaved: false, isCopied: false };
      }
      // Not allowed here: fall through to saving
    }
  }

  if (image) {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(image);
    link.download = "cubs-run-club.png";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
  }
  let isCopied = false;
  try {
    await navigator.clipboard.writeText(`${text} ${url}`);
    isCopied = true;
  } catch {
    // Not allowed here; the picture has the result too
  }
  return { isSaved: image !== null, isCopied };
}
