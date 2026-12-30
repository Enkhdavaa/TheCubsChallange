import { readItem, writeItem } from "../../helper/storage.ts";

// Pixel art worn on the head: "." is clear, x and y count from the top left
// of the head picture in runnerArt.ts
export interface Headwear {
  rows: string[];
  palette: Record<string, string>;
  x: number;
  y: number;
}

export interface Outfit {
  id: string;
  name: string;
  // Stars over all runs together that unlock it; 0 is free for everyone
  starsNeeded: number;
  shirt: string;
  shirtLight: string;
  shirtShade: string;
  shorts: string;
  shortsShade: string;
  shoe: string;
  shoeShade: string;
  headwear?: Headwear;
  // A tracksuit, whistle and stopwatch instead of a race number
  isCoach?: boolean;
  // A jacket, backpack and walking pole instead of a race number
  isHiker?: boolean;
  // Holds the club flag in the raised hand
  hasFlag?: boolean;
}

// In the order they unlock
export const OUTFITS: Outfit[] = [
  {
    id: "club",
    name: "Club kit",
    starsNeeded: 0,
    shirt: "#12805f",
    shirtLight: "#1fa67d",
    shirtShade: "#0b5a43",
    shorts: "#26324a",
    shortsShade: "#18202f",
    shoe: "#f03e3e",
    shoeShade: "#a82424",
  },
  {
    id: "santa",
    name: "Santa hat",
    starsNeeded: 0,
    shirt: "#c92a2a",
    shirtLight: "#e8504f",
    shirtShade: "#8f1d1d",
    shorts: "#2b2320",
    shortsShade: "#1a1513",
    shoe: "#2f9e44",
    shoeShade: "#1f6b2e",
    headwear: {
      rows: [
        "....rrrr.....",
        "..rrrrrrr....",
        ".rrdrrrrrrr..",
        "wwdrrrrrrrrr.",
        "wwwwwwwwwwwww",
        ".wwwwwwwwwwww",
      ],
      palette: { r: "#e03131", d: "#a82424", w: "#ffffff" },
      x: -1,
      y: -3,
    },
  },
  {
    id: "retro",
    name: "Headband",
    starsNeeded: 0,
    shirt: "#ffd43b",
    shirtLight: "#ffe98a",
    shirtShade: "#d9a406",
    shorts: "#1971c2",
    shortsShade: "#0f4a82",
    shoe: "#f8f9fa",
    shoeShade: "#adb5bd",
    headwear: {
      rows: ["bbbbbbbbbbbb", "wwwwwwwwwwww"],
      palette: { b: "#1971c2", w: "#ffffff" },
      x: 0,
      y: 2,
    },
  },
  {
    id: "night",
    name: "Night run",
    starsNeeded: 2,
    shirt: "#343a40",
    shirtLight: "#c0eb75",
    shirtShade: "#212529",
    shorts: "#212529",
    shortsShade: "#121416",
    shoe: "#94d82d",
    shoeShade: "#5c940d",
    headwear: {
      rows: ["..........ll.", "kkkkkkkkkklyy", "..........ll."],
      palette: { k: "#343a40", l: "#ced4da", y: "#fff3bf" },
      x: 0,
      y: 1,
    },
  },
  {
    id: "orange",
    name: "Oranje",
    starsNeeded: 4,
    shirt: "#f76707",
    shirtLight: "#ff922b",
    shirtShade: "#bf4b00",
    shorts: "#f8f9fa",
    shortsShade: "#adb5bd",
    shoe: "#1c4fa0",
    shoeShade: "#123568",
    headwear: {
      // A cap with the Dutch flag's colors
      rows: [
        "..ooooooo....",
        ".ooooooooo...",
        ".rrrrrrrrr...",
        ".wwwwwwwwwooo",
        ".bbbbbbbbbooo",
      ],
      palette: { o: "#f76707", r: "#c92a2a", w: "#ffffff", b: "#1c4fa0" },
      x: 0,
      y: -2,
    },
  },
  {
    id: "gold",
    name: "Champion",
    starsNeeded: 6,
    shirt: "#f1f3f5",
    shirtLight: "#ffd43b",
    shirtShade: "#ced4da",
    shorts: "#6741d9",
    shortsShade: "#432a91",
    shoe: "#ffd43b",
    shoeShade: "#d9a406",
    headwear: {
      rows: [
        "y...y...y",
        "yy.yyy.yy",
        "yyyyyyyyy",
        "yryybyyry",
        "ddddddddd",
      ],
      palette: { y: "#ffd43b", d: "#d9a406", r: "#e03131", b: "#4dabf7" },
      x: 2,
      y: -3,
    },
  },
];

const storageKey = "cubs-run:outfit";
const savedId = readItem(storageKey);
let selected = OUTFITS.find(({ id }) => id === savedId) ?? OUTFITS[0];
const listeners: ((outfit: Outfit) => void)[] = [];

export function getOutfit() {
  return selected;
}

export function selectOutfit(outfit: Outfit) {
  if (outfit === selected) {
    return;
  }
  selected = outfit;
  writeItem(storageKey, outfit.id);
  listeners.forEach((listener) => listener(outfit));
}

export function onOutfitChange(listener: (outfit: Outfit) => void) {
  listeners.push(listener);
}
