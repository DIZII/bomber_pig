import { LEVELS } from "../src/levels.js";
import { normalizePlayerName } from "../src/leaderboard.js";
import { isPossibleResult } from "../src/rules.js";

const TOP_SIZE = 10;
const MAX_BODY_BYTES = 1000;
const RUN_LIFETIME_MS = 24 * 60 * 60 * 1000;
// The run may be opened a little after the round has already begun on a slow connection.
const CLOCK_TOLERANCE_MS = 5000;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

class RequestError extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
  }
}

function levelOf(id) {
  const level = LEVELS.find((candidate) => candidate.id === id);
  if (!level) throw new RequestError(400, "unknown_level");
  return level;
}

async function readBody(request) {
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) throw new RequestError(413, "too_large");
  try {
    const body = JSON.parse(text);
    if (body && typeof body === "object") return body;
  } catch {
    // Falls through to the same answer as any other malformed body.
  }
  throw new RequestError(400, "bad_json");
}

async function topOf(db, levelId, player = "") {
  const { results } = await db.prepare(
    `SELECT name, score, time_left AS timeLeft, player = ?2 AS mine
     FROM scores WHERE level = ?1
     ORDER BY score DESC, time_left DESC, finished_at LIMIT ?3`,
  ).bind(levelId, player, TOP_SIZE).all();
  return results.map((entry) => ({ ...entry, mine: Boolean(entry.mine) }));
}

async function openRun(db, body, now) {
  const level = levelOf(body.level);
  const id = crypto.randomUUID();
  await db.batch([
    db.prepare("DELETE FROM runs WHERE started_at < ?1").bind(now - RUN_LIFETIME_MS),
    db.prepare("INSERT INTO runs (id, level, started_at) VALUES (?1, ?2, ?3)").bind(id, level.id, now),
  ]);
  return { run: id };
}

async function saveScore(db, body, now) {
  const level = levelOf(body.level);
  if (!UUID.test(body.run) || !UUID.test(body.player)) throw new RequestError(400, "bad_id");
  // Deleting first means a run can be spent only once, even by two requests at the same moment.
  const run = await db.prepare("DELETE FROM runs WHERE id = ?1 AND level = ?2 RETURNING started_at AS startedAt")
    .bind(body.run, level.id).first();
  if (!run) throw new RequestError(409, "unknown_run");
  if (!isPossibleResult(level, body)) throw new RequestError(422, "impossible_result");
  const playedMs = (level.time - body.timeLeft) * 1000;
  if (now - run.startedAt + CLOCK_TOLERANCE_MS < playedMs) throw new RequestError(422, "too_fast");

  await db.prepare(
    `INSERT INTO scores (level, player, name, score, time_left, finished_at)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6)
     ON CONFLICT (level, player) DO UPDATE SET
       name = excluded.name, score = excluded.score,
       time_left = excluded.time_left, finished_at = excluded.finished_at
     WHERE excluded.score > scores.score
       OR (excluded.score = scores.score AND excluded.time_left > scores.time_left)`,
  ).bind(level.id, body.player, normalizePlayerName(body.name), body.score, body.timeLeft, now).run();

  // A new name also replaces the one shown next to earlier results.
  await db.prepare("UPDATE scores SET name = ?2 WHERE player = ?1 AND name <> ?2")
    .bind(body.player, normalizePlayerName(body.name)).run();

  const { placement } = await db.prepare(
    `SELECT COUNT(*) + 1 AS placement FROM scores AS other
     JOIN scores AS own ON own.level = ?1 AND own.player = ?2
     WHERE other.level = ?1 AND (
       other.score > own.score
       OR (other.score = own.score AND other.time_left > own.time_left)
       OR (other.score = own.score AND other.time_left = own.time_left AND other.finished_at < own.finished_at))`,
  ).bind(level.id, body.player).first();
  return { placement, entries: await topOf(db, level.id, body.player) };
}

async function route(request, env, now) {
  const { pathname, searchParams } = new URL(request.url);
  const call = `${request.method} ${pathname}`;
  if (call === "GET /scores") return { entries: await topOf(env.DB, levelOf(searchParams.get("level")).id) };
  if (call !== "POST /runs" && call !== "POST /scores") throw new RequestError(404, "not_found");

  const visitor = request.headers.get("CF-Connecting-IP") ?? "unknown";
  if (env.LIMITER && !(await env.LIMITER.limit({ key: visitor })).success) throw new RequestError(429, "slow_down");
  const body = await readBody(request);
  return call === "POST /runs" ? openRun(env.DB, body, now) : saveScore(env.DB, body, now);
}

function corsHeaders(request, env) {
  const origin = request.headers.get("Origin");
  const allowed = String(env.ALLOWED_ORIGINS ?? "").split(",").map((value) => value.trim());
  return {
    Vary: "Origin",
    ...(allowed.includes(origin) && {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Methods": "GET, POST",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Max-Age": "86400",
    }),
  };
}

export async function handle(request, env, now = Date.now()) {
  const headers = corsHeaders(request, env);
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
  const answer = (status, body) => Response.json(body, { status, headers: { ...headers, "Cache-Control": "no-store" } });
  try {
    return answer(200, await route(request, env, now));
  } catch (error) {
    if (error instanceof RequestError) return answer(error.status, { error: error.message });
    console.error(error);
    return answer(500, { error: "server_error" });
  }
}

export default { fetch: (request, env) => handle(request, env) };
