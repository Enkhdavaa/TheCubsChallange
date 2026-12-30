import * as THREE from "three";
import { SETTINGS } from "./settings.ts";

const {
  VIEW_HEIGHT,
  MIN_ASPECT,
  MAX_ASPECT,
  TALL_VIEW_WIDTH,
  MIN_TALL_ASPECT,
  TALL_CONTROLS_SHARE,
} = SETTINGS;

export function getViewAspect(): number {
  const windowAspect = globalThis.innerWidth / globalThis.innerHeight;
  if (windowAspect < 1) {
    return Math.max(MIN_TALL_ASPECT, windowAspect);
  }
  return Math.min(MAX_ASPECT, Math.max(MIN_ASPECT, windowAspect));
}

// A phone held upright, or a window that narrow
export function isTallView() {
  return getViewAspect() < 1;
}

const orthoCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 1000);
setCameraAspect(getViewAspect());

orthoCamera.position.z = 10;

export function setCameraAspect(aspect: number) {
  const isTall = aspect < 1;
  const height = isTall ? TALL_VIEW_WIDTH / aspect : VIEW_HEIGHT;
  const halfWidth = (height * aspect) / 2;
  orthoCamera.left = -halfWidth;
  orthoCamera.right = halfWidth;
  // Extra height goes to the sky, and to the buttons below the road
  orthoCamera.bottom = -VIEW_HEIGHT / 2 -
    (isTall ? height * TALL_CONTROLS_SHARE : 0);
  orthoCamera.top = orthoCamera.bottom + height;
  orthoCamera.updateProjectionMatrix();
}

export function getCameraBounds() {
  const left = orthoCamera.left + orthoCamera.position.x;
  const right = orthoCamera.right + orthoCamera.position.x;
  const top = orthoCamera.top + orthoCamera.position.y;
  const bottom = orthoCamera.bottom + orthoCamera.position.y;

  return { left, right, top, bottom };
}

// True once the box has scrolled past the left edge; the margin covers
// art that sticks out beyond a hitbox
export function isPastLeftEdge(box: THREE.Box3, margin = 1): boolean {
  return box.max.x < getCameraBounds().left - margin;
}

export const orthographicCamera = orthoCamera;
