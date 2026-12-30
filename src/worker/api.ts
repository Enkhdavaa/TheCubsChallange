import { OUTFITS } from "../game/characters/main/outfits.ts";
import { getRaceSeconds, Level, LEVELS } from "../game/levels.ts";
import { Env } from "./bindings.ts";
import { cleanName, getNameKey } from "./playerName.ts";
import { findProblem, RunReport } from "./verifyRun.ts";

// The club leaderboard:
//   GET    /api/leaderboard/:level  the fastest, and where you are
//   POST   /api/runs                a run starts
//   POST   /api/scores              a run is handed in
//   PUT    /api/player              join, or change your name
//   DELETE /api/player              leave, with all your times
// Players are known by a secret key their browser made up, sent in a header

const topCount = 10;
const maxBodyBytes = 20_000;
// A run may be handed in later, for instance after losing the connection
const maxRunAgeMs = 7 * 24 * 3600 * 1000;
// The start is reported over the network, so it can arrive a little late
const startSlackMs = 10_000;
const keyPattern = /^[\w-]{32,64}$/;

class ApiError extends Error {
  constructor(public status: number, public code: string) {
    super(code);
  }
}

interface Player {
  id: number;
  name: string;
}

interface Entry {
  rank: number;
  name: string;
  outfit: string;
  seconds: number;
  isMe: boolean;
}

export async function handleApi(request: Request, env: Env): Promise<Response> {
  try {
    const result = await route(request, env);
    return respond(200, result);
  } catch (error) {
    if (error instanceof ApiError) {
      return respond(error.status, { error: error.code });
    }
    console.error(error);
    return respond(500, { error: "server" });
  }
}

function respond(status: number, body: unknown) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

async function route(request: Request, env: Env): Promise<unknown> {
  const { method } = request;
  const { pathname } = new URL(request.url);

  if (method === "GET" && pathname.startsWith("/api/leaderboard/")) {
    const level = getLevel(pathname.slice("/api/leaderboard/".length));
    return await getLeaderboard(env, level, await findPlayer(request, env));
  }

  if (method !== "GET") {
    // The address is only counted for a minute, never stored
    const address = request.headers.get("CF-Connecting-IP") ?? "unknown";
    const { success } = await env.WRITE_LIMIT.limit({ key: address });
    if (!success) {
      throw new ApiError(429, "too-many");
    }
  }

  switch (`${method} ${pathname}`) {
    case "POST /api/runs":
      return await startRun(env, await readBody(request));
    case "POST /api/scores":
      return await submitScore(request, env, await readBody(request));
    case "PUT /api/player":
      return await savePlayer(request, env, await readBody(request));
    case "DELETE /api/player":
      return await removePlayer(request, env);
  }
  throw new ApiError(404, "not-found");
}

type Body = Record<string, unknown>;

async function readBody(request: Request): Promise<Body> {
  const text = await request.text();
  if (text.length > maxBodyBytes) {
    throw new ApiError(413, "too-large");
  }
  try {
    const body = JSON.parse(text);
    if (typeof body === "object" && body !== null && !Array.isArray(body)) {
      return body;
    }
  } catch {
    // Not JSON; answered below
  }
  throw new ApiError(400, "bad-request");
}

function getLevel(id: unknown): Level {
  const level = LEVELS.find((level) => level.id === id);
  if (!level) {
    throw new ApiError(404, "unknown-level");
  }
  return level;
}

function getOutfitId(id: unknown) {
  return OUTFITS.find((outfit) => outfit.id === id)?.id ?? OUTFITS[0].id;
}

// --- Players --------------------------------------------------------------

async function getKeyHash(request: Request): Promise<string | null> {
  const key = request.headers.get("X-Player-Key") ?? "";
  if (!keyPattern.test(key)) {
    return null;
  }
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(key),
  );
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

async function findPlayer(request: Request, env: Env): Promise<Player | null> {
  const hash = await getKeyHash(request);
  return hash === null
    ? null
    : await env.DB.prepare("SELECT id, name FROM players WHERE key_hash = ?")
      .bind(hash).first<Player>();
}

async function savePlayer(request: Request, env: Env, body: Body) {
  const hash = await getKeyHash(request);
  if (hash === null) {
    throw new ApiError(400, "bad-request");
  }
  const name = cleanName(body.name);
  if (name === null) {
    throw new ApiError(400, "bad-name");
  }

  // Does nothing when someone else has the name, even at the same moment
  const saved = await env.DB.prepare(
    `INSERT INTO players (key_hash, name, name_key, outfit, joined_at)
     SELECT ?1, ?2, ?3, ?4, ?5
     WHERE NOT EXISTS (
       SELECT 1 FROM players WHERE name_key = ?3 AND key_hash <> ?1
     )
     ON CONFLICT (key_hash) DO UPDATE SET
       name = excluded.name, name_key = excluded.name_key,
       outfit = excluded.outfit
     RETURNING name`,
  ).bind(hash, name, getNameKey(name), getOutfitId(body.outfit), Date.now())
    .first<{ name: string }>();
  if (!saved) {
    throw new ApiError(409, "name-taken");
  }
  return saved;
}

async function removePlayer(request: Request, env: Env) {
  const player = await findPlayer(request, env);
  if (player) {
    await env.DB.prepare("DELETE FROM scores WHERE player_id = ?")
      .bind(player.id).run();
    await env.DB.prepare("DELETE FROM players WHERE id = ?")
      .bind(player.id).run();
  }
  return {};
}

// --- Runs -----------------------------------------------------------------

async function startRun(env: Env, body: Body) {
  const level = getLevel(body.level);
  const now = Date.now();
  const runId = crypto.randomUUID();
  // Runs that were given up would pile up otherwise
  await env.DB.prepare("DELETE FROM runs WHERE started_at < ?")
    .bind(now - maxRunAgeMs).run();
  await env.DB.prepare(
    "INSERT INTO runs (id, level, started_at) VALUES (?, ?, ?)",
  ).bind(runId, level.id, now).run();
  return { runId };
}

function readRun(body: Body): RunReport {
  const { seconds, distances, pickups } = body;
  const isAmount = (value: unknown): value is number =>
    typeof value === "number" && Number.isFinite(value) && value >= 0;
  if (
    !isAmount(seconds) || !isAmount(pickups) || !Array.isArray(distances) ||
    distances.length === 0 || !distances.every(isAmount)
  ) {
    throw new ApiError(400, "bad-request");
  }
  return { seconds, distances, pickups };
}

async function submitScore(request: Request, env: Env, body: Body) {
  const player = await findPlayer(request, env);
  if (!player) {
    throw new ApiError(401, "not-joined");
  }
  const level = getLevel(body.level);
  const run = readRun(body);

  // Taking the run out makes sure it's handed in only once
  const started = typeof body.runId === "string"
    ? await env.DB.prepare(
      "DELETE FROM runs WHERE id = ? AND level = ? RETURNING started_at AS startedAt",
    ).bind(body.runId, level.id).first<{ startedAt: number }>()
    : null;
  if (!started) {
    throw new ApiError(409, "unknown-run");
  }

  const now = Date.now();
  const problem = now - started.startedAt + startSlackMs < run.seconds * 1000
    ? "finished before it could be"
    : findProblem(level, run);
  if (problem) {
    console.warn(`Turned down a ${level.id} run: ${problem}`);
    throw new ApiError(422, "not-possible");
  }

  await env.DB.prepare(
    `INSERT INTO scores (player_id, level, play_ms, set_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT (player_id, level) DO UPDATE SET
       play_ms = excluded.play_ms, set_at = excluded.set_at
     WHERE excluded.play_ms < scores.play_ms`,
  ).bind(player.id, level.id, Math.round(run.seconds * 1000), now).run();
  await env.DB.prepare("UPDATE players SET outfit = ? WHERE id = ?")
    .bind(getOutfitId(body.outfit), player.id).run();

  return await getStanding(env, level, player);
}

// --- Leaderboard ----------------------------------------------------------

interface ScoreRow {
  playerId: number;
  name: string;
  outfit: string;
  playMs: number;
}

const scoreColumns = `SELECT players.id AS playerId, players.name,
  players.outfit, scores.play_ms AS playMs
  FROM scores JOIN players ON players.id = scores.player_id
  WHERE scores.level = ?`;

function toEntry(row: ScoreRow, rank: number, level: Level, me: Player | null) {
  const entry: Entry = {
    rank,
    name: row.name,
    outfit: row.outfit,
    seconds: getRaceSeconds(level, row.playMs / 1000),
    isMe: row.playerId === me?.id,
  };
  return entry;
}

async function getStanding(env: Env, level: Level, me: Player | null) {
  const { total } = (await env.DB.prepare(
    "SELECT COUNT(*) AS total FROM scores WHERE level = ?",
  ).bind(level.id).first<{ total: number }>())!;
  const row = me && await env.DB.prepare(`${scoreColumns} AND players.id = ?`)
    .bind(level.id, me.id).first<ScoreRow>();
  if (!row) {
    return { total, mine: null };
  }

  // Of two equal times, the first one set is ahead
  const { ahead } = (await env.DB.prepare(
    `SELECT COUNT(*) AS ahead FROM scores, (
       SELECT play_ms, set_at, player_id FROM scores
       WHERE level = ?1 AND player_id = ?2
     ) AS mine
     WHERE scores.level = ?1 AND
       (scores.play_ms, scores.set_at, scores.player_id) <
       (mine.play_ms, mine.set_at, mine.player_id)`,
  ).bind(level.id, row.playerId).first<{ ahead: number }>())!;
  return { total, mine: toEntry(row, ahead + 1, level, me) };
}

async function getLeaderboard(env: Env, level: Level, me: Player | null) {
  const { results } = await env.DB.prepare(
    `${scoreColumns}
     ORDER BY scores.play_ms, scores.set_at, scores.player_id LIMIT ?`,
  ).bind(level.id, topCount).all<ScoreRow>();
  return {
    name: me?.name ?? null,
    top: results.map((row, i) => toEntry(row, i + 1, level, me)),
    ...await getStanding(env, level, me),
  };
}
