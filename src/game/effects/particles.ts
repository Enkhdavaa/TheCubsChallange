import * as THREE from "three";
import { scene } from "../scene.ts";
import { getDeltaTime } from "../helper/frameCallback.ts";
import { terrain } from "../terrain.ts";
import { mainCharacter } from "../characters/main/mainCharacter.ts";

export interface ParticleOptions {
  x: number;
  y: number;
  // World units per second
  speedX: number;
  speedY: number;
  // Pulls down (positive) or lets it float (0)
  gravity: number;
  size: number;
  // Seconds before it's gone
  life: number;
  color: string;
  // True for bits lying in the world, which the runner leaves behind
  isOnGround?: boolean;
  // Times wider than high, for streaks
  stretch?: number;
  // Flips over while falling, like paper
  isFluttering?: boolean;
}

interface Particle extends ParticleOptions {
  age: number;
  phase: number;
}

const maxParticles = 300;
// In front of the runner and the obstacles
const z = 0.6;

// Small square pixels, all drawn in one go. They shrink instead of fading,
// which suits the pixel art
class Particles {
  private particles: Particle[] = [];
  private mesh: THREE.InstancedMesh;
  private matrix = new THREE.Matrix4();
  private color = new THREE.Color();

  constructor() {
    this.mesh = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }),
      maxParticles,
    );
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    // Creates the color buffer before the first frame is drawn
    this.mesh.setColorAt(0, this.color);
    scene.add(this.mesh);
  }

  public add(options: ParticleOptions) {
    if (this.particles.length < maxParticles) {
      this.particles.push({
        ...options,
        age: 0,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  public clear() {
    this.particles = [];
  }

  public update() {
    const deltaTime = getDeltaTime();
    const groundSpeed = mainCharacter.getWorldSpeed();

    this.particles = this.particles.filter((particle) => {
      particle.age += deltaTime;
      return particle.age < particle.life;
    });

    this.particles.forEach((particle, i) => {
      particle.speedY -= particle.gravity * deltaTime;
      particle.x +=
        (particle.speedX - (particle.isOnGround ? groundSpeed : 0)) *
        deltaTime;
      particle.y += particle.speedY * deltaTime;

      const { x, y, size, age, life, phase, isFluttering, stretch = 1 } =
        particle;
      const left = 1 - age / life;
      const scale = size * Math.min(1, left * 2);
      const flip = isFluttering ? Math.abs(Math.cos(age * 9 + phase)) : 1;
      this.matrix.makeScale(
        scale * stretch,
        scale * Math.max(0.2, flip),
        1,
      );
      this.matrix.setPosition(x, y + terrain.getOffset(x), z);
      this.mesh.setMatrixAt(i, this.matrix);
      this.mesh.setColorAt(i, this.color.set(particle.color));
    });

    this.mesh.count = this.particles.length;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor!.needsUpdate = true;
  }
}

export const particles = new Particles();
