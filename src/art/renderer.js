import { COLS, HAY, ROWS, TILE, WALL } from "../level.js";
import { getActorCell, getRenderPosition } from "../grid-motion.js";
import { drawGuard, drawPig } from "./characters.js";
import { drawBlast, drawBomb, drawFloor, drawGate, drawHay, drawItem, drawLights, drawWall } from "./scenery.js";

const WIDTH = COLS * TILE;
const HEIGHT = ROWS * TILE;
const MAX_SCALE = 3;

const VIEWS = { up: "back", down: "front", left: "side", right: "side" };

function facingOf(actor) {
  if (actor.facing) return actor.facing;
  if (!actor.direction) return "down";
  if (actor.direction.x !== 0) return actor.direction.x > 0 ? "right" : "left";
  return actor.direction.y > 0 ? "down" : "up";
}

function poseOf(actor, time, offset) {
  const facing = facingOf(actor);
  // Alternate the leading leg on every cell so that two steps make one full stride.
  const side = (actor.fromCol + actor.fromRow) % 2 === 0 ? 1 : -1;
  const swing = actor.moving ? Math.sin(actor.progress * Math.PI) : 0;
  return {
    view: VIEWS[facing],
    mirrored: facing === "left",
    stride: swing * side,
    lift: actor.moving ? swing : (Math.sin(time * 3 + offset) + 1) * 0.14,
    blink: (time + offset * 1.7) % 3.1 < 0.13,
    alert: Boolean(actor.alert),
  };
}

/** Draws a whole frame from the game state. Another style only needs its own renderer. */
export function createRenderer(canvas, effects) {
  const ctx = canvas.getContext("2d");
  const ground = document.createElement("canvas");
  let scale = 1;
  let groundKey = "";

  function fitToScreen() {
    const width = canvas.clientWidth || WIDTH;
    scale = Math.min(MAX_SCALE, Math.max(1, (width * (window.devicePixelRatio || 1)) / WIDTH));
    const pixels = [Math.round(WIDTH * scale), Math.round(HEIGHT * scale)];
    if (canvas.width === pixels[0] && canvas.height === pixels[1]) return;
    [canvas.width, canvas.height] = pixels;
    groundKey = "";
  }

  function at(target, col, row, paint, centred = false) {
    target.save();
    target.translate((col + (centred ? 0.5 : 0)) * TILE, (row + (centred ? 0.5 : 0)) * TILE);
    paint(target);
    target.restore();
  }

  // Floor and walls never change during a round, so they are painted once.
  function paintGround(grid, theme) {
    const key = `${theme}:${scale}:${grid.map((row) => row.map((tile) => (tile === WALL ? 1 : 0)).join("")).join("")}`;
    if (key === groundKey) return;
    groundKey = key;
    ground.width = canvas.width;
    ground.height = canvas.height;
    const paint = ground.getContext("2d");
    paint.setTransform(scale, 0, 0, scale, 0, 0);
    grid.forEach((cells, row) => cells.forEach((_, col) => at(paint, col, row, (c) => drawFloor(c, theme, col, row))));
    grid.forEach((cells, row) => cells.forEach((tile, col) => {
      if (tile === WALL) at(paint, col, row, (c) => drawWall(c, theme, col, row));
    }));
  }

  function drawActor(actor, time, paint, offset) {
    const { x, y } = getRenderPosition(actor);
    const pose = poseOf(actor, time, offset);
    ctx.save();
    ctx.translate(x * TILE, y * TILE - 3);
    if (pose.mirrored) ctx.scale(-1, 1);
    paint(ctx, pose);
    ctx.restore();
  }

  return {
    draw(game, theme) {
      const time = game.animationTime;
      fitToScreen();
      paintGround(game.grid, theme);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      const shake = effects.offset(time);
      ctx.drawImage(ground, 0, 0);
      ctx.setTransform(scale, 0, 0, scale, shake.x * scale, shake.y * scale);
      if (shake.x || shake.y) ctx.drawImage(ground, 0, 0, WIDTH, HEIGHT);

      if (game.exit) at(ctx, game.exit.col, game.exit.row, (c) => drawGate(c, game.hasKey, time));

      const layers = Array.from({ length: ROWS }, () => []);
      const push = (row, paint) => layers[Math.min(ROWS - 1, Math.max(0, row))].push(paint);
      game.grid.forEach((cells, row) => cells.forEach((tile, col) => {
        if (tile === HAY) push(row, () => at(ctx, col, row, (c) => drawHay(c, col, row)));
      }));
      for (const item of game.items) push(item.row, () => at(ctx, item.col, item.row, (c) => drawItem(c, item.type, time + item.col), true));
      for (const bomb of game.bombs) push(bomb.row, () => at(ctx, bomb.col, bomb.row, (c) => drawBomb(c, bomb.timer, time), true));
      for (const enemy of game.enemies) {
        push(getActorCell(enemy, { nearest: true }).row, () => drawActor(enemy, time, (c, pose) => drawGuard(c, enemy.type, pose), enemy.moodOffset ?? 0));
      }
      const { player } = game;
      if (player.invulnerable <= 0 || Math.floor(player.invulnerable * 10) % 2 === 1) {
        push(getActorCell(player, { nearest: true }).row, () => drawActor(player, time, drawPig, 1));
      }
      for (const layer of layers) for (const paint of layer) paint();

      for (const { cells, time: left, maxTime } of game.explosions) {
        for (const cell of cells) at(ctx, cell.col, cell.row, (c) => drawBlast(c, Math.max(0, left / maxTime), time, cell.col * 3 + cell.row), true);
      }
      effects.draw(ctx);
      if (theme === "fair") drawLights(ctx, time);
    },
  };
}
