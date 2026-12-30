import { getSelectedLevel, Level } from "./levels.ts";
import {
  INTERVAL_ZONE_ORDER,
  INTERVAL_ZONES,
  PACE_ZONE_ORDER,
  PACE_ZONES,
} from "./pace.ts";
import { SETTINGS } from "./settings.ts";

export interface Stretch {
  startUnits: number;
  endUnits: number;
  // Rise over distance, e.g. 0.06 for a 6% climb
  grade: number;
}

export interface Repeat {
  startUnits: number;
  endUnits: number;
}

// Longer runs are squeezed more, so a world unit covers more ground
export function getMetersPerUnit(level: Level) {
  return SETTINGS.METERS_PER_UNIT * level.timeScale;
}

// What each pace is called and costs on a run
export function getPaceZones(level: Level) {
  return level.intervals ? INTERVAL_ZONES : PACE_ZONES;
}

// The route of one run in world units: its length, crossings and hills
export class Course {
  public metersPerUnit = SETTINGS.METERS_PER_UNIT;
  public goalUnits = 0;
  public lightUnits: number[] = [];
  public stretches: Stretch[] = [];
  // The parts of an interval run to run fast
  public repeats: Repeat[] = [];
  public paceZones = PACE_ZONES;
  // The paces to pick from, slowest to fastest
  public paceOrder = PACE_ZONE_ORDER;
  // Where to speed up for the last part
  public pushUnits: number | null = null;

  constructor(public level: Level) {
    this.build(level);
  }

  public build(level: Level) {
    this.level = level;
    this.metersPerUnit = getMetersPerUnit(level);
    this.goalUnits = this.unitsFromKm(level.distanceKm);
    this.lightUnits = (level.trafficLightsKm ?? []).map((km) =>
      this.unitsFromKm(km)
    );

    this.paceZones = getPaceZones(level);
    this.paceOrder = level.intervals ? INTERVAL_ZONE_ORDER : PACE_ZONE_ORDER;

    this.pushUnits = level.pushKm === undefined
      ? null
      : this.goalUnits - this.unitsFromKm(level.pushKm);

    const plan = level.intervals;
    this.repeats = Array.from({ length: plan?.repeats ?? 0 }, (_, i) => {
      const { warmUpKm, fastKm, restKm } = plan!;
      const startKm = warmUpKm + i * (fastKm + restKm);
      return {
        startUnits: this.unitsFromKm(startKm),
        endUnits: this.unitsFromKm(startKm + fastKm),
      };
    });

    let startUnits = 0;
    this.stretches = (level.hills ?? []).map(({ km, grade }) => {
      const endUnits = startUnits + this.unitsFromKm(km);
      const stretch = { startUnits, endUnits, grade: grade / 100 };
      startUnits = endUnits;
      return stretch;
    });
  }

  public unitsFromKm(km: number) {
    return (km * 1000) / this.metersPerUnit;
  }

  public getStretch(units: number) {
    return this.stretches.find((stretch) =>
      units >= stretch.startUnits && units < stretch.endUnits
    ) ?? null;
  }

  public getGrade(units: number) {
    return this.getStretch(units)?.grade ?? 0;
  }

  public isInRepeat(units: number) {
    return this.repeats.some(({ startUnits, endUnits }) =>
      units >= startUnits && units < endUnits
    );
  }

  // True when no crossing or finish line is within the stretch of road
  public isClear(fromUnits: number, toUnits: number, margin: number) {
    return [...this.lightUnits, this.goalUnits].every((units) =>
      units < fromUnits - margin || units > toUnits + margin
    );
  }

  // Height in meters where each stretch starts and ends, for a chart
  public getElevationProfile() {
    let meters = 0;
    const points = [{ units: 0, meters }];
    this.stretches.forEach(({ startUnits, endUnits, grade }) => {
      meters += (endUnits - startUnits) * this.metersPerUnit * grade;
      points.push({ units: endUnits, meters });
    });
    return points;
  }
}

export const course = new Course(getSelectedLevel());

// The same effort is slower uphill and a bit faster downhill
export function getHillSpeedFactor(grade: number) {
  return grade >= 0
    ? Math.max(0.55, 1 - 4 * grade)
    : Math.min(1.15, 1 - 1.5 * grade);
}

// Extra energy per second: climbing costs energy, descending gives a little
export function getHillEnergy(grade: number) {
  return grade >= 0 ? -60 * grade : -15 * grade;
}
