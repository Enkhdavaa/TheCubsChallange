import * as THREE from "three";
import { scene } from "../scene.ts";
import { getCameraBounds } from "../camera.ts";
import { getElapsedTime } from "../helper/frameCallback.ts";
import { SETTINGS } from "../settings.ts";
import { IObstacle, ObstacleKind } from "./interfaces.ts";
import { OBSTACLE_COLORS } from "./obstacleColors.ts";
import { createPixelArtTexture } from "../helper/pixelArt.ts";

export interface SpriteObstacleOptions {
  name: string;
  kind: ObstacleKind;
  energy: number;
  texture: THREE.Texture;
  width: number;
  height: number;
  // X of the middle of the image when it spawns
  centerX: number;
  // Y where the bottom of the image sits
  bottomY: number;
  // Collision box size relative to the image; below 1 is more forgiving
  hitboxScale?: { x: number; y: number };
  // Bobs up and down a little; only the picture, not the hitbox
  isFloating?: boolean;
  // Tilts with the slope of the road
  liesOnRoad?: boolean;
}

// World units and radians per second
const bobHeight = 0.05;
const bobSpeed = 5;

const markerSize = 0.6;
const markerInset = 0.4;
const markerTextures = new Map<ObstacleKind, THREE.CanvasTexture>();

// Left-pointing pixel arrow: "#" is the outline, "o" the fill
const MARKER_ART = [
  "....##",
  "...#o#",
  "..#oo#",
  ".#ooo#",
  "#oooo#",
  ".#ooo#",
  "..#oo#",
  "...#o#",
  "....##",
];

// A pulsing arrow at the right edge while the obstacle is still off screen
function getMarkerTexture(kind: ObstacleKind) {
  let texture = markerTextures.get(kind);
  if (!texture) {
    texture = createPixelArtTexture(MARKER_ART, {
      "#": "#ffffff",
      o: OBSTACLE_COLORS[kind].background,
    });
    markerTextures.set(kind, texture);
  }
  return texture;
}

export class SpriteObstacle implements IObstacle {
  public name: string;
  public kind: ObstacleKind;
  public energy: number;

  private sprite: THREE.Sprite;
  private marker: THREE.Sprite;
  private box = new THREE.Box3();
  private boxHelper: THREE.Box3Helper | null = null;
  private hitboxSize: THREE.Vector3;
  private hitboxCenter = new THREE.Vector3();
  // From the sprite center to the hitbox center
  private hitboxOffsetY: number;
  private isFloating: boolean;

  constructor({
    name,
    kind,
    energy,
    texture,
    width,
    height,
    centerX,
    bottomY,
    hitboxScale = { x: 1, y: 1 },
    isFloating = false,
    liesOnRoad = false,
  }: SpriteObstacleOptions) {
    this.name = name;
    this.kind = kind;
    this.energy = energy;
    this.isFloating = isFloating;

    this.sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture }));
    this.sprite.scale.set(width, height, 1);
    this.sprite.userData.liesOnRoad = liesOnRoad;

    // The hitbox rests on the bottom of the image
    const centerY = bottomY + height / 2;
    const hitboxHeight = height * hitboxScale.y;
    this.hitboxSize = new THREE.Vector3(width * hitboxScale.x, hitboxHeight, 1);
    this.hitboxOffsetY = bottomY + hitboxHeight / 2 - centerY;

    this.marker = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: getMarkerTexture(kind) }),
    );
    // Keep the art's 2:3 proportions
    this.marker.scale.set(markerSize * (2 / 3), markerSize, 1);

    this.setPosition(centerX, centerY);

    scene.add(this.sprite);
    scene.add(this.marker);

    if (SETTINGS.DEBUG) {
      this.boxHelper = new THREE.Box3Helper(this.box, 0xff0000);
      scene.add(this.boxHelper);
    }
  }

  public getPosition() {
    return this.sprite.position;
  }

  public setPosition(x: number, y: number): void {
    this.sprite.position.set(x, y, 0);
    this.hitboxCenter.set(x, y + this.hitboxOffsetY, 0);
    this.box.setFromCenterAndSize(this.hitboxCenter, this.hitboxSize);
    if (this.isFloating) {
      // Moving the anchor leaves the position itself alone
      const bob = Math.sin(getElapsedTime() * bobSpeed + x * 0.5) * bobHeight;
      this.sprite.center.y = 0.5 - bob / this.sprite.scale.y;
    }
    this.updateMarker();
  }

  public getBoundingBox() {
    return this.box;
  }

  private updateMarker() {
    const { right } = getCameraBounds();
    const imageLeft = this.sprite.position.x - this.sprite.scale.x / 2;
    const isComing = imageLeft > right;

    this.marker.visible = isComing;
    if (isComing) {
      this.marker.position.set(
        right - markerInset,
        this.sprite.position.y,
        0.5,
      );
      this.marker.material.opacity =
        0.65 + 0.35 * Math.sin(getElapsedTime() * 12);
    }
  }

  public dispose() {
    scene.remove(this.sprite);
    scene.remove(this.marker);

    // Textures are shared between obstacles, so only materials are disposed
    this.sprite.material.dispose();
    this.marker.material.dispose();

    if (this.boxHelper) {
      scene.remove(this.boxHelper);
      this.boxHelper.geometry.dispose();
      (this.boxHelper.material as THREE.LineBasicMaterial).dispose();
    }
  }
}
