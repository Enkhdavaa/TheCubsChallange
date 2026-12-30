import * as THREE from "three";
import { getCameraBounds } from "./camera.ts";
import { course, Stretch } from "./course.ts";
import { getCharacterPosition } from "./positions.ts";
import { runState } from "./runState.ts";
import { scene, setRenderPass } from "./scene.ts";

// Makes hills visible. The game itself is played on flat ground: jumps,
// collisions and positions know nothing about slopes. Only while a frame is
// drawn, everything is moved up or down to follow the road

// Steeper than the real grade, or a 6% climb would hardly show. Less so
// downhill, where the runner moves up and would jump behind the pace buttons
const climbExaggeration = 1.6;
const descentExaggeration = 1.3;
// World units before and after a bend over which it is rounded off
const rounding = 4;
// How far the road may drop at the right edge before the view follows it
const allowedDrop = 0.5;

interface Layer {
  mesh: THREE.Mesh;
  // 1 follows the road exactly, 0 not at all
  amount: number;
  // Local heights of the flat strip
  flatY: Float32Array;
  isBent: boolean;
}

class Terrain {
  // Height of the road at every world unit along the course
  private heights: number[] = [];
  private stretches: Stretch[] | null = null;
  private distance = 0;
  // Raises everything on a descent, so the road ahead stays in view
  private lift = 0;
  private layers: Layer[] = [];
  private movedSprites: { sprite: THREE.Sprite; y: number }[] = [];

  constructor() {
    setRenderPass({
      before: () => this.bend(),
      after: () => this.straighten(),
    });
  }

  // A strip of scenery that follows the road
  public addLayer(mesh: THREE.Mesh, amount: number) {
    const { position } = mesh.geometry.attributes;
    const flatY = Float32Array.from(
      { length: position.count },
      (_, i) => position.getY(i),
    );
    this.layers.push({ mesh, amount, flatY, isBent: false });
  }

  // How much higher than on flat ground something at x is drawn
  public getOffset(x: number) {
    if (this.isFlat()) {
      return 0;
    }
    this.refresh();
    return this.getRise(x) + this.lift;
  }

  private isFlat() {
    return runState.phase === "ready" || course.stretches.length === 0;
  }

  // Height of the road at x compared with where the runner is
  private getRise(x: number) {
    const units = this.distance + x - getCharacterPosition().x;
    return this.getHeight(units) - this.getHeight(this.distance);
  }

  private getHeight(units: number) {
    const last = this.heights.length - 1;
    const position = Math.max(0, Math.min(last, units));
    const index = Math.min(last - 1, Math.floor(position));
    const from = this.heights[index];
    return from + (this.heights[index + 1] - from) * (position - index);
  }

  private refresh() {
    if (this.stretches !== course.stretches) {
      this.build();
    } else if (this.distance === runState.getDistanceUnits()) {
      return;
    }
    this.distance = runState.getDistanceUnits();

    const { right } = getCameraBounds();
    let lowest = 0;
    for (let x = getCharacterPosition().x; x < right + 1; x++) {
      lowest = Math.min(lowest, this.getRise(x));
    }
    this.lift = Math.max(0, -lowest - allowedDrop);
  }

  private build() {
    this.stretches = course.stretches;
    let height = 0;
    this.heights = [];
    for (let units = 0; units <= course.goalUnits + 1; units++) {
      this.heights.push(height);
      let grade = 0;
      for (let step = -rounding; step <= rounding; step++) {
        grade += course.getGrade(units + step) / (rounding * 2 + 1);
      }
      height += grade *
        (grade > 0 ? climbExaggeration : descentExaggeration);
    }
  }

  private bend() {
    const isFlat = this.isFlat();
    this.layers.forEach((layer) => this.bendLayer(layer, isFlat));
    if (isFlat) {
      return;
    }

    scene.children.forEach((child) => {
      if (
        !(child instanceof THREE.Sprite) || !child.visible ||
        child.userData.isSky
      ) {
        return;
      }
      const { x, y } = child.position;
      this.movedSprites.push({ sprite: child, y });
      child.position.y = y + this.getOffset(x);
      if (child.userData.liesOnRoad) {
        child.material.rotation = Math.atan(
          this.getOffset(x + 0.5) - this.getOffset(x - 0.5),
        );
      }
    });
  }

  private bendLayer(layer: Layer, isFlat: boolean) {
    const { mesh, amount, flatY } = layer;
    if (!mesh.visible || (isFlat && !layer.isBent)) {
      return;
    }
    const { position } = mesh.geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      const x = mesh.position.x + position.getX(i) * mesh.scale.x;
      position.setY(i, flatY[i] + this.getOffset(x) * amount);
    }
    position.needsUpdate = true;
    layer.isBent = !isFlat;
  }

  private straighten() {
    this.movedSprites.forEach(({ sprite, y }) => {
      sprite.position.y = y;
    });
    this.movedSprites = [];
  }
}

export const terrain = new Terrain();
