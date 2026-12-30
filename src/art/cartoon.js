import { TILE } from "../level.js";
import { drawGuard, drawPig } from "./characters.js";
import { drawBlast, drawBomb, drawFloor, drawGate, drawHay, drawItem, drawLights, drawWall } from "./scenery.js";

const centred = (ctx) => ctx.translate(TILE / 2, TILE / 2);

/** The smooth style. Like every painter it draws from the top left corner of a cell. */
export const cartoon = {
  cell: TILE,
  floor: drawFloor,
  wall: drawWall,
  hay: drawHay,
  gate: drawGate,
  item(ctx, type, time) {
    centred(ctx);
    drawItem(ctx, type, time);
  },
  bomb(ctx, timer, time) {
    centred(ctx);
    drawBomb(ctx, timer, time);
  },
  blast(ctx, life, time, seed) {
    centred(ctx);
    drawBlast(ctx, life, time, seed);
  },
  actor(ctx, kind, pose, x, y) {
    ctx.translate(x + TILE / 2, y + TILE / 2 - 3);
    if (pose.mirrored) ctx.scale(-1, 1);
    if (kind === "pig") drawPig(ctx, pose);
    else drawGuard(ctx, kind, pose);
  },
  lights: drawLights,
};
