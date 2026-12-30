export const OUTLINE = "#4a2f2b";

export const SHADOW_ALPHA = 0.26;

// The pixel style limits each picture to the solid paints it was drawn with.
let palette = null;
const noted = (color) => {
  if (palette && /^#[0-9a-f]{6}$/i.test(color)) palette.add(color);
  return color;
};

/** Runs `draw` and collects every solid paint it uses into `colors`. */
export function collectPaints(colors, draw) {
  const outer = palette;
  palette = colors;
  draw();
  palette = outer;
}

const paths = new Map();

function pathOf(data) {
  if (!paths.has(data)) paths.set(data, new Path2D(data));
  return paths.get(data);
}

function paint(ctx, path, fill, width, stroke) {
  if (fill) {
    ctx.fillStyle = noted(fill);
    ctx.fill(path);
  }
  if (width > 0) {
    ctx.strokeStyle = noted(stroke);
    ctx.lineWidth = width;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.stroke(path);
  }
}

/** Filled SVG path with the common cartoon outline. */
export function shape(ctx, data, fill, width = 2, stroke = OUTLINE) {
  paint(ctx, pathOf(data), fill, width, stroke);
}

export function blob(ctx, x, y, radiusX, radiusY, fill, width = 2, rotation = 0, stroke = OUTLINE) {
  const path = new Path2D();
  path.ellipse(x, y, Math.max(0, radiusX), Math.max(0, radiusY), rotation, 0, Math.PI * 2);
  paint(ctx, path, fill, width, stroke);
}

export function box(ctx, x, y, width, height, radius, fill, line = 2, stroke = OUTLINE) {
  const path = new Path2D();
  path.roundRect(x, y, width, height, radius);
  paint(ctx, path, fill, line, stroke);
}

/** Plain filled rectangle; also the way to pick a paint for a hand-made path. */
export function rect(ctx, x, y, width, height, fill) {
  ctx.fillStyle = noted(fill);
  ctx.fillRect(x, y, width, height);
}

export function shadow(ctx, x, y, radiusX, radiusY = radiusX * 0.32) {
  blob(ctx, x, y, radiusX, radiusY, `rgba(38, 48, 30, ${SHADOW_ALPHA})`, 0);
}

/** A pair of eyes; `closed` draws the blink. */
export function eyes(ctx, spots, { closed = false, size = 2.7, angry = false, chunky = false } = {}) {
  for (const [x, y] of spots) {
    if (closed) {
      shape(ctx, `M${x - size} ${y}q${size} ${size} ${size * 2} 0`, null, 1.7);
      continue;
    }
    if (chunky) {
      // Aligned to the 2-unit pixel grid, otherwise such small eyes blur away.
      const left = Math.round((x - 2) / 2) * 2;
      const top = Math.round((y - 3) / 2) * 2;
      rect(ctx, left, top, 4, 6, "#33211f");
      rect(ctx, left, top, 2, 2, "#ffffff");
      continue;
    }
    blob(ctx, x, y, size, size * 1.25, "#33211f", 0);
    blob(ctx, x + size * 0.3, y - size * 0.5, size * 0.42, size * 0.42, "#ffffff", 0);
  }
  if (!angry) return;
  const middle = spots.reduce((sum, [x]) => sum + x, 0) / spots.length;
  for (const [x, y] of spots) {
    const inward = spots.length === 1 ? 1 : Math.sign(middle - x);
    shape(ctx, `M${x - inward * 3.4} ${y - size * 2.3}L${x + inward * 3.4} ${y - size * 1.4}`, null, 2.2);
  }
}
