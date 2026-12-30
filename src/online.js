const TIMEOUT_MS = 6000;

/**
 * Talks to the shared leaderboard. Every call resolves: `null` means "no answer",
 * and the game then simply goes on with the results stored in this browser.
 */
export function createOnlineBoard({ url, player, request = (...args) => fetch(...args), timeout = TIMEOUT_MS }) {
  async function call(path, body) {
    if (!url) return null;
    try {
      const response = await request(`${url}${path}`, {
        signal: AbortSignal.timeout(timeout),
        ...(body && {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }),
      });
      return response.ok ? await response.json() : null;
    } catch {
      return null;
    }
  }

  return {
    enabled: Boolean(url),
    async top(level) {
      const answer = await call(`/scores?level=${encodeURIComponent(level)}`);
      return Array.isArray(answer?.entries) ? answer.entries : null;
    },
    /** Resolves to the id that lets this round's result be saved later. */
    async openRun(level) {
      return (await call("/runs", { level }))?.run ?? null;
    },
    async save({ run, level, name, score, timeLeft }) {
      const id = await run;
      if (!id) return null;
      const answer = await call("/scores", { run: id, player, level, name, score, timeLeft });
      return Array.isArray(answer?.entries) ? answer : null;
    },
  };
}
