import { getCameraBounds } from "./camera.ts";
// Waits for the pixel font so no text shows in a fallback font first
import "./helper/pixelFont.ts";
import { getElapsedTime } from "./helper/frameCallback.ts";
import { addResizeCallback } from "./helper/resizeCallback.ts";
import { mainCharacter } from "./characters/main/mainCharacter.ts";
import { effort } from "./effort.ts";
import { getFinishTip, getRhythmPercent, getZoneShares } from "./coach.ts";
import { course, getPaceZones } from "./course.ts";
import {
  getOutfit,
  Outfit,
  OUTFITS,
  selectOutfit,
} from "./characters/main/outfits.ts";
import {
  CLUB_LINKS,
  describeClubRun,
  describeNextRun,
  FOUNDER,
} from "./club.ts";
import { Speech } from "./decoration/nameBox.ts";
import { finalPush } from "./finalPush.ts";
import { intervals, TURBO_SHARE } from "./intervals.ts";
import { countStars, getGoals, GoalResult, loadEarned } from "./goals.ts";
import { getItemTip } from "./items.ts";
import { Entry } from "./leaderboard.ts";
import { createPortrait } from "./leaderboardPanel.ts";
import { getSelectedLevel, Level, LEVELS, selectLevel } from "./levels.ts";
import { ObstacleKind } from "./obstacles/interfaces.ts";
import {
  formatDuration,
  PACE_ZONE_ORDER,
  PaceZone,
} from "./pace.ts";
import { FinishRecord, loadBest } from "./personalBest.ts";
import { getCharacterPosition } from "./positions.ts";
import { RunPhase, runState } from "./runState.ts";
import { createShareImage, getShareText, shareResult } from "./shareCard.ts";
import { sound } from "./sound.ts";
import { terrain } from "./terrain.ts";
import { createItemCanvas } from "./obstacles/itemObstacle.ts";

const byId = (id: string) => document.getElementById(id)!;

const fillText = (selector: string, text: string) => {
  document.querySelectorAll(selector).forEach((element) => {
    element.textContent = text;
  });
};

function createStar(isEarned: boolean) {
  const star = document.createElement("span");
  star.className = "star";
  star.classList.toggle("is-earned", isEarned);
  return star;
}

function countOf(count: number, name: string) {
  return `${count} ${name}${count === 1 ? "" : "s"}`;
}

// How long a speech bubble and an item tip stay up, in seconds
const bubbleDuration = 2;
const tipDuration = 3.5;
// World units above the runner's center, clear of the pickup lane
const bubbleOffsetY = 1.7;

function describeGrade(grade: number) {
  const percent = Math.round(Math.abs(grade) * 100);
  if (percent < 1) {
    return "Flat";
  }
  return `${grade > 0 ? "Uphill" : "Downhill"} ${percent}%`;
}

// Distance, clock, energy, pace and the start/finish screens,
// drawn as HTML over the canvas
export class Hud {
  private game = document.querySelector<HTMLElement>(".game")!;
  private hud = byId("hud");
  private distanceText = byId("hud-distance-text");
  private distanceFill = byId("hud-distance-fill");
  private clock = byId("hud-clock");
  private livePace = byId("hud-pace");
  private energy = byId("hud-energy");
  private energyFill = byId("hud-energy-fill");
  private energyLabel = byId("hud-energy-label");
  private hills = byId("hud-hills");
  private grade = byId("hud-grade");
  private elevationLine = byId("hud-elevation-line");
  private elevationMarker = byId("hud-elevation-marker");
  private pacePanel = byId("pace-panel");
  private paceTitle = byId("pace-title");
  private bubble = byId("bubble");
  private clubBubble = byId("club-bubble");
  private clubBubbleWidth = 0;
  private cue = byId("cue");
  private tip = byId("item-tip");
  private gain = byId("energy-gain");
  private soundButton = byId("sound-button");
  private menu = byId("menu");
  private levelPicker = byId("level-picker");
  private startCard = byId("start-card");
  private finishCard = byId("finish-card");

  private ghostGap = byId("ghost-gap");
  private ghostMarker = byId("ghost-marker");
  private helpButton = byId("help-button");
  private shareButton = byId("share-button");
  private outfitButtons = new Map<Outfit, HTMLButtonElement>();
  // New players see how to play; after a first finish, the goals
  private isHelpOpen = false;

  private paceButtons = new Map<PaceZone, HTMLButtonElement>();
  private levelButtons = new Map<string, HTMLButtonElement>();
  private shownText = new Map<HTMLElement, string>();
  private shownEnergyLevel = "";
  private repeatBoxes: HTMLElement[] = [];
  private shownHillFactor = 1;
  private bubbleHideAt: number | null = null;
  private tipHideAt: number | null = null;
  // Pixels the runner is drawn above the usual spot
  private shownLift = 0;
  private gameWidth = 0;
  private gameHeight = 0;

  constructor() {
    this.createLevelButtons();
    this.createOutfitButtons();
    this.setUpHelp();
    this.showLevel(getSelectedLevel());
    this.createPaceButtons();
    this.setUpSoundButton();
    this.setUpInvite();
    effort.onChange((event) => {
      switch (event) {
        case "zone":
          this.updatePacePanel();
          this.say(course.paceZones[effort.zone].feeling);
          break;
        case "exhausted":
          this.updatePacePanel();
          this.say("Out of energy! Catching my breath…", null);
          break;
        case "walking":
          this.say(
            course.level.isSocial
              ? "Walking. The group waits for me!"
              : "Walking until I recover",
            null,
          );
          break;
        case "rhythm":
          this.say("Found my rhythm! This saves energy");
          break;
        case "recovered":
          this.updatePacePanel();
          this.say("Okay, easy does it");
          break;
        case "boost":
          this.flash(this.energy, "is-up");
          break;
        case "drain":
          this.flash(this.energy, "is-down");
          break;
      }
    });

    const measure = () => {
      this.gameWidth = this.game.clientWidth;
      this.gameHeight = this.game.clientHeight;
      this.positionBubble();
    };
    measure();
    addResizeCallback(measure);
  }

  public showPhase(phase: RunPhase) {
    // The title and a card show between runs; the HUD shows during one
    this.menu.classList.toggle("is-visible", phase !== "running");
    this.startCard.hidden = phase !== "ready";
    this.finishCard.hidden = phase !== "finished";
    this.hud.classList.toggle("is-visible", phase === "running");
    this.helpButton.hidden = phase !== "ready" || countStars() === 0;
    if (phase === "ready") {
      // Best times may have changed since the picker was last shown
      this.showLevel(getSelectedLevel());
    }
  }

  // Fills the start card for the level picked in the level picker
  public showLevel(level: Level) {
    this.levelButtons.forEach((button, id) => {
      button.setAttribute("aria-pressed", String(id === level.id));
    });
    fillText("[data-level-intro]", level.intro);
    this.showPaceExample(level);
    byId("example-pickups").replaceChildren(
      createItemCanvas(level.pickups[0], "pickup"),
      createItemCanvas(level.pickups[1], "high"),
    );
    byId("example-setback").replaceChildren(
      createItemCanvas(level.setbacks[0], "setback"),
    );

    this.levelButtons.forEach((button, id) => {
      const earned = loadEarned(id).size;
      button.querySelector(".level-stars")!.replaceChildren(
        ...[1, 2, 3].map((count) => createStar(count <= earned)),
      );
    });
    this.showGoals(level);

    const best = loadBest(level.id);
    byId("level-best").textContent = best === null
      ? ""
      : `Your best: ${formatDuration(best)}`;
  }

  private showPaceExample(level: Level) {
    const zone: PaceZone = level.intervals ? "fast" : "easy";
    const { label, secondsPerKm } = getPaceZones(level)[zone];
    const badge = byId("example-pace");
    badge.dataset.zone = zone;
    badge.textContent = `${label} ${formatDuration(secondsPerKm)}`;
    byId("how-to-turbo").hidden = !level.intervals;
    byId("how-to-pace").hidden = Boolean(level.intervals);
  }

  // How to play for newcomers, otherwise the stars to earn; and the outfits
  private showGoals(level: Level) {
    const stars = countStars();
    const isNew = stars === 0;
    byId("how-to").hidden = !isNew && !this.isHelpOpen;
    byId("start-goals").hidden = isNew || this.isHelpOpen;
    // Reopened help is shown next to a best time, which leaves no room
    byId("wardrobe").hidden = this.isHelpOpen;
    byId("outfit-hint").hidden = this.isHelpOpen;

    const earned = loadEarned(level.id);
    byId("goal-list").replaceChildren(
      ...getGoals(level).map(({ id, label }) => {
        const item = document.createElement("li");
        item.append(createStar(earned.has(id)), label);
        return item;
      }),
    );

    byId("star-count").textContent = `${stars} of ${LEVELS.length * 3} stars`;
    byId("outfit-name").textContent = getOutfit().name;
    this.outfitButtons.forEach((button, outfit) => {
      const isLocked = outfit.starsNeeded > stars;
      button.classList.toggle("is-locked", isLocked);
      button.querySelector<HTMLElement>(".outfit-price")!.hidden = !isLocked;
      button.setAttribute("aria-pressed", String(outfit === getOutfit()));
      button.setAttribute(
        "aria-label",
        isLocked ? `Locked: needs ${outfit.starsNeeded} stars` : outfit.name,
      );
    });
  }

  private pickOutfit(outfit: Outfit) {
    if (outfit.starsNeeded > countStars()) {
      byId("outfit-name").textContent = `Needs ${outfit.starsNeeded} stars`;
      return;
    }
    selectOutfit(outfit);
    sound.select();
    this.showGoals(getSelectedLevel());
  }

  private createOutfitButtons() {
    const picker = byId("outfit-picker");
    OUTFITS.forEach((outfit) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "outfit-button";
      // Keyboard players use the down arrow; focus would steal Space
      button.tabIndex = -1;

      const portrait = createPortrait(outfit.id);
      const price = document.createElement("span");
      price.className = "outfit-price";
      price.append(String(outfit.starsNeeded), createStar(true));
      button.append(portrait, price);

      button.addEventListener("pointerdown", (event) => {
        // Picking an outfit must not also start the run
        event.stopPropagation();
        event.preventDefault();
        this.pickOutfit(outfit);
      });
      picker.appendChild(button);
      this.outfitButtons.set(outfit, button);
    });
  }

  private setUpHelp() {
    const toggle = () => {
      this.isHelpOpen = !this.isHelpOpen;
      this.helpButton.setAttribute("aria-pressed", String(this.isHelpOpen));
      this.showGoals(getSelectedLevel());
    };
    this.helpButton.addEventListener("pointerdown", (event) => {
      event.stopPropagation();
      event.preventDefault();
      toggle();
    });

    document.addEventListener("keydown", (event) => {
      if (runState.phase !== "ready" || event.repeat) {
        return;
      }
      if (event.key === "h" || event.key === "H") {
        // New players see how to play anyway
        if (countStars() > 0) {
          toggle();
        }
      } else if (event.key === "ArrowDown" && !this.isHelpOpen) {
        event.preventDefault();
        const unlocked = OUTFITS.filter(({ starsNeeded }) =>
          starsNeeded <= countStars()
        );
        const next = (unlocked.indexOf(getOutfit()) + 1) % unlocked.length;
        this.pickOutfit(unlocked[next]);
      }
    });
  }

  // Where the best run is now, and how far ahead of it the runner is
  public showGhost(progress: number | null, secondsBehind: number | null) {
    this.ghostMarker.hidden = progress === null;
    if (progress === null || secondsBehind === null) {
      this.setText(this.ghostGap, "");
      return;
    }
    this.ghostMarker.style.setProperty("--ghost", progress.toFixed(3));
    const isBehind = secondsBehind > 0;
    this.setText(
      this.ghostGap,
      `${isBehind ? "+" : "−"}${formatDuration(Math.abs(secondsBehind))}`,
    );
    this.ghostGap.classList.toggle("is-behind", isBehind);
  }

  // Sets up the parts of the HUD that depend on the course
  public startRun() {
    const { level } = course;
    fillText("[data-goal-km]", String(level.distanceKm));
    this.hideTip();

    // On hills the same effort gives a different pace, so the panel
    // talks about effort and the chart shows what's coming
    const hasHills = course.stretches.length > 0;
    this.paceTitle.dataset.title = hasHills ? "Effort, pace /km" : "Pace /km";
    this.hills.hidden = !hasHills;
    if (hasHills) {
      this.drawElevation();
    }
    this.setUpPaceButtons();
    this.setUpRepeats();
    this.shownHillFactor = 0;
    this.updatePacePanel();
  }

  // Tells what to do now on interval runs, big and in the middle. The bar
  // fills while in Turbo; past the mark, the repeat counts
  private updateCue() {
    const cue = intervals.getCue();
    this.cue.hidden = cue === null;
    if (cue === null) {
      return;
    }
    if (this.cue.dataset.kind !== cue.kind) {
      this.cue.dataset.kind = cue.kind;
    }
    this.setText(byId("cue-speaker"), `Coach ${course.level.coach}`);
    this.setText(byId("cue-text"), cue.text);
    const share = intervals.getTurboShare();
    byId("cue-bar").hidden = share === null;
    if (share !== null) {
      byId("cue-fill").style.transform = `scaleX(${Math.min(1, share)})`;
      this.cue.classList.toggle("is-enough", share >= TURBO_SHARE);
    }
  }

  // A box for every repeat, and where to go fast along the course
  private setUpRepeats() {
    const { repeats, goalUnits, pushUnits } = course;
    const fastParts = pushUnits === null
      ? repeats
      : [...repeats, { startUnits: pushUnits, endUnits: goalUnits }];
    byId("hud-intervals").hidden = repeats.length === 0;
    byId("cue-mark").style.left = `${TURBO_SHARE * 100}%`;
    this.repeatBoxes = repeats.map(() => document.createElement("span"));
    byId("hud-repeat-boxes").replaceChildren(...this.repeatBoxes);
    byId("hud-repeats").replaceChildren(
      ...fastParts.map(({ startUnits, endUnits }) => {
        const mark = document.createElement("span");
        mark.style.left = `${(startUnits / goalUnits) * 100}%`;
        mark.style.width = `${((endUnits - startUnits) / goalUnits) * 100}%`;
        return mark;
      }),
    );
  }

  private updateRepeats() {
    const results = intervals.getResults();
    this.repeatBoxes.forEach((box, i) => {
      if (box.dataset.result !== results[i]) {
        box.dataset.result = results[i];
      }
    });
    if (this.repeatBoxes.length > 0) {
      this.setText(byId("hud-interval-label"), intervals.getLabel());
    }
    // The button to press now
    const suggested = intervals.getSuggestedZone() ??
      finalPush.getSuggestedZone();
    this.paceButtons.forEach((button, zone) => {
      button.classList.toggle("is-suggested", zone === suggested);
    });
  }

  public showResult(
    { previousBest, isNewBest }: FinishRecord,
    goals: GoalResult,
  ) {
    const { level } = course;
    const seconds = runState.getRaceSeconds();
    fillText("[data-level-finish]", level.finishTitle);
    fillText("[data-level-context]", level.typicalFinish);
    byId("finish-time").textContent = formatDuration(seconds);
    byId("finish-pace").textContent = formatDuration(
      seconds / level.distanceKm,
    );

    const { newOutfits } = goals;
    const news: string[] = [];
    if (newOutfits.length > 0) {
      const label = newOutfits.length === 1 ? "New outfit" : "New outfits";
      news.push(`${label}: ${newOutfits.join(", ")}!`);
    }
    if (previousBest !== null) {
      news.push(
        isNewBest
          ? `New best! It was ${formatDuration(previousBest)}`
          : `Your best: ${formatDuration(previousBest)}`,
      );
    }
    byId("finish-best").textContent = news.join(" · ");
    byId("finish-rank").textContent = "";
    this.showFinishGoals(level, goals);
    this.prepareShare(level, seconds, goals.met.size);

    byId("finish-stats").textContent = [
      level.intervals
        ? `Turbo repeats ${intervals.countDone()} of ${level.intervals.repeats}`
        : `In rhythm ${getRhythmPercent()}%`,
      countOf(runState.pickups, "good habit"),
      countOf(runState.hits, "setback"),
    ].join(" · ");

    byId("invite-text").textContent = level.clubRun
      ? `Now run it for real${describeClubRun(level.clubRun)}. New runners welcome!`
      : `Run with us in Eindhoven: ${describeNextRun()}. New runners welcome!`;
    byId("invite-from").textContent = `${FOUNDER}, founder`;

    this.showZoneBreakdown();
    byId("finish-tip").textContent = getFinishTip();
  }

  // Arrives a moment after the results, once the server has checked the run
  public showRank({ rank, seconds }: Entry, total: number) {
    if (runState.phase === "finished") {
      byId("finish-rank").textContent =
        `Club leaderboard: ${rank} of ${total} with ${formatDuration(seconds)}`;
    }
  }

  private setUpInvite() {
    const links = { "invite-meetup": "meetup", "invite-strava": "strava" };
    Object.entries(links).forEach(([id, name]) => {
      const link = byId(id) as HTMLAnchorElement;
      link.href = CLUB_LINKS[name as keyof typeof CLUB_LINKS];
      // Opening the club's page must not also leave the results
      link.addEventListener("pointerdown", (event) => event.stopPropagation());
      link.addEventListener("keydown", (event) => {
        if (event.key === "Enter") {
          event.stopPropagation();
        }
      });
      link.addEventListener("click", () => link.blur());
    });
  }

  // Stars met in this run, with the ones earned for the first time popping in
  private showFinishGoals(level: Level, { met, newlyEarned }: GoalResult) {
    let order = 0;
    byId("finish-goals").replaceChildren(
      ...getGoals(level).map(({ id, shortLabel }) => {
        const item = document.createElement("li");
        item.classList.toggle("is-met", met.has(id));
        if (newlyEarned.has(id)) {
          item.classList.add("is-new");
          item.style.setProperty("--order", String(order++));
        }
        item.append(createStar(met.has(id)), shortLabel);
        return item;
      }),
    );
  }

  // Draws the picture right away: phones only open their share menu if
  // nothing slow happens after the tap
  private prepareShare(level: Level, seconds: number, stars: number) {
    const result = { level, seconds, stars };
    let image: Blob | null = null;
    createShareImage(result).then((blob) => image = blob);

    this.shareButton.textContent = "Share";
    this.shareButton.onpointerdown = (event) => event.stopPropagation();
    this.shareButton.onkeydown = (event) => event.stopPropagation();
    this.shareButton.onclick = async () => {
      // Keeping the focus would make Space share again instead of continue
      this.shareButton.blur();
      const { isSaved, isCopied } = await shareResult(
        getShareText(result),
        image,
      );
      const done = [isSaved && "Picture saved", isCopied && "Text copied"]
        .filter(Boolean);
      if (done.length > 0) {
        this.shareButton.textContent = done.join(" · ");
      }
    };
  }

  // Shows what a pickup or setback teaches, the first time it comes up
  public showTip(name: string, kind: ObstacleKind) {
    const { label, tip } = getItemTip(name, kind);
    this.tip.dataset.kind = kind;
    byId("item-tip-label").textContent = label;
    byId("item-tip-text").textContent = tip;
    this.tip.classList.add("is-visible");
    this.tipHideAt = getElapsedTime() + tipDuration;
  }

  // Energy won or lost, floating up beside the runner
  public showGain(amount: number, name: string, kind: ObstacleKind) {
    const label = document.createElement("small");
    label.textContent = getItemTip(name, kind).label;
    this.gain.replaceChildren(
      amount > 0 ? `+${amount} ` : `−${-amount} `,
      label,
    );
    this.flash(this.gain, amount > 0 ? "is-up" : "is-down");
  }

  // Shows a speech bubble over the runner; null keeps it up until replaced
  public say(text: string, seconds: number | null = bubbleDuration) {
    this.bubble.textContent = text;
    this.bubble.classList.add("is-visible");
    this.bubbleHideAt = seconds === null ? null : getElapsedTime() + seconds;
  }

  // A bubble that moves along with the coach or founder beside the track
  public showClubSpeech(speech: Speech | null) {
    this.clubBubble.classList.toggle("is-visible", speech !== null);
    if (speech === null) {
      return;
    }
    if (this.shownText.get(this.clubBubble) !== speech.text) {
      this.setText(this.clubBubble, speech.text);
      this.clubBubbleWidth = this.clubBubble.offsetWidth;
    }
    const { x, y } = this.toPixels(
      speech.x,
      // Up and down the hills with them
      speech.y + terrain.getOffset(speech.x),
    );
    // Fully in view as soon as they are
    const furthest = this.gameWidth - this.clubBubbleWidth * 0.95;
    this.clubBubble.style.left = `${Math.min(x, furthest)}px`;
    this.clubBubble.style.top = `${y}px`;
  }

  public update() {
    this.setText(this.distanceText, runState.getDistanceKm().toFixed(1));
    this.distanceFill.style.transform = `scaleX(${runState.getProgress()})`;
    this.setText(this.clock, formatDuration(runState.getRaceSeconds()));

    // The pace actually run right now: slower uphill, nothing while waiting
    const speed = mainCharacter.getWorldSpeed();
    const hillFactor = mainCharacter.getHillFactor();
    this.setText(
      this.livePace,
      effort.isCatchingBreath ? "Resting" : speed === 0 ? "Waiting" : `${
        formatDuration(course.paceZones[effort.zone].secondsPerKm / hillFactor)
      } /km`,
    );
    if (hillFactor !== this.shownHillFactor) {
      this.shownHillFactor = hillFactor;
      this.updatePaceTimes(hillFactor);
    }

    if (!this.hills.hidden) {
      this.setText(
        this.grade,
        describeGrade(course.getGrade(runState.getDistanceUnits())),
      );
      this.elevationMarker.setAttribute(
        "x",
        (runState.getProgress() * 100 - 1.5).toFixed(1),
      );
    }

    this.updateRepeats();
    this.updateCue();

    const energyShare = effort.getEnergyShare();
    this.energyFill.style.transform = `scaleX(${energyShare})`;
    const energyLevel = energyShare > 0.5
      ? "high"
      : energyShare > 0.25
      ? "mid"
      : "low";
    if (energyLevel !== this.shownEnergyLevel) {
      this.shownEnergyLevel = energyLevel;
      this.energy.dataset.level = energyLevel;
    }

    // The bar under the chosen pace fills as the rhythm builds
    this.pacePanel.style.setProperty("--rhythm", effort.rhythm.toFixed(2));
    const isInRhythm = effort.isInRhythm();
    this.setText(this.energyLabel, isInRhythm ? "In rhythm" : "Energy");
    this.hud.classList.toggle("is-in-rhythm", isInRhythm);

    this.followTerrain();

    const now = getElapsedTime();
    if (this.bubbleHideAt !== null && now >= this.bubbleHideAt) {
      this.bubble.classList.remove("is-visible");
      this.bubbleHideAt = null;
    }
    if (this.tipHideAt !== null && now >= this.tipHideAt) {
      this.hideTip();
    }
  }

  // Writes text only when it changed, to keep each frame cheap
  private setText(element: HTMLElement, text: string) {
    if (this.shownText.get(element) !== text) {
      this.shownText.set(element, text);
      element.textContent = text;
    }
  }

  public hideTip() {
    this.tip.classList.remove("is-visible");
    this.tipHideAt = null;
  }

  private createLevelButtons() {
    LEVELS.forEach((level) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "level-button";
      button.dataset.level = level.id;
      // Keyboard players use the arrow keys; focus would steal Space
      button.tabIndex = -1;
      const stars = document.createElement("span");
      stars.className = "level-stars";
      button.append(level.name, stars);
      this.levelPicker.appendChild(button);
      this.levelButtons.set(level.id, button);
    });

    // Picking a run must not also start it
    this.levelPicker.addEventListener("pointerdown", (event) => {
      event.stopPropagation();
      event.preventDefault();
      const button = (event.target as HTMLElement).closest<HTMLElement>(
        ".level-button",
      );
      if (button?.dataset.level) {
        selectLevel(button.dataset.level);
      }
    });
  }

  private setUpSoundButton() {
    const update = () => {
      this.soundButton.setAttribute("aria-pressed", String(!sound.isMuted));
    };
    update();
    sound.onToggle = update;

    // Muting must not also make the runner jump
    this.soundButton.addEventListener("pointerdown", (event) => {
      event.stopPropagation();
      event.preventDefault();
      sound.toggleMute();
    });
  }

  private createPaceButtons() {
    // Fastest on top, like a gear lever
    [...PACE_ZONE_ORDER].reverse().forEach((zone) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "pace-button";
      button.dataset.zone = zone;
      // Keyboard players use the arrow keys; focus would steal Space
      button.tabIndex = -1;
      button.innerHTML = 
        `<span class="pace-name"></span><span class="pace-time"></span>`;
      this.pacePanel.appendChild(button);
      this.paceButtons.set(zone, button);
    });
    this.setUpPaceButtons();
    this.updatePaceTimes(1);

    // Picking a pace must not also make the runner jump
    this.pacePanel.addEventListener("pointerdown", (event) => {
      event.stopPropagation();
      event.preventDefault();
      const button = (event.target as HTMLElement).closest<HTMLElement>(
        ".pace-button",
      );
      if (button) {
        effort.selectZone(button.dataset.zone as PaceZone);
      }
    });
  }

  // Shows the paces of this run; interval runs have two of their own
  private setUpPaceButtons() {
    const { paceOrder, paceZones } = course;
    this.pacePanel.classList.toggle("has-two", paceOrder.length === 2);
    this.paceButtons.forEach((button, zone) => {
      button.hidden = !paceOrder.includes(zone);
      button.querySelector(".pace-name")!.textContent = paceZones[zone].label;
    });
  }

  // Same effort, different pace: uphill every button shows a slower time
  private updatePaceTimes(hillFactor: number) {
    this.paceButtons.forEach((button, zone) => {
      button.querySelector(".pace-time")!.textContent = formatDuration(
        course.paceZones[zone].secondsPerKm / hillFactor,
      );
    });
  }

  private updatePacePanel() {
    this.pacePanel.classList.toggle("is-exhausted", effort.isExhausted);
    this.paceTitle.textContent = effort.isExhausted
      ? "Out of breath"
      : this.paceTitle.dataset.title ?? "Pace /km";
    this.paceButtons.forEach((button, zone) => {
      button.setAttribute("aria-pressed", String(zone === effort.zone));
      button.disabled = effort.isExhausted && zone !== "walk";
    });
  }

  // Elevation chart across the whole course, 100 wide and 24 tall
  private drawElevation() {
    const profile = course.getElevationProfile();
    const heights = profile.map(({ meters }) => meters);
    const low = Math.min(...heights);
    const range = Math.max(1, Math.max(...heights) - low);
    const points = profile.map(({ units, meters }) => {
      const x = (units / course.goalUnits) * 100;
      const y = 22 - ((meters - low) / range) * 18;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });
    this.elevationLine.setAttribute("points", points.join(" "));
  }

  private showZoneBreakdown() {
    const shares = getZoneShares();
    const bar = byId("finish-zone-bar");
    const legend = byId("finish-zone-legend");
    bar.replaceChildren();
    legend.replaceChildren();

    PACE_ZONE_ORDER.filter((zone) => shares[zone] >= 0.005).forEach((zone) => {
      const segment = document.createElement("span");
      segment.dataset.zone = zone;
      segment.style.flexGrow = String(shares[zone]);
      bar.appendChild(segment);

      const item = document.createElement("span");
      item.dataset.zone = zone;
      item.textContent = `${course.paceZones[zone].label} ${
        Math.round(shares[zone] * 100)
      }%`;
      legend.appendChild(item);
    });
  }

  // Keeps the bubble with the runner while a hill moves them up
  private followTerrain() {
    const { top, bottom } = getCameraBounds();
    const lift = terrain.getOffset(getCharacterPosition().x);
    const pixels = Math.round((lift / (top - bottom)) * this.gameHeight);
    if (pixels !== this.shownLift) {
      this.shownLift = pixels;
      this.positionBubble();
    }
  }

  // Anchors the bubble above where the runner stands
  private positionBubble() {
    const position = getCharacterPosition();
    const spot = this.toPixels(position.x, position.y + bubbleOffsetY);
    const { x } = spot;
    const y = spot.y - this.shownLift;
    this.bubble.style.left = `${x}px`;
    this.bubble.style.top = `${y}px`;
    this.gain.style.left = `${x}px`;
    this.gain.style.top = `${y}px`;
  }

  private toPixels(worldX: number, worldY: number) {
    const { left, right, top, bottom } = getCameraBounds();
    return {
      x: ((worldX - left) / (right - left)) * this.gameWidth,
      y: ((top - worldY) / (top - bottom)) * this.gameHeight,
    };
  }

  private flash(element: HTMLElement, className: string) {
    element.classList.remove("is-up", "is-down");
    // Reading layout restarts the CSS animation
    void element.offsetWidth;
    element.classList.add(className);
  }
}
