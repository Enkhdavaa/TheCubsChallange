import { Course, getHillSpeedFactor } from "../game/course.ts";
import { Level } from "../game/levels.ts";
import { getWorldSpeed, PaceZone } from "../game/pace.ts";

// Checks that a run could really have been played: nobody moves faster than
// the game allows, and running fast takes energy that has to come from
// somewhere. It never turns down an honest run, so every limit leaves some
// room. It can't tell a very careful fake from a very good player

export interface RunReport {
  // Seconds of play, waiting included
  seconds: number;
  // World units covered at 0, 0.5, 1 ... seconds, as ghost.ts records them
  distances: number[];
  pickups: number;
}

export const SAMPLE_SECONDS = 0.5;
// The game never moves on by more than this in one frame, so a sample can be
// this many seconds late
const maxFrameSeconds = 0.1;
// Distances are rounded to 0.1
const roundingUnits = 0.11;

const startEnergy = 100;
const energySlack = 25;
// More than good habits give on average once a full bar is taken into account,
// and a bit more of them than ever come along. Near-perfect test runs needed
// about 9 energy per habit and caught up to 0.4 per second
const pickupEnergy = 16;
const maxPickupsPerSecond = 0.42;
const extraPickups = 4;
// Always counted, though it takes a while to find one
const rhythmEnergy = 4;
const restingEnergy = 20;

// Speed on the flat, and the energy won or lost per second at that speed
interface EffortPoint {
  speed: number;
  energy: number;
}

function getEffortPoints(course: Course): EffortPoint[] {
  // Walking is always possible: it's what happens when out of breath
  const zones = new Set<PaceZone>(["walk", ...course.paceOrder]);
  return [
    { speed: 0, energy: restingEnergy },
    ...[...zones].map((zone) => ({
      speed: getWorldSpeed(zone),
      energy: course.paceZones[zone].energyPerSecond + rhythmEnergy,
    })),
  ];
}

function getEnergyPerSecond(effortPoints: EffortPoint[], speed: number) {
  for (let i = 1; i < effortPoints.length; i++) {
    const [from, to] = [effortPoints[i - 1], effortPoints[i]];
    if (speed <= to.speed) {
      const share = (speed - from.speed) / (to.speed - from.speed);
      return from.energy + (to.energy - from.energy) * share;
    }
  }
  return effortPoints[effortPoints.length - 1].energy;
}

// Why the run can't be real, or null when it can
export function findProblem(level: Level, run: RunReport): string | null {
  const { seconds, distances, pickups } = run;
  const course = new Course(level);
  const effortPoints = getEffortPoints(course);
  const fastest = getWorldSpeed("fast");
  const expectedSamples = Math.floor(seconds / SAMPLE_SECONDS) + 1;

  if (Math.abs(distances.length - expectedSamples) > 1) {
    return "samples don't match the time";
  }
  if (distances[0] > fastest * maxFrameSeconds * 2 + roundingUnits) {
    return "didn't start at the start";
  }

  let energy = startEnergy + energySlack +
    pickupEnergy *
      Math.min(pickups, seconds * maxPickupsPerSecond + extraPickups);

  // The last stretch ends at the finish line, not at a sample
  const points = distances.map((units, i) => ({
    units,
    at: i * SAMPLE_SECONDS,
  }));
  points.push({ units: course.goalUnits, at: seconds });

  for (let i = 1; i < points.length; i++) {
    const [from, to] = [points[i - 1], points[i]];
    const units = to.units - from.units;
    const duration = Math.max(0, to.at - from.at);
    // Halfway a bend in the road either end may be the quicker one
    const hillFactor = Math.max(
      getHillSpeedFactor(course.getGrade(from.units)),
      getHillSpeedFactor(course.getGrade(to.units)),
    );
    if (units < 0) {
      return "ran backwards";
    }
    const mostUnits = fastest * hillFactor * (duration + maxFrameSeconds) +
      roundingUnits;
    if (units > mostUnits) {
      return "faster than possible";
    }
    if (duration > 0) {
      energy += duration *
        getEnergyPerSecond(effortPoints, units / duration / hillFactor);
    }
  }

  return energy < 0 ? "more energy than there was" : null;
}
