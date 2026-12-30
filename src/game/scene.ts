import * as THREE from "three";
import {
  getViewAspect,
  isTallView,
  orthographicCamera,
  setCameraAspect,
} from "./camera.ts";
import { notifyResize } from "./helper/resizeCallback.ts";
import { getDeltaTime, setRenderCallback } from "./helper/frameCallback.ts";
import { prefersReducedMotion } from "./helper/reducedMotion.ts";
import { SETTINGS } from "./settings.ts";

globalThis.addEventListener("resize", () => {
  resizeCanvas();
});

// Scene
export const scene = new THREE.Scene();
scene.add(orthographicCamera);

// Renderer
const container = document.querySelector<HTMLElement>(".game")!;
const canvas = document.querySelector<HTMLCanvasElement>("canvas.webgl")!;
const renderer = new THREE.WebGLRenderer({
  canvas: canvas,
  antialias: false,
  alpha: false,
});

renderer.setClearColor(0x000000, 1);

// Uploads a loaded texture to the GPU now, so the first frame that
// shows it doesn't stall
export function preloadTexture(texture: THREE.Texture) {
  renderer.initTexture(texture);
}

resizeCanvas();

let shakeStrength = 0;
let shakeDuration = 0;
let shakeTimeLeft = 0;

// Rattles the picture for a moment; strength is in world units
export function shakeCamera(strength: number, seconds: number) {
  if (!prefersReducedMotion()) {
    shakeStrength = strength;
    shakeDuration = seconds;
    shakeTimeLeft = seconds;
  }
}

// Changes the scene only while it's drawn; see terrain.ts
let renderPass: { before: () => void; after: () => void } | null = null;

export function setRenderPass(pass: { before: () => void; after: () => void }) {
  renderPass = pass;
}

// Rendered in the same frame loop as the updates, after them
setRenderCallback(() => {
  renderPass?.before();
  render();
  renderPass?.after();
});

function render() {
  if (shakeTimeLeft <= 0) {
    renderer.render(scene, orthographicCamera);
    return;
  }

  // Moved only while drawing, so nothing else notices. Zooming in by the
  // same amount keeps the edges of the scenery out of view
  shakeTimeLeft -= getDeltaTime();
  const offset = shakeStrength * Math.max(0, shakeTimeLeft / shakeDuration);
  const camera = orthographicCamera;
  camera.position.x = (Math.random() * 2 - 1) * offset;
  camera.position.y = (Math.random() * 2 - 1) * offset;
  camera.zoom = 1 + (offset * 2) / (SETTINGS.VIEW_HEIGHT - offset * 2);
  camera.updateProjectionMatrix();
  renderer.render(scene, camera);
  camera.position.x = 0;
  camera.position.y = 0;
  camera.zoom = 1;
  camera.updateProjectionMatrix();
}

function resizeCanvas() {
  const winW = globalThis.innerWidth;
  const winH = globalThis.innerHeight;
  const aspect = getViewAspect();

  let viewWidth, viewHeight;

  if (winW / winH > aspect) {
    viewHeight = winH;
    viewWidth = viewHeight * aspect;
  } else {
    viewWidth = winW;
    viewHeight = viewWidth / aspect;
  }

  viewWidth = Math.floor(viewWidth);
  viewHeight = Math.floor(viewHeight);

  // The container holds the canvas and the HUD overlays
  container.style.width = `${viewWidth}px`;
  container.style.height = `${viewHeight}px`;

  renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio, 2));
  renderer.setSize(viewWidth, viewHeight);

  setCameraAspect(aspect);
  container.classList.toggle("is-tall", isTallView());
  notifyResize();
}
