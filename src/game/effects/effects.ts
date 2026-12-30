import * as THREE from "three";
import { getCameraBounds } from "../camera.ts";
import { course } from "../course.ts";
import { effort } from "../effort.ts";
import { mainCharacter } from "../characters/main/mainCharacter.ts";
import { getDeltaTime } from "../helper/frameCallback.ts";
import { intervals } from "../intervals.ts";
import { prefersReducedMotion } from "../helper/reducedMotion.ts";
import { Scenery } from "../levels.ts";
import { IObstacle } from "../obstacles/interfaces.ts";
import { OBSTACLE_COLORS } from "../obstacles/obstacleColors.ts";
import { getCharacterPosition, GROUND_Y } from "../positions.ts";
import { SETTINGS } from "../settings.ts";
import { runState } from "../runState.ts";
import { shakeCamera } from "../scene.ts";
import { particles } from "./particles.ts";

// A little lighter than each path, so the dust shows
const DUST_COLORS: Record<Scenery, string[]> = {
  park: ["#d9c8a0", "#c4b083", "#e8dcbc"],
  city: ["#9aa0a6", "#7d838a"],
  track: ["#e08a6f", "#cd674d", "#efb09c"],
  trail: ["#b08a62", "#9a7350", "#c7a27a"],
};

// What flies up when the runner hits something on the road
const SPLASH_COLORS: Record<string, string[]> = {
  puddle: ["#4dabf7", "#a5d8ff", "#ffffff"],
  mud: ["#5c3d22", "#7a5230", "#3f2915"],
  rocks: ["#868e96", "#adb5bd", "#495057"],
  banana: ["#ffd43b", "#fab005", "#fff3bf"],
};

const CONFETTI_COLORS = [
  "#ffd43b",
  "#ff6b6b",
  "#51cf66",
  "#4dabf7",
  "#ffffff",
  "#12805f",
];

// From the hottest, right behind the shoes, to the tips
const FIRE_COLORS = ["#ffd43b", "#ffa94d", "#ff6b35", "#e03131"];
// Flames and speed lines per second while in Turbo
const fireRate = 90;
const calmFireRate = 30;
const streakRate = 9;
// Seconds between two puffs of breath while resting
const breathSeconds = 0.75;

// Seconds of confetti after finishing, and pieces per second
const confettiDuration = 4;
const confettiRate = 45;

const random = (min: number, max: number) => min + Math.random() * (max - min);
const pick = <T>(items: T[]) => items[Math.floor(Math.random() * items.length)];

class Effects {
  private confettiTimeLeft = 0;
  private confettiDue = 0;
  private sweatDue = 0;
  private fireDue = 0;
  private streaksDue = 0;
  private breathDue = 0;

  // A puff behind the foot; bigger puffs for jumping and landing
  public dust(count: number, power = 1) {
    const { x } = getCharacterPosition();
    for (let i = 0; i < count; i++) {
      particles.add({
        x: x + random(-0.35, 0.1),
        y: GROUND_Y + 0.05,
        speedX: random(-0.6, 0.6) * power,
        speedY: random(0.3, 1.1) * power,
        gravity: 2.5,
        size: random(0.06, 0.13),
        life: random(0.25, 0.5),
        color: pick(DUST_COLORS[course.level.scenery]),
        isOnGround: true,
      });
    }
  }

  // Golden sparks from the feet while in a rhythm
  public sparkSteps() {
    const { x } = getCharacterPosition();
    for (let i = 0; i < 3; i++) {
      particles.add({
        x: x + random(-0.4, 0),
        y: GROUND_Y + random(0.05, 0.25),
        speedX: random(-0.4, 0.2),
        speedY: random(0.4, 1.3),
        gravity: 0,
        size: random(0.06, 0.11),
        life: random(0.35, 0.6),
        color: pick(["#ffd43b", "#fff3bf"]),
        isOnGround: true,
      });
    }
  }

  // Sparkles rise from a good habit; a setback breaks apart
  public collect(obstacle: IObstacle) {
    const { x, y } = obstacle.getPosition();
    const box = obstacle.getBoundingBox();
    const isPickup = obstacle.kind === "pickup";
    const colors = isPickup
      ? ["#ffd43b", "#b2f2bb", "#51cf66", "#ffffff"]
      : SPLASH_COLORS[obstacle.name] ??
        [OBSTACLE_COLORS.hazard.background, "#ff8787", "#ffffff"];

    for (let i = 0; i < 20; i++) {
      particles.add({
        x: random(box.min.x, box.max.x),
        y: y + random(-0.2, 0.2),
        speedX: (isPickup ? 0 : 1.5) + random(-1.8, 1.8),
        speedY: isPickup ? random(0.5, 3) : random(1.5, 4.5),
        gravity: isPickup ? 2 : 11,
        size: random(0.07, 0.15),
        life: random(0.4, 0.75),
        color: pick(colors),
      });
    }
    if (!isPickup) {
      shakeCamera(0.13, 0.25);
    }
  }

  // Ribbon bits from the tape, then confetti from the sky
  public celebrate() {
    const { x, y } = getCharacterPosition();
    for (let i = 0; i < 24; i++) {
      particles.add({
        x: x + random(-0.9, 0.9),
        y: y + random(-0.1, 0.2),
        speedX: random(-1, 3),
        speedY: random(0.5, 3),
        gravity: 5,
        size: random(0.08, 0.14),
        life: random(0.6, 1.1),
        color: "#e03131",
        isFluttering: true,
      });
    }
    this.confettiTimeLeft = prefersReducedMotion() ? 0 : confettiDuration;
  }

  public clear() {
    this.confettiTimeLeft = 0;
    particles.clear();
  }

  public update() {
    this.updateConfetti();
    this.updateSweat();
    if (runState.phase === "running") {
      this.updateFire();
      this.updateBreath();
    }
    particles.update();
  }

  private updateConfetti() {
    if (this.confettiTimeLeft <= 0) {
      return;
    }
    this.confettiTimeLeft -= getDeltaTime();
    this.confettiDue += confettiRate * getDeltaTime();
    const { left, right, top } = getCameraBounds();
    for (; this.confettiDue >= 1; this.confettiDue--) {
      const speedY = random(-3.4, -2);
      particles.add({
        x: random(left, right),
        y: top + 0.1,
        speedX: random(-0.6, 0.6),
        speedY,
        gravity: 0,
        size: random(0.1, 0.18),
        // Until about when it reaches the road
        life: (top - GROUND_Y) / -speedY * random(0.9, 1.1),
        color: pick(CONFETTI_COLORS),
        isFluttering: true,
      });
    }
  }

  // Flames trail from the shoes, also in the air, while in Turbo at the
  // right moment
  private updateFire() {
    if (!intervals.isOnFire()) {
      return;
    }
    const isCalm = prefersReducedMotion();
    const { x, y } = mainCharacter.getPosition();
    const feetY = y - SETTINGS.PLAYER_FEET_OFFSET;

    this.fireDue += getDeltaTime() * (isCalm ? calmFireRate : fireRate);
    for (; this.fireDue >= 1; this.fireDue--) {
      const heat = Math.random();
      particles.add({
        x: x - 0.2 - heat * 0.55,
        y: feetY + random(0.04, 0.34 - heat * 0.12),
        speedX: random(-2.6, -1.2),
        speedY: random(0.1, 0.9),
        gravity: -1.5,
        size: random(0.12, 0.24) * (1.15 - heat * 0.4),
        life: random(0.25, 0.5),
        color: FIRE_COLORS[Math.floor(heat * FIRE_COLORS.length)],
      });
    }

    this.streaksDue += isCalm ? 0 : getDeltaTime() * streakRate;
    for (; this.streaksDue >= 1; this.streaksDue--) {
      particles.add({
        x: x - random(0.5, 1),
        y: y + random(-0.4, 0.6),
        speedX: random(-9, -6),
        speedY: 0,
        gravity: 0,
        size: 0.05,
        stretch: random(8, 14),
        life: random(0.15, 0.25),
        color: "#ffffff",
      });
    }
  }

  // Small clouds of breath between two repeats
  private updateBreath() {
    if (!intervals.isResting()) {
      this.breathDue = 0;
      return;
    }
    this.breathDue += getDeltaTime();
    if (this.breathDue < breathSeconds) {
      return;
    }
    this.breathDue = 0;
    const { x, y } = mainCharacter.getPosition();
    for (let i = 0; i < 4; i++) {
      particles.add({
        x: x + 0.5 + random(0, 0.15),
        y: y + 0.28 + random(-0.05, 0.08),
        speedX: random(0.2, 0.8),
        speedY: random(0.1, 0.4),
        gravity: 0,
        size: random(0.07, 0.13),
        life: random(0.35, 0.6),
        color: pick(["#ffffff", "#e7f5ff"]),
      });
    }
  }

  // Drops fly off the head while out of breath
  private updateSweat() {
    if (!effort.isExhausted) {
      return;
    }
    this.sweatDue += getDeltaTime() * 5;
    const { x, y } = getCharacterPosition();
    for (; this.sweatDue >= 1; this.sweatDue--) {
      particles.add({
        x: x + THREE.MathUtils.randFloat(-0.2, 0.3),
        y: y + 0.5,
        speedX: random(-1.4, -0.4),
        speedY: random(1, 2),
        gravity: 6,
        size: 0.09,
        life: 0.5,
        color: "#74c0fc",
      });
    }
  }
}

export const effects = new Effects();
