import { ClubRunId, COACHES } from "./club.ts";
import { readItem, writeItem } from "./helper/storage.ts";
import { SETTINGS } from "./settings.ts";

export type Scenery = "city" | "park" | "track" | "trail";

export interface Hill {
  km: number;
  // Percent; negative is downhill
  grade: number;
}

// Fast repeats with a rest between each two, after a warm-up. What's left of
// the distance is the cool-down
export interface IntervalPlan {
  warmUpKm: number;
  repeats: number;
  fastKm: number;
  restKm: number;
}

export type LandmarkName =
  | "catharinakerk"
  | "blob"
  | "lichttoren"
  | "witteDame"
  | "strijpS"
  | "evoluon";

export interface Landmark {
  km: number;
  name: LandmarkName;
  // What the runner says on the way past
  message: string;
}

export interface Level {
  id: string;
  name: string;
  distanceKm: number;
  scenery: Scenery;
  // How much one second of play stands for, relative to the Saturday run;
  // longer runs are squeezed more so they don't take ages to play
  timeScale: number;
  // How tricky the items get, from 0 (one at a time) to 1 (long
  // combinations in quick succession), at the start and at the finish
  difficulty: { start: number; finish: number };
  // Fellow Cubs run along at a chatting pace
  isSocial?: boolean;
  // Coffee instead of a crowd at the finish
  endsAtCafe?: boolean;
  // Speed up for this last part, after taking it easy
  pushKm?: number;
  // Light and weather, if not the usual for the scenery
  mood?: "dusk";
  // What the runner says at the start
  greeting?: string;
  // Fast and easy by turns
  intervals?: IntervalPlan;
  // Stands along the course with advice
  coach?: string;
  // The real club run it's like
  clubRun?: ClubRunId;
  // Race time to finish within for a star. Runs without one aren't a race:
  // that star is for the right pace at the right time
  targetSeconds?: number;
  intro: string;
  finishTitle: string;
  // A real-world reference for the finish time
  typicalFinish: string;
  pickups: string[];
  setbacks: string[];
  roadIcons: string[];
  // Where a crossing stops the runner while its light is red
  trafficLightsKm?: number[];
  // The course as stretches of hill and flat, in order
  hills?: Hill[];
  // Landmarks passed once each along the way, in order
  landmarks?: Landmark[];
}

export const LEVELS: Level[] = [
  {
    id: "first-5k",
    // Its id is older than its name; times and stars are stored under it
    name: "Saturday Social",
    distanceKm: 5,
    scenery: "park",
    timeScale: 1,
    difficulty: { start: 0, finish: 0.65 },
    isSocial: true,
    endsAtCafe: true,
    greeting: "Morning, Cubs! Nice and easy.",
    clubRun: "saturday",
    intro:
      "5 km with the Cubs. If you can still chat, it's the right pace. Go too fast and you'll have to stop for breath. Coffee's at the finish!",
    finishTitle: "Well run! Coffee time.",
    typicalFinish: "Most people finish their first 5K in 30 to 40 minutes.",
    pickups: ["Social Run", "Rest Day", "Good Shoes", "Warm-up", "Regular Run"],
    setbacks: ["No Sleep", "No Food", "No Water", "Overdoing It", "Injury"],
    roadIcons: ["banana", "puddle"],
  },
  {
    id: "turbo-tuesday",
    name: "Turbo Tuesday",
    distanceKm: 5,
    scenery: "track",
    timeScale: 1,
    difficulty: { start: 0, finish: 0.4 },
    // Together with a cool-down of 0.3 km this makes 5 km
    intervals: { warmUpKm: 0.8, repeats: 6, fastKm: 0.4, restKm: 0.3 },
    clubRun: "tuesday",
    coach: COACHES.intervals,
    greeting: "Hi Yves!",
    intro:
      `Coach ${COACHES.intervals} has 6 times 400 m in Turbo for you, with a slow jog to Chill in between. Go fast, but save some for all six.`,
    finishTitle: "Turbo Tuesday done!",
    typicalFinish:
      "With intervals the repeats count, not the total time.",
    pickups: ["Turbo Tuesday", "Warm-up", "Good Shoes", "Rest Day"],
    setbacks: ["Overdoing It", "No Sleep", "No Food", "No Water", "Injury"],
    roadIcons: ["banana", "puddle"],
  },
  {
    id: "thursday-run",
    name: "Thursday Run",
    distanceKm: 6,
    scenery: "city",
    mood: "dusk",
    timeScale: 1.2,
    difficulty: { start: 0.1, finish: 0.7 },
    isSocial: true,
    pushKm: 1,
    clubRun: "thursday",
    greeting: "Evening, Cubs! Let's chat.",
    intro:
      "6 km after work with the Cubs. Stay at a chatting pace, nobody gets left behind. In the last km you all speed up and finish strong.",
    finishTitle: "6 km done, Cubs!",
    typicalFinish: "On Thursdays the club runs at about 6:00 per km.",
    pickups: ["Regular Run", "Social Run", "Good Shoes", "Rest Day", "Warm-up"],
    setbacks: ["No Food", "No Run", "Bad Weather", "No Water", "Overdoing It"],
    roadIcons: ["banana", "puddle"],
  },
  {
    id: "city-10k",
    name: "City 10K",
    distanceKm: 10,
    scenery: "city",
    timeScale: 1.6,
    difficulty: { start: 0.2, finish: 0.85 },
    targetSeconds: 68 * 60,
    intro:
      "Twice as far, past Eindhoven's landmarks. Pick a pace you can hold for an hour. Ease off for red lights and use the wait to catch your breath.",
    finishTitle: "You ran a city 10K!",
    typicalFinish: "Most new runners finish a 10K in 60 to 80 minutes.",
    pickups: [
      "Long Run",
      "Turbo Tuesday",
      "Social Run",
      "Water Stop",
      "Regular Run",
    ],
    setbacks: ["Bad Weather", "No Sleep", "No Food", "Overdoing It", "No Run"],
    roadIcons: ["banana", "puddle"],
    trafficLightsKm: [1.5, 3.5, 5.5, 7.5, 9],
    // From the center out west, between the lights
    landmarks: [
      { km: 0.45, name: "catharinakerk", message: "Passing the Catharinakerk" },
      { km: 1, name: "blob", message: "There's the Blob!" },
      {
        km: 2.5,
        name: "lichttoren",
        message: "Lichttoren: where bulbs were tested",
      },
      {
        km: 4.5,
        name: "witteDame",
        message: "Witte Dame: once a Philips factory",
      },
      { km: 6.5, name: "strijpS", message: "Strijp-S, Philips' old works" },
      { km: 8.3, name: "evoluon", message: "The Evoluon looks like a UFO!" },
    ],
  },
  {
    id: "trail-6k",
    name: "Trail 6K",
    distanceKm: 6,
    scenery: "trail",
    timeScale: 1.2,
    difficulty: { start: 0.2, finish: 1 },
    targetSeconds: 46 * 60,
    coach: COACHES.hills,
    greeting: "Hi Bogdan!",
    intro:
      `Coach ${COACHES.hills} takes you over the hills. Choose an effort, not a pace: the same effort is slower uphill. Ease off or walk where it's steep.`,
    finishTitle: "You finished a trail run!",
    typicalFinish:
      "Trail times depend on hills and ground, so compare effort, not pace.",
    pickups: ["Trail Shoes", "Short Steps", "Look Ahead", "Carry Water"],
    setbacks: ["Wrong Shoes", "No Water", "No Sleep", "Injury"],
    roadIcons: ["rocks", "mud"],
    hills: [
      { km: 0.5, grade: 0 },
      { km: 0.6, grade: 6 },
      { km: 0.3, grade: 0 },
      { km: 0.5, grade: -5 },
      { km: 0.4, grade: 0 },
      { km: 0.8, grade: 9 },
      { km: 0.4, grade: 2 },
      { km: 0.6, grade: -7 },
      { km: 0.5, grade: 0 },
      { km: 0.5, grade: 5 },
      { km: 0.4, grade: -4 },
      { km: 0.5, grade: 0 },
    ],
  },
];

// Whether being quick is the point
export function isRace(level: Level) {
  return level.targetSeconds !== undefined;
}

// The time a real runner would have taken for this many seconds of play
export function getRaceSeconds(level: Level, playSeconds: number) {
  return playSeconds * SETTINGS.TIME_SCALE * level.timeScale;
}

const storageKey = "cubs-run:level";
type LevelListener = (level: Level) => void;

const savedIndex = LEVELS.findIndex((level) => level.id === readItem(storageKey));
let selectedIndex = Math.max(0, savedIndex);
const listeners: LevelListener[] = [];

export function getSelectedLevel() {
  return LEVELS[selectedIndex];
}

export function selectLevel(id: string) {
  const index = LEVELS.findIndex((level) => level.id === id);
  if (index < 0 || index === selectedIndex) {
    return;
  }
  selectedIndex = index;
  writeItem(storageKey, id);
  listeners.forEach((listener) => listener(getSelectedLevel()));
}

// +1 is the next level in the list, -1 the previous one
export function shiftLevel(steps: number) {
  const index = Math.max(0, Math.min(LEVELS.length - 1, selectedIndex + steps));
  selectLevel(LEVELS[index].id);
}

export function onLevelChange(listener: LevelListener) {
  listeners.push(listener);
}
