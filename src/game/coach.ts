import { course } from "./course.ts";
import { effort } from "./effort.ts";
import { finalPush } from "./finalPush.ts";
import { getRepeatsForStar, intervals } from "./intervals.ts";
import { PACE_ZONE_ORDER, PaceZone } from "./pace.ts";
import { runState } from "./runState.ts";

// Share of the running time spent at each pace, adding up to 1
export function getZoneShares(): Record<PaceZone, number> {
  const total = PACE_ZONE_ORDER.reduce(
    (sum, zone) => sum + effort.zoneSeconds[zone],
    0,
  );
  const shares = { walk: 0, easy: 0, steady: 0, fast: 0 };
  if (total > 0) {
    PACE_ZONE_ORDER.forEach((zone) => {
      shares[zone] = effort.zoneSeconds[zone] / total;
    });
  }
  return shares;
}

// Easy enough to talk for most of the run
export function isChattingPace() {
  const { walk, easy } = getZoneShares();
  return walk + easy > 0.5;
}

// Percent of the run spent in full rhythm
export function getRhythmPercent() {
  return Math.round((effort.secondsInRhythm / runState.getElapsed()) * 100);
}

// One tip based on how the run went and what kind of run it was
export function getFinishTip() {
  const shares = getZoneShares();
  const { exhaustions } = effort;
  const hasHills = course.stretches.length > 0;
  const waitingShare = effort.waitingSeconds / runState.getElapsed();

  const coach = `Coach ${course.level.coach}`;

  if (course.level.intervals) {
    return exhaustions > 0
      ? `${coach}: Chill at the two short whistles to save some.`
      : intervals.countDone() < getRepeatsForStar(course.level)
      ? `${coach}: Turbo from the long whistle to the two short ones.`
      : `${coach}: Fast repeats, slow rests. Once a week is plenty.`;
  }
  if (course.level.pushKm) {
    return !finalPush.wasEasyBefore()
      ? "Save it for the end: chat first, then speed up in the last km."
      : exhaustions > 0
      ? "Out of breath? Steady is fast enough for a strong last km."
      : !finalPush.wasStrongFinish()
      ? "You had energy left. Next time, speed up in the last km."
      : "Easy first, strong at the end: a good way to pace any run.";
  }
  if (exhaustions >= 2) {
    return hasHills
      ? `${coach}: Out of breath ${exhaustions} times? On climbs, walk before you have to.`
      : `You ran out of breath ${exhaustions} times. Every stop costs more time than going fast wins.`;
  }
  if (exhaustions === 1) {
    return hasHills
      ? `${coach}: Slow down early on a climb, not when you're out of breath.`
      : "You ran out of breath once. Ease off before your energy runs out and you'll keep running.";
  }
  if (waitingShare > 0.08) {
    return "You waited at a lot of red lights. Easing off as you get close saves time and energy.";
  }
  if (course.level.isSocial) {
    return isChattingPace()
      ? "Slow enough to chat: most of your runs should feel this easy."
      : "Too fast to chat. Slow down: easy running makes you fitter too.";
  }
  if (getRhythmPercent() < 25 && shares.walk < 0.25) {
    return "Hold one pace a little longer to find your rhythm. It saves energy, so you can go faster for longer.";
  }
  if (shares.fast > 0.3) {
    return "Going fast is fun, but most runs should feel easy. That's how your body gets fitter.";
  }
  if (shares.walk > 0.25) {
    return hasHills
      ? `${coach}: Walking the climbs is what trail runners do too.`
      : "Walk breaks are a smart way to finish. Next time, try running a little longer between them.";
  }
  return hasHills
    ? `${coach}: Well done! A steady effort beats a steady pace.`
    : "Nice, even pacing. Running at a pace you can keep is how you build up to longer runs.";
}
