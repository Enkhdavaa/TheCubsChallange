import * as THREE from "three";
import { scene } from "../scene.ts";
import { getDeltaTime } from "../helper/frameCallback.ts";
import { SETTINGS } from "../settings.ts";

// One looping animation: frames side by side in a texture
export class SpriteFlipBook {
  // Hears the number of each frame as it appears
  public onFrame: ((frame: number) => void) | null = null;

  private map: THREE.Texture;
  private sprite: THREE.Sprite;
  private frame = 0;
  // Seconds the current frame has been up
  private elapsedTime = 0;

  constructor(
    texture: THREE.Texture,
    private frameCount: number,
    // Seconds for all frames together
    private duration: number,
  ) {
    this.map = texture;
    this.map.repeat.set(1 / frameCount, 1);

    this.sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.map }));
    this.sprite.scale.set(
      SETTINGS.MAIN_CHARACTER_SCALE,
      SETTINGS.MAIN_CHARACTER_SCALE,
      1,
    );
    this.sprite.visible = false;
    scene.add(this.sprite);
  }

  public setDuration(duration: number) {
    this.duration = duration;
  }

  public setPosition(x: number, y: number, z: number) {
    this.sprite.position.set(x, y, z);
  }

  public getPosition(): THREE.Vector3 {
    return this.sprite.position;
  }

  public setTint(color: THREE.ColorRepresentation) {
    this.sprite.material.color.set(color);
  }

  public setOpacity(opacity: number) {
    this.sprite.material.opacity = opacity;
  }

  public hide() {
    this.sprite.visible = false;
  }

  // Starts from the first frame
  public show() {
    this.sprite.visible = true;
    this.elapsedTime = 0;
    this.setFrame(0);
  }

  // Picks the frame by hand: 0 is the first, 1 the last
  public showAt(progress: number) {
    const frame = Math.floor(progress * this.frameCount);
    this.setFrame(Math.min(this.frameCount - 1, frame));
  }

  public update() {
    this.elapsedTime += getDeltaTime();
    if (this.elapsedTime >= this.duration / this.frameCount) {
      this.elapsedTime = 0;
      this.setFrame((this.frame + 1) % this.frameCount);
    }
  }

  private setFrame(frame: number) {
    this.frame = frame;
    this.map.offset.x = frame / this.frameCount;
    this.onFrame?.(frame);
  }
}
