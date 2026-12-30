import * as THREE from "three";
import { getCameraBounds } from "../camera.ts";
import { course } from "../course.ts";
import { effort } from "../effort.ts";
import { getDeltaTime } from "../helper/frameCallback.ts";
import { prefersReducedMotion } from "../helper/reducedMotion.ts";
import { Scenery } from "../levels.ts";
import { IObstacle } from "../obstacles/interfaces.ts";
import { OBSTACLE_COLORS } from "../obstacles/obstacleColors.ts";
import { getCharacterPosition, GROUND_Y } from "../positions.ts";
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

// Seconds of confetti after finishing, and pieces per second
const confettiDuration = 4;
const confettiRate = 45;

const random = (min: number, max: number) => min + Math.random() * (max - min);
const pick = <T>(items: T[]) => items[Math.floor(Math.random() * items.length)];

class Effects {
  private confettiTimeLeft = 0;
  private confettiDue = 0;
  private sweatDue = 0;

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
