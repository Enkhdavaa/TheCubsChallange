import { ObstacleKind } from "./interfaces.ts";

// For the arrows announcing an item, and the bits flying off a setback
export const OBSTACLE_COLORS: Record<
  ObstacleKind,
  { background: string; border: string }
> = {
  pickup: { background: "#2b8a3e", border: "#1b5e2a" },
  hazard: { background: "#c92a2a", border: "#7d1414" },
};
