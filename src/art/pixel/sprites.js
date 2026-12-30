// Pixel pictures are written down by hand, one letter per pixel, and nothing here is scaled
// down from the cartoon style. A dot is empty. One cell of the field is 16 pixels wide.
export const PALETTE = Object.freeze({
  k: "#2b1328",
  W: "#ffffff", w: "#dcdff0", v: "#a3a8cc",
  P: "#ffd3d8", p: "#f8a3b6", q: "#de7391", r: "#a5446c",
  Y: "#fff2a6", y: "#ffd04a", o: "#e8962c", b: "#a85a24",
  R: "#ff5560", S: "#b52846",
  D: "#74b4f0", d: "#4379c9", e: "#2d4a90",
  A: "#ff9460", a: "#d4503a", u: "#8f2a3c",
  T: "#4cc29a", t: "#1f7a76",
  B: "#c98850", n: "#925634", N: "#5d3130",
  X: "#f6e6bd", x: "#d3b481",
  L: "#ddd8ec", l: "#aca2c8", m: "#726799",
  G: "#b4e06c", g: "#6cbf4c", h: "#37904c", H: "#205a49",
  O: "#ffa63e", c: "#e5672c",
  Z: "#7a68c4", z: "#47397f",
  // Eyes: glint, upper and lower dark pixels. A blink repaints the first two.
  i: "#ffffff", j: "#2b1328", J: "#2b1328",
});

/** Left halves are enough for everything that is symmetrical. */
export const mirrored = (rows) => rows.map((row) => row + [...row].reverse().join(""));

export const flipped = (rows) => rows.map((row) => [...row].reverse().join(""));

/** Adds a one pixel dark contour around the picture, so a map lists only the paint inside. */
export function outlined(rows) {
  const width = rows[0].length;
  const at = (x, y) => rows[y]?.[x] ?? ".";
  return Array.from({ length: rows.length + 2 }, (_, y) => Array.from({ length: width + 2 }, (__, x) => {
    const own = at(x - 1, y - 1);
    if (own !== ".") return own;
    const touches = [[-1, 0], [1, 0], [0, -1], [0, 1]].some(([dx, dy]) => at(x - 1 + dx, y - 1 + dy) !== ".");
    return touches ? "k" : ".";
  }).join(""));
}

const cache = new Map();

/** Turns a map into a small canvas; `swap` replaces some letters, `key` names the result. */
export function toCanvas(key, rows, swap = {}) {
  if (cache.has(key)) return cache.get(key);
  const map = typeof rows === "function" ? rows() : rows;
  const canvas = document.createElement("canvas");
  canvas.width = map[0].length;
  canvas.height = map.length;
  const ctx = canvas.getContext("2d");
  map.forEach((row, y) => [...row].forEach((letter, x) => {
    if (letter === ".") return;
    ctx.fillStyle = PALETTE[swap[letter] ?? letter];
    ctx.fillRect(x, y, 1, 1);
  }));
  cache.set(key, canvas);
  return canvas;
}

/** A flat oval made of whole pixels. */
export function oval(ctx, middle, bottom, width, height) {
  for (let row = 0; row < height; row += 1) {
    const away = (row + 0.5) / height * 2 - 1;
    const half = Math.round(Math.sqrt(1 - away * away) * width / 2);
    ctx.fillRect(middle - half, bottom - height + row, half * 2, 1);
  }
}
