import { OUTFITS } from "./characters/main/outfits.ts";
import { drawRunnerAnimation } from "./characters/main/runnerArt.ts";
import { paintFrame } from "./characters/main/runnerFlipBook.ts";
import { Board, Entry, leaderboard, LeaderboardError } from "./leaderboard.ts";
import { getSelectedLevel, Level, LEVELS } from "./levels.ts";
import { formatDuration } from "./pace.ts";
import { runState } from "./runState.ts";
import { sound } from "./sound.ts";

const byId = (id: string) => document.getElementById(id)!;

const MESSAGES: Record<string, string> = {
  "offline": "Can't reach the leaderboard. Try again later.",
  "bad-name": "Use 2 to 16 letters or numbers.",
  "name-taken": "Someone already has that name.",
  "too-many": "That's a lot at once. Try again in a minute.",
};

function getMessage(error: unknown) {
  const code = error instanceof LeaderboardError ? error.code : "";
  return MESSAGES[code] ?? "Something went wrong. Try again later.";
}

// Head and shoulders of the runner in an outfit
export function createPortrait(outfitId: string) {
  const outfit = OUTFITS.find(({ id }) => id === outfitId) ?? OUTFITS[0];
  const portrait = document.createElement("canvas");
  portrait.width = 24;
  portrait.height = 24;
  paintFrame(
    portrait.getContext("2d")!,
    drawRunnerAnimation("idle", outfit)[0],
    -13,
    -5,
  );
  return portrait;
}

// The club leaderboard over the start and finish screens: the fastest ten,
// where you are, and joining. While it's open the game hears no keys or taps
export class LeaderboardPanel {
  private panel = byId("leaderboard");
  private openButton = byId("leaderboard-button");
  private finishButton = byId("finish-leaderboard-button");
  private tabs = byId("leaderboard-tabs");
  private list = byId("leaderboard-list");
  private status = byId("leaderboard-status");
  private form = byId("leaderboard-form") as HTMLFormElement;
  private nameInput = byId("leaderboard-name") as HTMLInputElement;
  private submitButton = byId("leaderboard-submit") as HTMLButtonElement;
  private member = byId("leaderboard-member");
  private leaveButton = byId("leaderboard-leave");

  private level = getSelectedLevel();
  private board: Board | null = null;
  // False on a host without the leaderboard, or before it answered
  private isAvailable = false;
  private isRenaming = false;
  private isSureToLeave = false;

  constructor() {
    this.createTabs();
    this.setUpInput();
    this.checkAvailable();
  }

  // The buttons only show where they work and don't get in the way
  public updateButtons() {
    this.openButton.hidden = !this.isAvailable || runState.phase !== "ready";
    this.finishButton.hidden = !this.isAvailable;
  }

  private get isOpen() {
    return !this.panel.hidden;
  }

  private async checkAvailable() {
    try {
      await leaderboard.load(this.level);
      this.isAvailable = true;
      this.updateButtons();
      await leaderboard.handInAll();
    } catch {
      // Stays hidden
    }
  }

  private open(level: Level) {
    this.panel.hidden = false;
    sound.select();
    this.isRenaming = false;
    this.show(level);
  }

  private close() {
    this.panel.hidden = true;
    this.nameInput.blur();
  }

  private async show(level: Level) {
    this.level = level;
    this.board = null;
    this.isSureToLeave = false;
    this.status.textContent = "Loading…";
    this.render();
    try {
      const board = await leaderboard.load(level);
      // Another tab may have been picked while this one was loading
      if (level === this.level) {
        this.board = board;
        this.status.textContent = board.total === 0
          ? "No times yet. Be the first!"
          : "";
        this.render();
      }
    } catch (error) {
      if (level === this.level) {
        this.status.textContent = getMessage(error);
      }
    }
  }

  private render() {
    this.tabs.querySelectorAll("button").forEach((button) => {
      button.setAttribute(
        "aria-pressed",
        String(button.dataset.level === this.level.id),
      );
    });

    const { board } = this;
    const rows = board ? board.top.map((entry) => this.createRow(entry)) : [];
    if (board?.mine && !board.top.some(({ isMe }) => isMe)) {
      const row = this.createRow(board.mine);
      row.classList.add("is-below");
      rows.push(row);
    }
    this.list.replaceChildren(...rows);

    const name = board?.name ?? null;
    this.form.hidden = !board || (name !== null && !this.isRenaming);
    this.member.hidden = name === null || this.isRenaming;
    byId("leaderboard-member-name").textContent = name ?? "";
    this.submitButton.textContent = name === null ? "Join" : "Save";
    this.leaveButton.textContent = this.isSureToLeave
      ? "Delete my times?"
      : "Leave";
  }

  private createRow({ rank, name, outfit, seconds, isMe }: Entry) {
    const row = document.createElement("li");
    row.classList.toggle("is-me", isMe);
    const cell = (className: string, text: string) => {
      const element = document.createElement("span");
      element.className = className;
      element.textContent = text;
      return element;
    };
    row.append(
      cell("rank", `${rank}`),
      createPortrait(outfit),
      cell("name", name),
      cell("time", formatDuration(seconds)),
    );
    return row;
  }

  private async submitName() {
    this.submitButton.disabled = true;
    this.status.textContent = "Saving…";
    try {
      await leaderboard.join(this.nameInput.value);
      this.nameInput.blur();
      this.isRenaming = false;
      sound.pickup();
      await this.show(this.level);
      if (this.board && !this.board.mine) {
        this.status.textContent = "You're in! Finish a run to get a place.";
      }
    } catch (error) {
      this.status.textContent = getMessage(error);
    }
    this.submitButton.disabled = false;
  }

  private async leave() {
    if (!this.isSureToLeave) {
      this.isSureToLeave = true;
      this.render();
      return;
    }
    try {
      await leaderboard.leave();
      this.nameInput.value = "";
      await this.show(this.level);
    } catch (error) {
      this.status.textContent = getMessage(error);
    }
  }

  private createTabs() {
    LEVELS.forEach((level) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "level-button";
      button.dataset.level = level.id;
      button.textContent = level.name;
      button.addEventListener("click", () => this.show(level));
      this.tabs.appendChild(button);
    });
  }

  private setUpInput() {
    // A tap on these must not also start a run or continue
    [this.openButton, this.finishButton, this.panel].forEach((element) => {
      element.addEventListener("pointerdown", (event) => {
        event.stopPropagation();
      });
    });
    this.openButton.addEventListener("click", () => {
      this.openButton.blur();
      this.open(getSelectedLevel());
    });
    this.finishButton.addEventListener("click", () => {
      this.finishButton.blur();
      this.open(getSelectedLevel());
    });
    byId("leaderboard-close").addEventListener("click", () => this.close());
    byId("leaderboard-rename").addEventListener("click", () => {
      this.isRenaming = true;
      this.nameInput.value = this.board?.name ?? "";
      this.render();
      this.nameInput.focus();
    });
    this.leaveButton.addEventListener("click", () => this.leave());
    this.form.addEventListener("submit", (event) => {
      event.preventDefault();
      this.submitName();
    });

    // Heard before the game does: typing a name must not jump or mute
    document.addEventListener("keydown", (event) => {
      if (this.isOpen) {
        event.stopPropagation();
        if (event.key === "Escape") {
          this.close();
        }
      } else if (
        (event.key === "l" || event.key === "L") && !this.openButton.hidden
      ) {
        event.stopPropagation();
        this.open(getSelectedLevel());
      }
    }, { capture: true });
  }
}
