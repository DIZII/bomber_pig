export const OUTLINE = "#4a2f2b";

const paths = new Map();

function pathOf(data) {
  if (!paths.has(data)) paths.set(data, new Path2D(data));
  return paths.get(data);
}

function paint(ctx, path, fill, width, stroke) {
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill(path);
  }
  if (width > 0) {
    ctx.strokeStyle = stroke;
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

export function rect(ctx, x, y, width, height, fill) {
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, width, height);
}

export function shadow(ctx, x, y, radiusX, radiusY = radiusX * 0.32) {
  blob(ctx, x, y, radiusX, radiusY, "rgba(38, 48, 30, .26)", 0);
}

/** A pair of eyes; `closed` draws the blink. */
export function eyes(ctx, spots, { closed = false, size = 2.7, angry = false } = {}) {
  for (const [x, y] of spots) {
    if (closed) {
      shape(ctx, `M${x - size} ${y}q${size} ${size} ${size * 2} 0`, null, 1.7);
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
