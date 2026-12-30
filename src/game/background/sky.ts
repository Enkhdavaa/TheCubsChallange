import * as THREE from "three";
import { scene } from "../scene.ts";
import { addFrameCallback, getDeltaTime } from "../helper/frameCallback.ts";
import { getCameraBounds } from "../camera.ts";
import { sceneryTint } from "./atmosphere.ts";
import { mainCharacter } from "../characters/main/mainCharacter.ts";

// Clouds drift slowly on their own and a little faster while running
const clouds = [
  {
    sprite: createPixelSprite(
      "sprites/clouds/cloud1.png",
      [-2, 2.5, -2],
      [2, 1, 1],
    ),
    drift: 0.25,
    parallax: 0.06,
  },
  {
    sprite: createPixelSprite(
      "sprites/clouds/cloud2.png",
      [1, 2.8, -2],
      [1.5, 0.8, 1],
    ),
    drift: 0.15,
    parallax: 0.04,
  },
  // Only in view on tall screens
  {
    sprite: createPixelSprite(
      "sprites/clouds/cloud2.png",
      [-3.5, 5.6, -2],
      [2.2, 1.1, 1],
    ),
    drift: 0.2,
    parallax: 0.05,
  },
  {
    sprite: createPixelSprite(
      "sprites/clouds/cloud1.png",
      [2.5, 7.4, -2],
      [2.4, 1.2, 1],
    ),
    drift: 0.12,
    parallax: 0.03,
  },
];

function createPixelSprite(
  url: string,
  position: [number, number, number],
  scale: [number, number, number],
) {
  const texture = new THREE.TextureLoader().load(url);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.colorSpace = THREE.SRGBColorSpace;

  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
  });
  const sprite = new THREE.Sprite(material);
  material.color = sceneryTint;
  sprite.userData.isSky = true;
  sprite.position.set(...position);
  sprite.scale.set(...scale);
  return sprite;
}

function animate() {
  const { left, right } = getCameraBounds();
  const worldSpeed = mainCharacter.getWorldSpeed();

  clouds.forEach(({ sprite, drift, parallax }) => {
    sprite.position.x -= (drift + worldSpeed * parallax) * getDeltaTime();

    // Loop clouds back in from the right
    const halfWidth = sprite.scale.x / 2;
    if (sprite.position.x < left - halfWidth) {
      sprite.position.x = right + halfWidth;
    }
  });
}

clouds.forEach(({ sprite }) => scene.add(sprite));

export const addSkyPlaneToScene = () => {
  addFrameCallback(animate);
};
