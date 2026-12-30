import { SHADOW_ALPHA } from "./shapes.js";

const SHADOW = [38, 48, 30];
const tables = new WeakMap();

const toRgb = (hex) => {
  const value = Number.parseInt(hex.length === 4 ? [...hex.slice(1)].map((c) => c + c).join("") : hex.slice(1), 16);
  return [value >> 16, (value >> 8) & 255, value & 255];
};

/** Nearest paint for every 15-bit colour, rebuilt only when the palette has grown. */
function lookup(palette) {
  const known = tables.get(palette);
  if (known?.size === palette.size) return known.table;
  const paints = [...palette].map(toRgb);
  const table = new Uint8Array(32768 * 3);
  tables.set(palette, { table, size: palette.size });
  for (let index = 0; index < 32768; index += 1) {
    const red = ((index >> 10) & 31) * 8 + 4;
    const green = ((index >> 5) & 31) * 8 + 4;
    const blue = (index & 31) * 8 + 4;
    let best = 0;
    let bestDistance = Infinity;
    paints.forEach(([r, g, b], paint) => {
      const distance = 2 * (r - red) ** 2 + 4 * (g - green) ** 2 + 3 * (b - blue) ** 2;
      if (distance < bestDistance) [best, bestDistance] = [paint, distance];
    });
    table.set(paints[best] ?? [0, 0, 0], index * 3);
  }
  return table;
}

/** Turns a small smooth picture into hard pixels: no half-transparent edges, only real paints. */
export function hardenPixels(ctx, palette) {
  const { width, height } = ctx.canvas;
  const image = ctx.getImageData(0, 0, width, height);
  const { data } = image;
  const colors = lookup(palette);
  const faint = SHADOW_ALPHA * 255;
  for (let index = 0; index < data.length; index += 4) {
    const alpha = data[index + 3];
    if (alpha === 0) continue;
    if (alpha < 120) {
      // Soft ground shadows survive as one flat tone, edge blur does not.
      const isShadow = alpha > faint - 14 && alpha < faint + 14 && data[index] < 60;
      data[index + 3] = isShadow ? faint : 0;
      if (isShadow) [data[index], data[index + 1], data[index + 2]] = SHADOW;
      continue;
    }
    const color = (((data[index] >> 3) << 10) | ((data[index + 1] >> 3) << 5) | (data[index + 2] >> 3)) * 3;
    data[index] = colors[color];
    data[index + 1] = colors[color + 1];
    data[index + 2] = colors[color + 2];
    data[index + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
}
