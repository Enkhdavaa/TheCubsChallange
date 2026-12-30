import { Outfit, OUTFITS } from "./characters/main/outfits.ts";
import { mainCharacter } from "./characters/main/mainCharacter.ts";
import { createRunnerFlipBook } from "./characters/main/runnerFlipBook.ts";
import { RunnerAnimation } from "./characters/main/runnerArt.ts";
import { finalPush } from "./finalPush.ts";
import { getDeltaTime } from "./helper/frameCallback.ts";
import { getSelectedLevel } from "./levels.ts";
import { getWorldSpeed } from "./pace.ts";
import { getCharacterPosition } from "./positions.ts";
import { runState } from "./runState.ts";

// Fellow Cubs on social runs. They keep to a chatting pace, except in a final
// push, when they speed up too: run faster and they fall behind, slow down and they come back. Nobody is left behind, so
// they never run ahead

const chattingSpeed = getWorldSpeed("easy");
const pushSpeed = getWorldSpeed("fast");
// How much quicker than their own pace they come back
const catchUpFactor = 1.25;
// Slower than halfway between walking and easy looks like walking
const walkBelow = (getWorldSpeed("walk") + chattingSpeed) / 2;
// World units behind the runner: out of the chat, back in it, and the most
const leftBehind = -2.5;
const together = -0.2;
const furthest = -6;

const clubKit = OUTFITS[0];

interface Member {
  outfit: Outfit;
  // Beside the runner, a bit further up the road
  x: number;
  y: number;
  z: number;
  // So they don't step in time
  strideSeconds: number;
}

const MEMBERS: Member[] = [
  {
    outfit: {
      ...clubKit,
      shirt: "#e64980",
      shirtLight: "#f783ac",
      shirtShade: "#a61e4d",
      shoe: "#f8f9fa",
      shoeShade: "#adb5bd",
    },
    x: -0.85,
    y: 0.26,
    z: -0.3,
    strideSeconds: 0.66,
  },
  {
    outfit: {
      ...clubKit,
      shirt: "#339af0",
      shirtLight: "#74c0fc",
      shirtShade: "#1864ab",
      shoe: "#ffd43b",
      shoeShade: "#d9a406",
    },
    x: 0.8,
    y: 0.4,
    z: -0.35,
    strideSeconds: 0.74,
  },
];

type Pose = Extract<RunnerAnimation, "idle" | "walk" | "run" | "cheer">;

export class RunningGroup {
  private members = MEMBERS.map((member) => ({
    ...member,
    flipBooks: {
      idle: createRunnerFlipBook("idle", 1.7, member.outfit),
      walk: createRunnerFlipBook("walk", 0.8, member.outfit),
      run: createRunnerFlipBook("run", member.strideSeconds, member.outfit),
      cheer: createRunnerFlipBook("cheer", 0.65, member.outfit),
    },
  }));
  private pose: Pose | null = null;
  // World units ahead of the runner; never above 0
  private gap = 0;
  private isTogether = true;

  constructor(private onSay: (message: string) => void) {}

  public start() {
    this.gap = 0;
    this.isTogether = true;
  }

  public update() {
    if (!getSelectedLevel().isSocial) {
      this.show(null);
      return;
    }
    switch (runState.phase) {
      case "ready":
        this.gap = 0;
        this.show("idle");
        break;
      case "running":
        this.run();
        break;
      case "finished":
        // Whoever was behind still comes in
        this.gap = Math.min(
          0,
          this.gap + chattingSpeed * catchUpFactor * getDeltaTime(),
        );
        this.show(this.gap < 0 ? "run" : "cheer");
        break;
    }
    this.place();
  }

  private run() {
    const runnerSpeed = mainCharacter.getWorldSpeed();
    const ownSpeed = finalPush.isPushing() ? pushSpeed : chattingSpeed;
    const isTooFast = runnerSpeed > ownSpeed;
    let speed = isTooFast ? ownSpeed : ownSpeed * catchUpFactor;
    this.gap += (speed - runnerSpeed) * getDeltaTime();
    if (this.gap >= 0) {
      this.gap = 0;
      speed = runnerSpeed;
    }
    this.gap = Math.max(furthest, this.gap);
    this.show(speed < 0.5 ? "idle" : speed < walkBelow ? "walk" : "run");

    if (this.isTogether && this.gap < leftBehind) {
      this.isTogether = false;
      this.onSay("Too fast to chat! Where's the group?");
    } else if (!this.isTogether && this.gap > together) {
      this.isTogether = true;
      this.onSay("Back with the group!");
    }
  }

  private place() {
    const { x, y } = getCharacterPosition();
    this.members.forEach((member) => {
      const flipBook = member.flipBooks[this.pose!];
      flipBook.setPosition(x + member.x + this.gap, y + member.y, member.z);
      flipBook.update();
    });
  }

  private show(pose: Pose | null) {
    if (pose === this.pose) {
      return;
    }
    this.members.forEach(({ flipBooks }) => {
      if (this.pose) {
        flipBooks[this.pose].hide();
      }
      if (pose) {
        flipBooks[pose].show();
      }
    });
    this.pose = pose;
  }
}
