import * as THREE from "three";
import { scene } from "../scene.ts";
import { orthographicCamera } from "../camera.ts";
import { createRepeatingImage } from "./createRepeatingImage.ts";
import { atmosphere, sceneryTint } from "./atmosphere.ts";
import { addSkyPlaneToScene } from "./sky.ts";
import { RepeatingImagePosition } from "./repeatingImagePosition.ts";
import { createCityLayers, createLitWindows } from "./cityTexture.ts";
import { createParkLayers } from "./parkTexture.ts";
import { createTrackLayers } from "./trackTexture.ts";
import { createTrailLayers } from "./trailTexture.ts";
import { PARALLAX, PIXELS_PER_UNIT, SceneryLayer } from "./tileCanvas.ts";
import { mainCharacter } from "../characters/main/mainCharacter.ts";
import { addFrameCallback } from "../helper/frameCallback.ts";
import { Scenery } from "../levels.ts";
import { terrain } from "../terrain.ts";

// Background layers sit behind everything else, the ground nearest
export const GROUND_Z = -1;
const layerGapZ = 0.1;
// Far hills move less with the road's ups and downs
const farFollow = 0.4;

export const drawScenery: Record<Scenery, () => SceneryLayer[]> = {
  city: createCityLayers,
  park: createParkLayers,
  track: createTrackLayers,
  trail: createTrailLayers,
};
const sceneries = new Map<Scenery, THREE.Mesh[]>();

// Each scenery's layers, far to near, moving with the ground at their own
// pace; a scenery is drawn the first time it's shown
function getScenery(scenery: Scenery) {
  let meshes = sceneries.get(scenery);
  if (!meshes) {
    const layers = drawScenery[scenery]();
    const createStrip = ({ canvas, parallax }: SceneryLayer, z: number) => {
      const texture = new THREE.CanvasTexture(canvas);
      // Canvas colors are sRGB; without this they render washed out
      texture.colorSpace = THREE.SRGBColorSpace;
      const mesh = createRepeatingImage({
        texture,
        camera: orthographicCamera,
        scene: scene,
        // Every layer is drawn at the same scale, so a wider image
        // repeats less often
        tileWidth: canvas.width / PIXELS_PER_UNIT,
        height: canvas.height / PIXELS_PER_UNIT,
        position: RepeatingImagePosition.BOTTOM,
        parallax,
        getSpeed: () => mainCharacter.getWorldSpeed(),
        zOffset: z,
      });
      terrain.addLayer(mesh, parallax === PARALLAX.far ? farFollow : 1);
      return mesh;
    };

    meshes = layers.flatMap((layer, i) => {
      const z = GROUND_Z - (layers.length - 1 - i) * layerGapZ;
      const mesh = createStrip(layer, z);
      const material = mesh.material as THREE.MeshBasicMaterial;
      material.color = sceneryTint;
      if (scenery !== "city" || layer.parallax !== PARALLAX.near) {
        return [mesh];
      }

      // The same windows with the lights on, faded in over the buildings
      const canvas = createLitWindows(layer.canvas);
      const lights = createStrip({ ...layer, canvas }, z + 0.01);
      addFrameCallback(() => {
        const lit = lights.material as THREE.MeshBasicMaterial;
        lit.opacity = atmosphere.night;
      });
      return [mesh, lights];
    });
    sceneries.set(scenery, meshes);
  }
  return meshes;
}

export const LoadBackground = (scenery: Scenery) => {
  addSkyPlaneToScene();
  showScenery(scenery);
};

export function showScenery(scenery: Scenery) {
  getScenery(scenery);
  sceneries.forEach((meshes, name) => {
    meshes.forEach((mesh) => {
      mesh.visible = name === scenery;
    });
  });
}
