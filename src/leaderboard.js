export const LEADERBOARD_LIMIT = 5;

/** Tidies a typed name; stays empty when nothing was typed. */
export function cleanPlayerName(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, 12).trim();
}

export function normalizePlayerName(value) {
  return cleanPlayerName(value) || "Хрю";
}

export function rankEntries(entries) {
  return [...entries].sort((left, right) =>
    right.score - left.score
    || right.timeLeft - left.timeLeft
    || String(left.finishedAt).localeCompare(String(right.finishedAt)),
  );
}

export function addLeaderboardEntry(leaderboards, levelId, entry, limit = LEADERBOARD_LIMIT) {
  const candidate = {
    name: normalizePlayerName(entry.name),
    score: Math.max(0, Math.round(Number(entry.score) || 0)),
    timeLeft: Math.max(0, Math.round(Number(entry.timeLeft) || 0)),
    finishedAt: entry.finishedAt || new Date().toISOString(),
  };
  const ranked = rankEntries([...(leaderboards[levelId] ?? []), candidate]);
  const placement = ranked.indexOf(candidate) + 1;

  return {
    leaderboards: {
      ...leaderboards,
      [levelId]: ranked.slice(0, limit),
    },
    placement,
    isTopResult: placement <= limit,
  };
}
