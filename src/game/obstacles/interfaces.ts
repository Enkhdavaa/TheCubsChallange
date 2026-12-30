import * as THREE from "three";

// Pickups float at jump height and give energy; hazards sit on the road and
// cost energy
export type ObstacleKind = "pickup" | "hazard";

export interface IObstacle {
  name: string;
  kind: ObstacleKind;
  // Energy won, or lost when negative
  energy: number;
  getBoundingBox(): THREE.Box3;
  getPosition(): THREE.Vector3;
  setPosition(x: number, y: number): void;
  dispose(): void;
}
