import test from "node:test";
import assert from "node:assert/strict";
import { addLeaderboardEntry, cleanPlayerName, normalizePlayerName, rankEntries } from "../src/leaderboard.js";

test("player names are compact, limited, and never empty", () => {
  assert.equal(normalizePlayerName("  Хрю   Хрю  "), "Хрю Хрю");
  assert.equal(normalizePlayerName("abcdefghijklmnop"), "abcdefghijkl");
  assert.equal(normalizePlayerName("   "), "Хрю");
});

test("a name nobody typed stays empty, so the game can ask for it", () => {
  assert.equal(cleanPlayerName(null), "");
  assert.equal(cleanPlayerName("  "), "");
  assert.equal(cleanPlayerName(" Маша  и   Медведь"), "Маша и Медве");
  assert.equal(cleanPlayerName("Одиннадцать букв"), "Одиннадцать");
});

test("ratings are ordered by score and then remaining time", () => {
  const ranked = rankEntries([
    { name: "A", score: 900, timeLeft: 10, finishedAt: "2026-01-01" },
    { name: "B", score: 1000, timeLeft: 5, finishedAt: "2026-01-01" },
    { name: "C", score: 1000, timeLeft: 20, finishedAt: "2026-01-01" },
  ]);
  assert.deepEqual(ranked.map(({ name }) => name), ["C", "B", "A"]);
});

test("each level has its own top five", () => {
  let leaderboards = { second: [{ name: "Другой", score: 50, timeLeft: 1, finishedAt: "2026" }] };
  for (let score = 10; score <= 70; score += 10) {
    ({ leaderboards } = addLeaderboardEntry(leaderboards, "first", {
      name: `P${score}`,
      score,
      timeLeft: score,
      finishedAt: `2026-${score}`,
    }));
  }

  assert.equal(leaderboards.first.length, 5);
  assert.deepEqual(leaderboards.first.map(({ score }) => score), [70, 60, 50, 40, 30]);
  assert.equal(leaderboards.second[0].name, "Другой");
});
