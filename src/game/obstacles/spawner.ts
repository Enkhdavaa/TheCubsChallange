import { ObstacleManager } from "./obstracleManager.ts";
import { ItemObstacle } from "./itemObstacle.ts";
import { RoadObstracle } from "./roadObstracle.ts";
import { getPatternLength, PatternItem, pickPattern } from "./patterns.ts";
import { getDeltaTime } from "../helper/frameCallback.ts";
import { getCameraBounds } from "../camera.ts";
import { course, getHillSpeedFactor } from "../course.ts";
import { getWorldSpeed } from "../pace.ts";
import { getCharacterPosition } from "../positions.ts";
import { mainCharacter } from "../characters/main/mainCharacter.ts";
import { runState } from "../runState.ts";
import { SETTINGS } from "../settings.ts";

// Seconds before the first obstacle, so the start is calm
const FIRST_SPAWN_DELAY = 1.5;
// Shortest wait between patterns at the easiest and the hardest moment,
// plus up to a bit extra
const EASY_INTERVAL = 1.7;
const HARD_INTERVAL = 0.9;
const EXTRA_INTERVAL = 0.8;
// World units between patterns: room to land and jump again at any pace
const MIN_GAP = 5;
// No obstacles this close to a crossing or the finish line
const CLEARANCE = 4;
// Slower than this (walking up a hill) there isn't time to jump clear of
// wide obstacles, so only narrow ones go where the runner might be that slow
const MIN_SPEED_FOR_WIDE_PATTERNS = 4.1;

function pickRandom<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

export class Spawner {
  private elapsed = 0;
  private nextSpawnTime = FIRST_SPAWN_DELAY;
  // Where along the course the last pattern ended
  private lastEndUnits = 0;
  private hasShownHighPickup = false;

  // onFirstHighPickup is when to explain holding the jump
  constructor(
    private obstacleManager: ObstacleManager,
    private onFirstHighPickup: () => void,
  ) {}

  public reset() {
    this.elapsed = 0;
    this.nextSpawnTime = FIRST_SPAWN_DELAY;
    this.lastEndUnits = 0;
    this.hasShownHighPickup = false;
  }

  public update() {
    // Nothing new comes while the runner stands still
    if (runState.phase !== "running" || mainCharacter.getWorldSpeed() === 0) {
      return;
    }

    this.elapsed += getDeltaTime();
    if (this.elapsed >= this.nextSpawnTime) {
      this.spawn();
    }
  }

  // Rises along the course, so the end of a run is the busiest
  private getDifficulty() {
    const { start, finish } = course.level.difficulty;
    return start + (finish - start) * runState.getProgress();
  }

  private spawn() {
    // Start off screen far enough that the edge marker shows for a moment
    const { right } = getCameraBounds();
    const leadDistance = mainCharacter.getWorldSpeed() *
      SETTINGS.WARNING_LEAD_TIME;
    const startX = right + leadDistance;
    const startUnits = runState.getDistanceUnits() +
      (startX - getCharacterPosition().x);
    if (startUnits < this.lastEndUnits + MIN_GAP) {
      return;
    }

    // The slowest the runner could be when it gets there: walking that hill
    const slowest = getWorldSpeed("walk") *
      getHillSpeedFactor(course.getGrade(startUnits));
    const difficulty = this.getDifficulty();
    const pattern = pickPattern(
      difficulty,
      slowest < MIN_SPEED_FOR_WIDE_PATTERNS,
      // In a Turbo repeat the pace is challenge enough
      course.isInRepeat(startUnits),
    );
    const endUnits = startUnits + getPatternLength(pattern);

    this.elapsed = 0;
    this.nextSpawnTime = EASY_INTERVAL +
      (HARD_INTERVAL - EASY_INTERVAL) * difficulty +
      Math.random() * EXTRA_INTERVAL;
    if (!course.isClear(startUnits, endUnits, CLEARANCE)) {
      return;
    }

    this.lastEndUnits = endUnits;
    pattern.items.forEach((item) => {
      this.obstacleManager.addObstacle(
        this.createObstacle(item, startX + item.at),
      );
    });

    if (!this.hasShownHighPickup && pattern.items.some(({ type }) => type === "high")) {
      this.hasShownHighPickup = true;
      this.onFirstHighPickup();
    }
  }

  // Each level has its own good habits, setbacks and ground hazards
  private createObstacle({ type }: PatternItem, centerX: number) {
    const { pickups, setbacks, roadIcons } = course.level;
    switch (type) {
      case "pickup":
        return new ItemObstacle(pickRandom(pickups), "pickup", centerX);
      case "high":
        return new ItemObstacle(pickRandom(pickups), "high", centerX);
      case "setback":
        return new ItemObstacle(pickRandom(setbacks), "setback", centerX);
      case "road":
        return new RoadObstracle(pickRandom(roadIcons), centerX);
    }
  }
}
