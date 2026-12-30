import { drawFigure } from "./figures.js";
import { drawBlast, drawBomb, drawFloor, drawGate, drawHay, drawItem, drawLights, drawWall, drawWallShade } from "./scenery.js";

const FIELD_UNITS = 3;

/** The pixel style. One unit is one pixel, so every position is a whole number. */
export const pixels = {
  cell: 16,
  framesPerSecond: 12,
  floor: drawFloor,
  wall: drawWall,
  wallShade: drawWallShade,
  hay: drawHay,
  gate: drawGate,
  item: drawItem,
  bomb: drawBomb,
  blast: drawBlast,
  actor: (ctx, kind, pose, x, y) => drawFigure(ctx, kind, pose, Math.round(x), Math.round(y)),
  lights: drawLights,
  /** Straw, puffs and stars; effects live in field units, three to a pixel. */
  particle(ctx, particle, left) {
    const x = Math.round(particle.x / FIELD_UNITS);
    const y = Math.round(particle.y / FIELD_UNITS);
    ctx.fillStyle = particle.color;
    if (particle.kind === "straw") {
      const flat = Math.abs(Math.cos(particle.angle)) > 0.5;
      ctx.fillRect(x, y, flat ? 3 : 1, flat ? 1 : 3);
      return;
    }
    if (particle.kind === "star") {
      const arm = left > 0.5 ? 1 : 0;
      ctx.fillRect(x - arm, y, arm * 2 + 1, 1);
      ctx.fillRect(x, y - arm, 1, arm * 2 + 1);
      return;
    }
    // A puff breaks up into a chequered cloud instead of fading out.
    const radius = Math.max(1, Math.round(particle.size * (1.3 - left * 0.6) / FIELD_UNITS));
    for (let dy = -radius; dy <= radius; dy += 1) {
      for (let dx = -radius; dx <= radius; dx += 1) {
        if (dx * dx + dy * dy > radius * radius + 1) continue;
        if (left < 0.45 && (dx + dy) % 2) continue;
        ctx.fillRect(x + dx, y + dy, 1, 1);
      }
    }
  },
};
