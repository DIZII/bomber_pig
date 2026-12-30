// The escape takes one day: a clear morning at the paddock, night at the fair.
const DAY = {
  pasture: { sky: ["#8fd6f2", "#c9eef7"], far: "#9ed581", near: "#82c467", front: "#6db354", leaves: "#5aa856", sun: "#ffe07a" },
  garden: { sky: ["#8accf0", "#e3f3df"], far: "#a9d987", near: "#8ccb6e", front: "#72b659", leaves: "#5aa856", sun: "#ffe07a" },
  barn: { sky: ["#8ec7e6", "#fdeec0"], far: "#d9d37f", near: "#c2c566", front: "#a3b050", leaves: "#5aa856", sun: "#ffd25c" },
  maze: { sky: ["#f2a777", "#ffe3a8"], far: "#b9b964", near: "#8fa953", front: "#6d9348", leaves: "#7d9a45", sun: "#ff8f5a" },
};
const FAIR = { sky: ["#2f2d63", "#6a5a9e"], far: "#4c5686", near: "#3f4b74", front: "#343d62", leaves: "#3b6b6b", sun: "#fff3c4", dark: true };
const NIGHT_SKIES = {
  pasture: ["#121a44", "#3f568f"],
  garden: ["#142048", "#3f6a86"],
  barn: ["#1a1840", "#5a4f86"],
  maze: ["#241840", "#7a4d74"],
};
/** What moonlight leaves of the daytime paints. */
export const MOONLIGHT = "#6675b8";

/** `dark` scenes have their own night paints, `moonlit` ones are daytime scenes to be dimmed. */
export function sceneOf(theme, night) {
  if (theme === "fair") return FAIR;
  return night ? { ...DAY[theme], sky: NIGHT_SKIES[theme], sun: "#fff3c4", moonlit: true } : DAY[theme];
}

const channels = (hex) => [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16));

export function mix(from, to, amount) {
  const target = channels(to);
  return `#${channels(from).map((value, part) => Math.round(value + (target[part] - value) * amount).toString(16).padStart(2, "0")).join("")}`;
}
