import test from "node:test";
import assert from "node:assert/strict";
import { createTestDatabase } from "./helpers/d1.mjs";
import { handle } from "../server/worker.js";
import { LEVELS } from "../src/levels.js";
import { escapeScore, isPossibleResult, mostFieldPoints } from "../src/rules.js";

const ORIGIN = "https://dizii.github.io";
const LEVEL = LEVELS[0];
const START = 1_800_000_000_000;
const playerId = (number) => `00000000-0000-4000-8000-${String(number).padStart(12, "0")}`;

async function createServer(extra = {}) {
  const env = { DB: await createTestDatabase(), ALLOWED_ORIGINS: `${ORIGIN},http://localhost:4173`, ...extra };
  const send = async (method, path, body, { now = START, origin = ORIGIN } = {}) => {
    const response = await handle({
      method,
      url: `https://board.test${path}`,
      headers: new Map([["Origin", origin], ["CF-Connecting-IP", "192.0.2.1"]]),
      text: async () => (typeof body === "string" ? body : JSON.stringify(body)),
    }, env, now);
    return { status: response.status, headers: response.headers, body: response.status === 204 ? null : await response.json() };
  };
  const play = async (player, name, fieldPoints, timeLeft, { level = LEVEL, seconds = level.time - timeLeft, now = START } = {}) => {
    const { body } = await send("POST", "/runs", { level: level.id }, { now });
    const result = { run: body.run, player: playerId(player), level: level.id, name, score: escapeScore(fieldPoints, timeLeft), timeLeft };
    return { result, answer: await send("POST", "/scores", result, { now: now + seconds * 1000 }) };
  };
  return { send, play };
}

test("results are ranked and private ids stay private", async () => {
  const { send, play } = await createServer();
  await play(1, "Аня", 500, 100);
  await play(2, "Боря", 900, 100);
  const { answer } = await play(3, "  Вера   Х ", 700, 100);
  assert.equal(answer.status, 200);
  assert.equal(answer.body.placement, 2);
  assert.deepEqual(answer.body.entries.map(({ name, mine }) => [name, mine]), [["Боря", false], ["Вера Х", true], ["Аня", false]]);
  const { body } = await send("GET", `/scores?level=${LEVEL.id}`);
  assert.deepEqual(Object.keys(body.entries[0]).sort(), ["mine", "name", "score", "timeLeft"]);
  assert.deepEqual((await send("GET", `/scores?level=${LEVELS[1].id}`)).body.entries, []);
});

test("a player keeps only the best result", async () => {
  const { play } = await createServer();
  await play(1, "Аня", 900, 100);
  const worse = (await play(1, "Аня", 300, 100)).answer.body;
  assert.equal(worse.entries.length, 1);
  assert.equal(worse.entries[0].score, escapeScore(900, 100));
  const better = (await play(1, "Анна", 950, 110)).answer.body;
  assert.deepEqual(better.entries, [{ name: "Анна", score: escapeScore(950, 110), timeLeft: 110, mine: true }]);
});

test("a new name replaces the old one everywhere, even after a weaker result", async () => {
  const { send, play } = await createServer();
  await play(1, "Хрю", 900, 100);
  await play(2, "Хрю", 800, 100);
  await play(1, "Аня", 300, 60, { level: LEVELS[1] });
  const { body } = await send("GET", `/scores?level=${LEVEL.id}`);
  assert.deepEqual(body.entries.map(({ name }) => name), ["Аня", "Хрю"]);
});

test("a run is spent once and only on its own level", async () => {
  const { send, play } = await createServer();
  const { result } = await play(1, "Аня", 500, 100);
  const again = await send("POST", "/scores", result, { now: START + 200_000 });
  assert.equal(again.status, 409);
  const { body } = await send("POST", "/runs", { level: LEVELS[1].id });
  const other = await send("POST", "/scores", { ...result, run: body.run }, { now: START + 200_000 });
  assert.equal(other.status, 409);
});

test("impossible and too fast results are refused", async () => {
  const { play } = await createServer();
  const most = mostFieldPoints(LEVEL);
  assert.equal((await play(1, "Аня", most, 60)).answer.status, 200);
  assert.equal((await play(2, "Боря", most + 25, 60)).answer.status, 422);
  assert.equal((await play(2, "Боря", 510, 60)).answer.status, 422);
  assert.equal((await play(2, "Боря", 100, 60)).answer.status, 422);
  assert.equal((await play(2, "Боря", 500, LEVEL.time)).answer.status, 422);
  const hasty = await play(2, "Боря", 500, 60, { seconds: 30 });
  assert.equal(hasty.answer.status, 422);
  assert.equal(hasty.answer.body.error, "too_fast");
  assert.equal((await play(2, "Боря", 500, 60, { seconds: LEVEL.time - 60 - 3 })).answer.status, 200);
});

test("only the ten best results are sent, with the true place", async () => {
  const { play } = await createServer();
  for (let player = 1; player <= 11; player += 1) await play(player, `П${player}`, 300 + player * 25, 100);
  const { body } = (await play(12, "Последний", 300, 100)).answer;
  assert.equal(body.entries.length, 10);
  assert.equal(body.placement, 12);
  assert.ok(body.entries.every(({ mine }) => !mine));
});

test("equal results keep the order of arrival", async () => {
  const { play } = await createServer();
  await play(5, "Первый", 500, 100);
  const { body } = (await play(1, "Второй", 500, 100, { now: START + 1000 })).answer;
  assert.equal(body.placement, 2);
  assert.deepEqual(body.entries.map(({ name }) => name), ["Первый", "Второй"]);
});

test("broken requests get a clear refusal", async () => {
  const { send } = await createServer();
  assert.equal((await send("POST", "/runs", "{oops")).status, 400);
  assert.equal((await send("POST", "/runs", "null")).status, 400);
  assert.equal((await send("POST", "/runs", { level: "nope" })).status, 400);
  assert.equal((await send("POST", "/scores", { level: LEVEL.id, run: "1", player: "' OR 1=1" })).status, 400);
  assert.equal((await send("POST", "/runs", { level: LEVEL.id, junk: "x".repeat(2000) })).status, 413);
  assert.equal((await send("DELETE", "/scores")).status, 404);
});

test("other sites and flooding are turned away", async () => {
  const { send } = await createServer({ LIMITER: { limit: async () => ({ success: false }) } });
  assert.equal((await send("POST", "/runs", { level: LEVEL.id })).status, 429);
  assert.equal((await send("GET", `/scores?level=${LEVEL.id}`)).headers.get("Access-Control-Allow-Origin"), ORIGIN);
  assert.equal((await send("OPTIONS", "/scores", "", { origin: "https://evil.test" })).headers.get("Access-Control-Allow-Origin"), null);
});

test("every level accepts its own richest and poorest escape", () => {
  for (const level of LEVELS) {
    const timeLeft = 20;
    assert.ok(isPossibleResult(level, { score: escapeScore(mostFieldPoints(level), timeLeft), timeLeft }));
    assert.ok(isPossibleResult(level, { score: escapeScore(250, timeLeft), timeLeft }));
    assert.ok(!isPossibleResult(level, { score: "9999", timeLeft }));
  }
});
