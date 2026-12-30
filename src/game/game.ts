import { MainCharacterStart } from "./characters/main/characterControl.ts";
import { mainCharacter } from "./characters/main/mainCharacter.ts";
import { LoadBackground, showScenery } from "./background/background.ts";
import { FinishLine } from "./decoration/finishLine.ts";
import {
  HillSigns,
  PaceSigns,
  TrafficLights,
  TurboLanes,
} from "./decoration/courseMarkers.ts";
import { Landmarks } from "./decoration/landmarks.ts";
import { Crowd } from "./decoration/crowd.ts";
import { Cafe } from "./decoration/cafe.ts";
import { Coach } from "./decoration/coach.ts";
import { Founder } from "./decoration/founder.ts";
import { atmosphere } from "./background/atmosphere.ts";
import { effects } from "./effects/effects.ts";
import { sound } from "./sound.ts";
import { ObstacleManager } from "./obstacles/obstracleManager.ts";
import { Spawner } from "./obstacles/spawner.ts";
import { addFrameCallback, getDeltaTime } from "./helper/frameCallback.ts";
import { course, getHillEnergy, getHillSpeedFactor, Stretch } from "./course.ts";
import { runState } from "./runState.ts";
import { effort } from "./effort.ts";
import { getSelectedLevel, onLevelChange } from "./levels.ts";
import { finalPush } from "./finalPush.ts";
import { intervals } from "./intervals.ts";
import { Ghost } from "./ghost.ts";
import { RunningGroup } from "./runningGroup.ts";
import { recordGoals } from "./goals.ts";
import { leaderboard } from "./leaderboard.ts";
import { LeaderboardPanel } from "./leaderboardPanel.ts";
import { recordFinish } from "./personalBest.ts";
import { SETTINGS } from "./settings.ts";
import { Hud } from "./hud.ts";

MainCharacterStart();
LoadBackground(getSelectedLevel().scenery);

const hud = new Hud();
const leaderboardPanel = new LeaderboardPanel();
const finishLine = new FinishLine();
const crowd = new Crowd();
const cafe = new Cafe();
const coach = new Coach();
const founder = new Founder();
const ghost = new Ghost();
const group = new RunningGroup((message) => hud.say(message));
// World units before the finish where the crowd starts to cheer
const cheerDistance = 14;
let hasCrowdCheered = false;
// Share of the run after which leftover energy is best spent
const lastStretch = 0.88;
let isLastStretch = false;
const trafficLights = new TrafficLights();
const hillSigns = new HillSigns();
const paceSigns = new PaceSigns();
const turboLanes = new TurboLanes();
const landmarks = new Landmarks((message) => hud.say(message));
landmarks.reset(getSelectedLevel());

// Each item's tip shows once per run, the first time it comes up
const tipsShown = new Set<string>();
const obstracleManager = new ObstacleManager((obstacle) => {
  effects.collect(obstacle);
  if (obstacle.kind === "pickup") {
    sound.pickup();
  } else {
    sound.hit();
  }
  hud.showGain(obstacle.energy, obstacle.name, obstacle.kind);
  if (!tipsShown.has(obstacle.name) && !intervals.isBusy()) {
    tipsShown.add(obstacle.name);
    hud.showTip(obstacle.name, obstacle.kind);
  }
});
const spawner = new Spawner(
  obstracleManager,
  () => hud.say("Gold is high up: hold to jump!", 3),
);

effort.onChange((event) => {
  mainCharacter.setPace(
    effort.zone,
    effort.isExhausted,
    effort.isCatchingBreath,
  );
  if (event === "exhausted") {
    sound.exhausted();
  } else if (event === "recovered") {
    sound.recovered();
  } else if (event === "rhythm") {
    sound.rhythm();
  } else if (event === "zone" && runState.getElapsed() > 0) {
    // Not for the pace every run starts with
    sound.pace(effort.zone);
  }
});

mainCharacter.onAction((action) => {
  if (action === "step") {
    sound.step();
    effects.dust(2);
    if (effort.isInRhythm()) {
      effects.sparkSteps();
    }
  } else if (action === "jump") {
    sound.jump();
    effects.dust(6, 1.4);
  } else {
    sound.land();
    effects.dust(8, 1.8);
  }
});

// The start screen previews the scenery of the run being picked
onLevelChange((level) => {
  sound.select();
  showScenery(level.scenery);
  landmarks.reset(level);
  hud.showLevel(level);
});

intervals.onEvent((event) => {
  switch (event) {
    case "count":
      // The countdown takes the same place on the screen
      hud.hideTip();
      sound.countdown();
      break;
    case "turbo":
      sound.turboWhistle();
      break;
    case "done":
      sound.chillWhistle();
      sound.rhythm(0.5);
      break;
    case "missed":
      sound.chillWhistle();
      break;
    case "late":
      hud.say("Turbo now!");
      break;
    case "early":
      hud.say(
        intervals.getLabel() === "Cool-down"
          ? "Done with Turbo: cooling down"
          : "Chill! Save it for the next one",
      );
      break;
    case "cooldown":
      hud.say("All six! Chill to the finish", 3);
      break;
  }
});

finalPush.onEvent((event) => {
  if (event === "ready") {
    hud.say("Last km coming up!");
  } else {
    sound.greenLight();
    hud.say("Last km: let's speed up together!", 3);
  }
});

let wasWaiting = false;
let currentStretch: Stretch | null = null;

runState.onPhaseChange((phase) => {
  if (phase === "running") {
    sound.start();
    effects.clear();
    hasCrowdCheered = false;
    isLastStretch = false;
    obstracleManager.clear();
    spawner.reset();
    trafficLights.reset();
    hillSigns.reset();
    paceSigns.reset();
    turboLanes.reset();
    coach.reset();
    founder.reset();
    intervals.reset();
    finalPush.reset();
    landmarks.reset(course.level);
    tipsShown.clear();
    wasWaiting = false;
    currentStretch = null;
    effort.reset();
    mainCharacter.start(effort.zone);
    hud.startRun();
    ghost.start();
    group.start();
    leaderboard.startRun(course.level);
    const { greeting } = course.level;
    if (greeting) {
      hud.say(greeting);
    } else if (ghost.getProgress() !== null) {
      hud.say("Racing my earlier self!");
    }
  } else if (phase === "finished") {
    obstracleManager.clear();
    mainCharacter.celebrate();
    effects.celebrate();
    sound.finish();
    ghost.finish();
    const seconds = Math.round(runState.getRaceSeconds());
    // Goals first: they look at what was earned before this run
    const goals = recordGoals(course.level, seconds);
    sound.stars(goals.newlyEarned.size);
    hud.showResult(recordFinish(course.level.id, seconds), goals);
    leaderboard.finishRun(course.level, {
      seconds: runState.getElapsed(),
      distances: ghost.getRecording(),
      pickups: runState.pickups,
    }).then((standing) => {
      if (standing?.mine) {
        hud.showRank(standing.mine, standing.total);
      }
    });
  } else {
    effects.clear();
    mainCharacter.stop();
  }
  hud.showPhase(phase);
  leaderboardPanel.updateButtons();
});
hud.showPhase(runState.phase);

// Red lights, hills and energy for this frame of the run
function updateCourse(deltaTime: number) {
  const distance = runState.getDistanceUnits();

  const stopUnits = trafficLights.getStopUnits();
  const isWaiting = distance >= stopUnits - 0.001;
  mainCharacter.setWaiting(isWaiting);
  if (isWaiting !== wasWaiting) {
    wasWaiting = isWaiting;
    if (isWaiting) {
      sound.redLight();
    } else {
      sound.greenLight();
    }
    hud.say(isWaiting ? "Red light: catching my breath" : "Green! Off we go");
  }

  const stretch = course.getStretch(distance);
  const grade = stretch?.grade ?? 0;
  mainCharacter.setHillFactor(getHillSpeedFactor(grade));
  if (stretch !== currentStretch) {
    currentStretch = stretch;
    if (grade >= 0.03) {
      hud.say("Uphill: same effort, slower pace");
    } else if (grade <= -0.03) {
      hud.say("Downhill: short, quick steps");
    }
  }

  if (!hasCrowdCheered && runState.getRemainingUnits() < cheerDistance) {
    hasCrowdCheered = true;
    sound.cheer();
  }

  // Interval runs end with a cool-down, others may have a push of their own
  if (
    !isLastStretch && !course.level.intervals &&
    !course.level.pushKm &&
    runState.getProgress() > lastStretch
  ) {
    isLastStretch = true;
    hud.say(
      course.level.endsAtCafe
        ? "I can smell the coffee!"
        : "Last stretch: use what's left!",
      3,
    );
  }

  effort.update(deltaTime, isWaiting, getHillEnergy(grade));
  // Before the run can finish, because the results are drawn from these
  const speed = mainCharacter.getWorldSpeed();
  intervals.update(speed);
  finalPush.update(speed);
  runState.update(deltaTime, speed, stopUnits);
}

addFrameCallback(() => {
  if (runState.phase === "running") {
    updateCourse(getDeltaTime());
  }
  atmosphere.update();
  ghost.update();
  group.update();
  const secondsBehind = ghost.getSecondsBehind();
  hud.showGhost(
    ghost.getProgress(),
    // In race time, like the clock
    secondsBehind === null
      ? null
      : secondsBehind * SETTINGS.TIME_SCALE * course.level.timeScale,
  );
  obstracleManager.updateObstacles();
  spawner.update();
  trafficLights.update();
  hillSigns.update();
  paceSigns.update();
  turboLanes.update();
  landmarks.update();
  crowd.update();
  cafe.update();
  coach.update();
  founder.update();
  hud.showClubSpeech(founder.getSpeech() ?? coach.getSpeech());
  finishLine.update();
  effects.update();
  hud.update();
});
