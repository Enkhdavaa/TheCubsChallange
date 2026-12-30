import * as THREE from "three";
import { RepeatingImagePosition } from "./repeatingImagePosition.ts";
import { addFrameCallback, getDeltaTime } from "../helper/frameCallback.ts";
import { addResizeCallback } from "../helper/resizeCallback.ts";
import { SETTINGS } from "../settings.ts";

// Pieces across the view, so terrain.ts can bend the strip over a hill
const segments = 64;
// World units the bottom row of pixels carries on below the image, for when
// a hill lifts it or the view reaches lower
const skirtHeight = 12;

interface CreateRepeatingImageOptions {
  texture: THREE.Texture;
  camera: THREE.OrthographicCamera;
  scene: THREE.Scene;
  // World size of one copy of the image
  tileWidth: number;
  height: number;
  position: RepeatingImagePosition;
  // 1 moves with the ground, lower values drift slower (further away)
  parallax?: number;
  // World units per second
  getSpeed?: () => number;
  zOffset?: number;
}

// A strip that repeats the image across the view and scrolls it
export function createRepeatingImage({
  texture,
  camera,
  scene,
  tileWidth,
  height,
  position,
  parallax = 1,
  getSpeed,
  zOffset = -1,
}: CreateRepeatingImageOptions): THREE.Mesh {
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;

  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;

  // A unit-wide plane, stretched to the view width on resize. Its three rows
  // of points are the top and bottom of the image and the end of the skirt
  const geometry = new THREE.PlaneGeometry(1, height, segments, 2);
  const { position: points, uv } = geometry.attributes;
  const bottomRow = 0.25 / (texture.image as HTMLCanvasElement).height;
  for (let i = 0; i <= segments; i++) {
    const bottom = segments + 1 + i;
    const skirt = bottom + segments + 1;
    points.setY(bottom, -height / 2);
    points.setY(skirt, -height / 2 - skirtHeight);
    uv.setY(bottom, bottomRow);
    uv.setY(skirt, bottomRow);
  }

  const material = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    depthTest: true,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;

  const fitToView = () => {
    const viewWidth = camera.right - camera.left;
    const viewHeight = camera.top - camera.bottom;

    let y = camera.bottom + viewHeight / 2;
    if (position === RepeatingImagePosition.BOTTOM) {
      // The bottom of the world, which on tall screens isn't the view's
      y = -SETTINGS.VIEW_HEIGHT / 2 + height / 2;
    } else if (position === RepeatingImagePosition.TOP) {
      y = camera.top - height / 2;
    }

    // Keep the image's proportions; a wider view shows more copies
    texture.repeat.set(viewWidth / tileWidth, 1);
    mesh.scale.x = viewWidth;
    mesh.position.set(camera.left + viewWidth / 2, y, zOffset);
    mesh.updateMatrix();
  };

  fitToView();
  addResizeCallback(fitToView);

  scene.add(mesh);

  if (getSpeed) {
    addFrameCallback(() => {
      const distance = getSpeed() * parallax * getDeltaTime();
      texture.offset.x = (texture.offset.x + distance / tileWidth) % 1;
    });
  }

  return mesh;
}
