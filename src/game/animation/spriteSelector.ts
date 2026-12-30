import { addFrameCallback, getDeltaTime } from "../helper/frameCallback.ts";
import { getCharacterPosition } from "../positions.ts";
import { scene } from "../scene.ts";
import { SETTINGS } from "../settings.ts";
import { Jump } from "../characters/main/jump.ts";
import { SpriteFlipBook } from "./spriteFlipBook.ts";
import * as THREE from "three";

const tintDuration = 0.3;

// Shows one of the runner's animations at a time, and moves the runner up
// and down while jumping
export class SpriteSelector {
  // Called when the runner takes off or comes back down
  public onTakeOff: (() => void) | null = null;
  public onLand: (() => void) | null = null;

  private spriteFlipBooks: Map<string, SpriteFlipBook>;
  private currentSelected: SpriteFlipBook;
  // Where the runner stands; a jump adds height to this
  private groundPosition: THREE.Vector3;
  // What plays on the ground, also while in the air
  private groundAnimation: string;
  private jump = new Jump();

  private playerBox = new THREE.Box3();
  private playerBoxHelper: THREE.Box3Helper;
  private boundingBoxDimensions: THREE.Vector3;
  private boundingBoxOffset: THREE.Vector3;

  private tintTimeLeft = 0;

  constructor(
    spriteFlipBooks: Map<string, SpriteFlipBook>,
    defaultAnimation: string,
  ) {
    this.spriteFlipBooks = spriteFlipBooks;
    this.groundAnimation = defaultAnimation;
    this.groundPosition = getCharacterPosition();
    this.currentSelected = spriteFlipBooks.get(defaultAnimation)!;
    this.show(defaultAnimation);

    // Match the visible body instead of the whole sprite frame
    const { width, bottom, top } = SETTINGS.PLAYER_HITBOX;
    this.boundingBoxDimensions = new THREE.Vector3(width, top - bottom, 0.1);
    this.boundingBoxOffset = new THREE.Vector3(0, (top + bottom) / 2, 0);
    this.playerBoxHelper = new THREE.Box3Helper(this.playerBox, 0xffff00);
    this.playerBoxHelper.visible = SETTINGS.DEBUG;
    scene.add(this.playerBoxHelper);
    this.applyBoundingBox();

    addFrameCallback(() => {
      this.updateJump();
      if (!this.jump.isInAir) {
        this.currentSelected.update();
      }
      this.applyBoundingBox();
      this.applyTint();
    });
  }

  // A press in the air counts if the runner is about to land
  public pressJump() {
    if (this.jump.press()) {
      this.takeOff();
    }
  }

  public releaseJump() {
    this.jump.release();
  }

  // Changes what plays on the ground; in the air it waits for the landing
  public selectAnimation(animationName: string) {
    if (animationName === this.groundAnimation) {
      return;
    }
    this.groundAnimation = animationName;
    if (!this.jump.isInAir) {
      this.show(animationName);
    }
  }

  public setPosition(position: THREE.Vector3) {
    this.groundPosition = position;
    this.applyPosition();
  }

  public getPosition(): THREE.Vector3 {
    return this.currentSelected.getPosition().clone();
  }

  public getPlayerBox() {
    return this.playerBox;
  }

  // Briefly color the runner, e.g. green for a pickup and red for a hit
  public flash(color: THREE.ColorRepresentation) {
    this.tintTimeLeft = tintDuration;
    this.setTint(color);
  }

  private takeOff() {
    this.show("jump");
    this.onTakeOff?.();
  }

  private updateJump() {
    const landing = this.jump.update(getDeltaTime());
    if (landing) {
      this.show(this.groundAnimation);
      this.onLand?.();
    }
    if (landing === "again") {
      this.takeOff();
    }
    if (this.jump.isInAir) {
      this.currentSelected.showAt(this.jump.getProgress());
      this.applyPosition();
    }
  }

  private show(animationName: string) {
    this.spriteFlipBooks.forEach((spriteFlipBook) => spriteFlipBook.hide());
    this.currentSelected = this.spriteFlipBooks.get(animationName)!;
    this.applyPosition();
    this.currentSelected.show();
  }

  private applyPosition() {
    const { x, y, z } = this.groundPosition;
    this.currentSelected.setPosition(x, y + this.jump.height, z);
  }

  private applyBoundingBox() {
    this.playerBox.setFromCenterAndSize(
      this.getPosition().add(this.boundingBoxOffset),
      this.boundingBoxDimensions,
    );
  }

  private applyTint() {
    if (this.tintTimeLeft <= 0) {
      return;
    }
    this.tintTimeLeft -= getDeltaTime();
    if (this.tintTimeLeft <= 0) {
      this.setTint(0xffffff);
    }
  }

  private setTint(color: THREE.ColorRepresentation) {
    this.spriteFlipBooks.forEach((spriteFlipBook) => {
      spriteFlipBook.setTint(color);
    });
  }
}
