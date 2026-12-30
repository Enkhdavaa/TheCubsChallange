import * as THREE from "three";
import { getCameraBounds } from "./camera.ts";
import { SETTINGS } from "./settings.ts";

const { PLAYER_FEET_OFFSET, PLAYER_HITBOX } = SETTINGS;

// World units; the world is 9 units tall, centered on 0
const runnerY = -3.15;
// Distance from the left edge, so there is room to see what is coming
const runnerOffsetX = 1.6;
// Gap between the runner's head (hitbox top) and the pickup lane
const pickupLaneGap = 0.45;

// The line the runner's feet touch
export const GROUND_Y = runnerY - PLAYER_FEET_OFFSET;

// The far edge of the road, where lights and signs stand
export const ROAD_BACK_Y = -2.7;

// Pickups float just out of reach, so only a jump collects them; the high
// ones need a held jump (a quick hop rises about 0.9, a held one 1.6)
export const PICKUP_LANE_BOTTOM_Y = runnerY + PLAYER_HITBOX.top + pickupLaneGap;

export const HIGH_PICKUP_LANE_BOTTOM_Y = runnerY + PLAYER_HITBOX.top + 1.2;

export const getCharacterPosition = () => {
  const { left } = getCameraBounds();
  return new THREE.Vector3(left + runnerOffsetX, runnerY, 0);
};
