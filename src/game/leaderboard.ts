import { getOutfit } from "./characters/main/outfits.ts";
import { readItem, removeItem, writeItem } from "./helper/storage.ts";
import { Level, LEVELS } from "./levels.ts";

// Talks to the club leaderboard (src/worker). Playing never waits for it:
// without a connection, or on a host without it, the game works the same

// Known to the server only as a hash; whoever has it can change the name
const keyStorage = "cubs-run:player";
// A finished run that still has to be handed in, per level
const pendingStorage = (levelId: string) => `cubs-run:pending:${levelId}`;
const timeoutMs = 8000;

export interface Entry {
  rank: number;
  name: string;
  outfit: string;
  seconds: number;
  isMe: boolean;
}

export interface Standing {
  total: number;
  mine: Entry | null;
}

export interface Board extends Standing {
  // The player's own name once they joined
  name: string | null;
  top: Entry[];
}

export interface FinishedRun {
  // Seconds of play
  seconds: number;
  // As recorded for the ghost
  distances: number[];
  pickups: number;
}

interface PendingRun extends FinishedRun {
  runId: string;
}

export class LeaderboardError extends Error {
  // 0 when the server couldn't be reached
  constructor(public status: number, public code: string) {
    super(code);
  }
}

async function call<T>(method: string, path: string, body?: unknown) {
  const key = readItem(keyStorage);
  let response: Response;
  let data;
  try {
    response = await fetch(`/api/${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(key ? { "X-Player-Key": key } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    data = await response.json();
  } catch {
    throw new LeaderboardError(0, "offline");
  }
  if (!response.ok) {
    throw new LeaderboardError(response.status, data?.error ?? "server");
  }
  return data as T;
}

class Leaderboard {
  // The run being played, as the server knows it; null when it doesn't
  private runId: Promise<string | null> = Promise.resolve(null);

  public hasJoined() {
    return readItem(keyStorage) !== null;
  }

  public load(level: Level) {
    return call<Board>("GET", `leaderboard/${level.id}`);
  }

  // Tells the server a run starts, so it knows how long it really took
  public startRun(level: Level) {
    this.runId = call<{ runId: string }>("POST", "runs", { level: level.id })
      .then(({ runId }) => runId, () => null);
  }

  // Keeps the run until it's handed in: right away for members, for others
  // when they join. Null when it couldn't be, or not yet
  public async finishRun(
    level: Level,
    run: FinishedRun,
  ): Promise<Standing | null> {
    const runId = await this.runId;
    const waiting = this.loadPending(level);
    if (runId && (!waiting || run.seconds < waiting.seconds)) {
      const pending: PendingRun = { ...run, runId };
      writeItem(pendingStorage(level.id), JSON.stringify(pending));
    }
    return await this.handIn(level);
  }

  public async join(name: string) {
    const isNew = !this.hasJoined();
    if (isNew) {
      writeItem(keyStorage, createKey());
    }
    try {
      await call("PUT", "player", { name, outfit: getOutfit().id });
    } catch (error) {
      if (isNew) {
        removeItem(keyStorage);
      }
      throw error;
    }
    await this.handInAll();
  }

  public async leave() {
    await call("DELETE", "player");
    removeItem(keyStorage);
    LEVELS.forEach(({ id }) => removeItem(pendingStorage(id)));
  }

  // Runs left over from when there was no connection
  public async handInAll() {
    for (const level of LEVELS) {
      await this.handIn(level);
    }
  }

  private async handIn(level: Level): Promise<Standing | null> {
    const pending = this.loadPending(level);
    if (!pending || !this.hasJoined()) {
      return null;
    }
    try {
      const standing = await call<Standing>("POST", "scores", {
        ...pending,
        level: level.id,
        outfit: getOutfit().id,
      });
      this.forget(level, pending);
      return standing;
    } catch (error) {
      const { status } = error as LeaderboardError;
      // Try again later, unless the server won't ever take this one
      if (status >= 400 && status < 500 && status !== 429 && status !== 401) {
        this.forget(level, pending);
      }
      return null;
    }
  }

  // A better run may have been stored in the meantime; that one stays
  private forget(level: Level, { runId }: PendingRun) {
    if (this.loadPending(level)?.runId === runId) {
      removeItem(pendingStorage(level.id));
    }
  }

  private loadPending(level: Level): PendingRun | null {
    try {
      return JSON.parse(readItem(pendingStorage(level.id)) ?? "null");
    } catch {
      return null;
    }
  }
}

function createKey() {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export const leaderboard = new Leaderboard();
