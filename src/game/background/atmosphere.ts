import * as THREE from "three";
import { getCameraBounds } from "../camera.ts";
import { course } from "../course.ts";
import { mainCharacter } from "../characters/main/mainCharacter.ts";
import { getDeltaTime } from "../helper/frameCallback.ts";
import { prefersReducedMotion } from "../helper/reducedMotion.ts";
import { addResizeCallback } from "../helper/resizeCallback.ts";
import { getSelectedLevel, Scenery } from "../levels.ts";
import { runState } from "../runState.ts";
import { scene } from "../scene.ts";
import { PIXELS_PER_UNIT } from "./tileCanvas.ts";

// Light and weather, which change along the run. Only for looks: the rules
// stay the same in the rain and in the dark

interface Mood {
  // Share of the run where it's exactly like this; in between it blends
  at: number;
  skyTop: string;
  skyBottom: string;
  // Colors the scenery; white leaves it as drawn
  tint: string;
  // 0 is on the horizon, 1 near the top of the view, below 0 is set
  sun: number;
  rain?: number;
  // Lit windows and stars
  night?: number;
  rainbow?: number;
}

const DAY = { skyTop: "#87ceeb", skyBottom: "#c9ebf7", tint: "#ffffff" };

const MOODS: Record<Scenery | "dusk", Mood[]> = {
  // An early start, then a clear morning
  park: [
    {
      at: 0,
      skyTop: "#86b6e4",
      skyBottom: "#ffd9b0",
      tint: "#ffe9d2",
      sun: 0.22,
    },
    { at: 0.45, ...DAY, sun: 0.6 },
    { at: 1, ...DAY, sun: 0.85 },
  ],
  // An afternoon run that ends as the lights come on
  city: [
    { at: 0, ...DAY, sun: 0.75 },
    {
      at: 0.4,
      skyTop: "#7fb8e0",
      skyBottom: "#ffe2ad",
      tint: "#fff0da",
      sun: 0.5,
    },
    {
      at: 0.68,
      skyTop: "#6d74b8",
      skyBottom: "#ff9e68",
      tint: "#ffc8a0",
      sun: 0.24,
      night: 0.25,
    },
    {
      at: 0.88,
      skyTop: "#343b78",
      skyBottom: "#d9748a",
      tint: "#a9a0cc",
      sun: -0.1,
      night: 1,
    },
    {
      at: 1,
      skyTop: "#252b5c",
      skyBottom: "#9a5f8e",
      tint: "#9793c4",
      sun: -0.2,
      night: 1,
    },
  ],
  // After work: the sun sets early on and the city lights come on
  dusk: [
    {
      at: 0,
      skyTop: "#6f86c4",
      skyBottom: "#ffb27a",
      tint: "#ffd9b8",
      sun: 0.3,
      night: 0.15,
    },
    {
      at: 0.4,
      skyTop: "#454a90",
      skyBottom: "#f0857a",
      tint: "#cdb0c0",
      sun: 0.02,
      night: 0.8,
    },
    {
      at: 0.7,
      skyTop: "#252b5c",
      skyBottom: "#8a5a92",
      tint: "#a39ccb",
      sun: -0.2,
      night: 1,
    },
    {
      at: 1,
      skyTop: "#1b2150",
      skyBottom: "#5d4a86",
      tint: "#9793c4",
      sun: -0.2,
      night: 1,
    },
  ],
  // A summer evening: the sun goes down behind the floodlights
  track: [
    {
      at: 0,
      skyTop: "#7fb8e0",
      skyBottom: "#ffe2ad",
      tint: "#fff0da",
      sun: 0.42,
    },
    {
      at: 0.5,
      skyTop: "#6d74b8",
      skyBottom: "#ff9e68",
      tint: "#ffd2b0",
      sun: 0.16,
      night: 0.2,
    },
    {
      at: 1,
      skyTop: "#343b78",
      skyBottom: "#d9748a",
      tint: "#cbbfe0",
      sun: -0.15,
      night: 0.9,
    },
  ],
  // A shower halfway, and a rainbow after it
  trail: [
    { at: 0, ...DAY, sun: 0.7 },
    { at: 0.2, ...DAY, sun: 0.7 },
    {
      at: 0.34,
      skyTop: "#7f97a6",
      skyBottom: "#b5c3ca",
      tint: "#bccbd2",
      sun: 0.7,
    },
    {
      at: 0.4,
      skyTop: "#6f8695",
      skyBottom: "#a9b8c0",
      tint: "#a9bac4",
      sun: 0.7,
      rain: 1,
    },
    {
      at: 0.62,
      skyTop: "#6f8695",
      skyBottom: "#a9b8c0",
      tint: "#a9bac4",
      sun: 0.7,
      rain: 1,
    },
    {
      at: 0.74,
      skyTop: "#86bbdc",
      skyBottom: "#dcecf0",
      tint: "#eef3ef",
      sun: 0.6,
      rainbow: 1,
    },
    {
      at: 0.9,
      skyTop: "#87ceeb",
      skyBottom: "#ffeccb",
      tint: "#fff6e6",
      sun: 0.55,
      rainbow: 0.7,
    },
    {
      at: 1,
      skyTop: "#87ceeb",
      skyBottom: "#ffe6bd",
      tint: "#fff2dc",
      sun: 0.5,
    },
  ],
};

// Shared by the materials of all scenery, so changing it colors everything
export const sceneryTint = new THREE.Color("#ffffff");

// The sky starts behind the far scenery
const horizonY = -1.8;
const skyBands = 12;
const maxDrops = 150;
// World units per second
const rainSpeed = 15;

function createTexture(canvas: HTMLCanvasElement) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// A picture in the sky, in the same pixel size as the scenery
function createSkySprite(
  width: number,
  height: number,
  z: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d")!);
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: createTexture(canvas), depthWrite: false }),
  );
  sprite.scale.set(width / PIXELS_PER_UNIT, height / PIXELS_PER_UNIT, 1);
  sprite.position.z = z;
  sprite.userData.isSky = true;
  scene.add(sprite);
  return sprite;
}

function createSun() {
  const size = 44;
  return createSkySprite(size, size, -4, (ctx) => {
    const rings: [number, string][] = [
      [22, "rgba(255, 243, 191, 0.25)"],
      [18, "rgba(255, 243, 191, 0.4)"],
      [14, "#fff3bf"],
      [11, "#ffe066"],
    ];
    rings.forEach(([radius, color]) => {
      ctx.fillStyle = color;
      for (let row = -radius; row < radius; row++) {
        const half = Math.round(Math.sqrt(radius ** 2 - (row + 0.5) ** 2));
        ctx.clearRect(size / 2 - half, size / 2 + row, half * 2, 1);
        ctx.fillRect(size / 2 - half, size / 2 + row, half * 2, 1);
      }
    });
  });
}

function createStars() {
  const width = 540;
  const height = 380;
  return createSkySprite(width, height, -4.5, (ctx) => {
    for (let i = 0; i < 170; i++) {
      ctx.fillStyle = i % 4 === 0 ? "#ffe8a3" : "#ffffff";
      const size = i % 9 === 0 ? 2 : 1;
      ctx.fillRect(
        Math.floor(Math.random() * width),
        Math.floor(Math.random() * height),
        size,
        size,
      );
    }
  });
}

function createRainbow() {
  const radius = 120;
  const colors = [
    "#ff6b6b",
    "#ffa94d",
    "#ffe066",
    "#69db7c",
    "#4dabf7",
    "#9775fa",
  ];
  return createSkySprite(radius * 2, radius, -3, (ctx) => {
    for (let y = 0; y < radius; y++) {
      for (let x = 0; x < radius * 2; x++) {
        const distance = Math.hypot(x + 0.5 - radius, radius - y - 0.5);
        const band = Math.floor((radius - distance) / 4);
        if (band >= 0 && band < colors.length) {
          ctx.fillStyle = colors[band];
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
  });
}

interface Drop {
  x: number;
  y: number;
  // Where on the road it lands
  endY: number;
}

class Atmosphere {
  // 0 by day, 1 when windows are lit
  public night = 0;

  private skyCanvas = document.createElement("canvas");
  private skyTexture: THREE.CanvasTexture;
  private sky: THREE.Mesh;
  private background = new THREE.Color();
  private sun = createSun();
  private stars = createStars();
  private rainbow = createRainbow();
  private rain: THREE.InstancedMesh;
  private drops: Drop[] = [];
  private shownKey = "";
  private sunHeight = 0;
  private from = new THREE.Color();
  private to = new THREE.Color();
  private matrix = new THREE.Matrix4();

  constructor() {
    this.skyCanvas.width = 1;
    this.skyCanvas.height = skyBands;
    this.skyTexture = createTexture(this.skyCanvas);
    this.sky = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: this.skyTexture, depthWrite: false }),
    );
    this.sky.position.z = -5;
    scene.add(this.sky);
    scene.background = this.background;

    const streak = new THREE.PlaneGeometry(0.04, 0.5);
    // Leaning the way it's blown, against the runner
    streak.rotateZ(-0.2);
    this.rain = new THREE.InstancedMesh(
      streak,
      new THREE.MeshBasicMaterial({
        color: "#e3f1fa",
        transparent: true,
        opacity: 0.6,
        depthWrite: false,
      }),
      maxDrops,
    );
    this.rain.count = 0;
    this.rain.frustumCulled = false;
    scene.add(this.rain);

    const fitToView = () => {
      const { left, right, top } = getCameraBounds();
      this.sky.scale.set(right - left, top - horizonY, 1);
      this.sky.position.set((left + right) / 2, (top + horizonY) / 2, -5);
      this.stars.position.setX((left + right) / 2);
      this.stars.position.setY(this.stars.scale.y / 2 - 0.5);
      this.rainbow.position.setX(left + (right - left) * 0.6);
      this.rainbow.position.setY(horizonY + this.rainbow.scale.y / 2);
      this.placeSun();
    };
    fitToView();
    addResizeCallback(fitToView);
  }

  public update() {
    const isReady = runState.phase === "ready";
    const level = isReady ? getSelectedLevel() : course.level;
    const name = level.mood ?? level.scenery;
    // Small steps, so the sky isn't painted again every frame
    const progress = isReady
      ? 0
      : Math.round(runState.getProgress() * 500) / 500;

    const moods = MOODS[name];
    const next = Math.max(1, moods.findIndex(({ at }) => at >= progress));
    const [a, b] = [moods[next - 1], moods[next]];
    const share = (progress - a.at) / (b.at - a.at);
    const mix = (from = 0, to = 0) => from + (to - from) * share;

    const key = `${name}|${progress}`;
    if (key !== this.shownKey) {
      this.shownKey = key;
      this.paintSky(a, b, share);
      this.mixColors(a.tint, b.tint, share, sceneryTint);
      this.night = mix(a.night, b.night);
      this.stars.material.opacity = Math.max(0, this.night * 1.4 - 0.4);
      this.rainbow.material.opacity = mix(a.rainbow, b.rainbow) * 0.55;
      // Hidden behind the clouds while it rains
      const rain = mix(a.rain, b.rain);
      this.sun.material.opacity = 1 - Math.min(1, rain * 2);
      this.sunHeight = mix(a.sun, b.sun);
      this.placeSun();
    }
    this.updateRain(mix(a.rain, b.rain));
  }

  private placeSun() {
    const { left, right, top } = getCameraBounds();
    this.sun.position.setX(left + (right - left) * 0.68);
    this.sun.position.setY(
      horizonY + this.sunHeight * (top - 0.8 - horizonY),
    );
  }

  private mixColors(
    from: string,
    to: string,
    share: number,
    into: THREE.Color,
  ) {
    return into.set(from).lerp(this.to.set(to), share);
  }

  // Flat bands from the horizon up, like an old game's sky
  private paintSky(a: Mood, b: Mood, share: number) {
    const top = this.mixColors(a.skyTop, b.skyTop, share, this.from).clone();
    const bottom = this.mixColors(
      a.skyBottom,
      b.skyBottom,
      share,
      this.background,
    );
    const ctx = this.skyCanvas.getContext("2d")!;
    for (let band = 0; band < skyBands; band++) {
      const color = top.clone().lerp(bottom, band / (skyBands - 1));
      ctx.fillStyle = `#${color.getHexString()}`;
      ctx.fillRect(0, band, 1, 1);
    }
    this.skyTexture.needsUpdate = true;
  }

  private updateRain(amount: number) {
    const count = prefersReducedMotion() ? 0 : Math.round(amount * maxDrops);
    this.rain.count = count;
    if (count === 0) {
      return;
    }

    const { left, right, top } = getCameraBounds();
    const drift = 3 + mainCharacter.getWorldSpeed() * 0.4;
    while (this.drops.length < count) {
      this.drops.push(this.createDrop(left, right, top, true));
    }
    for (let i = 0; i < count; i++) {
      const drop = this.drops[i];
      drop.x -= drift * getDeltaTime();
      drop.y -= rainSpeed * getDeltaTime();
      if (drop.y < drop.endY) {
        this.drops[i] = this.createDrop(left, right, top, false);
      }
      this.matrix.makeTranslation(this.drops[i].x, this.drops[i].y, 0.7);
      this.rain.setMatrixAt(i, this.matrix);
    }
    this.rain.instanceMatrix.needsUpdate = true;
  }

  private createDrop(
    left: number,
    right: number,
    top: number,
    isAnywhere: boolean,
  ): Drop {
    const endY = -4.4 + Math.random() * 1.8;
    return {
      // Further right as well, because the wind blows it left
      x: left + Math.random() * (right - left + 6),
      y: isAnywhere ? endY + Math.random() * (top - endY) : top + 0.3,
      endY,
    };
  }
}

export const atmosphere = new Atmosphere();
