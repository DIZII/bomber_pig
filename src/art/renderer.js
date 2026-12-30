import { COLS, HAY, ROWS, TILE, WALL } from "../level.js";
import { getActorCell, getRenderPosition } from "../grid-motion.js";
import { hardenPixels } from "./pixels.js";
import { collectPaints } from "./shapes.js";
import { drawGuard, drawPig } from "./characters.js";
import { drawBlast, drawBomb, drawFloor, drawGate, drawHay, drawItem, drawLights, drawWall } from "./scenery.js";

const WIDTH = COLS * TILE;
const HEIGHT = ROWS * TILE;
const MAX_SCALE = 3;
const PIXELS_PER_CELL = 24;
const FIGURE_SIZE = 44;
// Figures are drawn larger and sampled in the middle of each pixel, away from blurred edges.
const FIGURE_DETAIL = 3;
const PIXEL_FRAMES_PER_SECOND = 12;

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

/** Draws a whole frame from the game state, smooth or in hard pixels. */
export function createRenderer(canvas, effects) {
  const screen = canvas.getContext("2d");
  const ground = document.createElement("canvas");
  // The pixel style draws moving things small, hardens them and enlarges the result.
  const small = document.createElement("canvas");
  small.width = COLS * PIXELS_PER_CELL;
  small.height = ROWS * PIXELS_PER_CELL;
  const smallCtx = small.getContext("2d", { willReadFrequently: true });
  const figure = document.createElement("canvas");
  figure.width = FIGURE_SIZE * FIGURE_DETAIL;
  figure.height = FIGURE_SIZE * FIGURE_DETAIL;
  const figureCtx = figure.getContext("2d", { willReadFrequently: true });
  const sceneColors = new Set();
  const figureColors = new Map();
  let ctx = screen;
  let pixel = false;
  let scale = 1;
  let groundKey = "";

  function fitToScreen() {
    const width = (canvas.clientWidth || WIDTH) * (window.devicePixelRatio || 1);
    // Whole steps keep every pixel of the pixel style equally large.
    if (pixel) scale = Math.min(4, Math.max(1, Math.ceil(width / small.width))) / (TILE / PIXELS_PER_CELL);
    else scale = Math.min(MAX_SCALE, Math.max(1, width / WIDTH));
    const pixels = [Math.round(WIDTH * scale), Math.round(HEIGHT * scale)];
    if (canvas.width !== pixels[0] || canvas.height !== pixels[1]) [canvas.width, canvas.height] = pixels;
  }

  function at(target, col, row, paint, centred = false) {
    target.save();
    target.translate((col + (centred ? 0.5 : 0)) * TILE, (row + (centred ? 0.5 : 0)) * TILE);
    paint(target);
    target.restore();
  }

  // Floor and walls never change during a round, so they are painted once.
  function paintGround(grid, theme) {
    const key = `${theme}:${pixel}:${canvas.width}:${grid.map((row) => row.map((tile) => (tile === WALL ? 1 : 0)).join("")).join("")}`;
    if (key === groundKey) return;
    groundKey = key;
    ground.width = pixel ? small.width : canvas.width;
    ground.height = pixel ? small.height : canvas.height;
    const paint = ground.getContext("2d");
    const groundScale = ground.width / WIDTH;
    paint.setTransform(groundScale, 0, 0, groundScale, 0, 0);
    const colors = new Set();
    collectPaints(colors, () => {
      grid.forEach((cells, row) => cells.forEach((_, col) => at(paint, col, row, (c) => drawFloor(c, theme, col, row))));
      grid.forEach((cells, row) => cells.forEach((tile, col) => {
        if (tile === WALL) at(paint, col, row, (c) => drawWall(c, theme, col, row));
      }));
    });
    if (pixel) hardenPixels(paint, colors);
  }

  /** A pixel figure is hardened alone, so its colours never mix with its surroundings. */
  function drawPixelFigure(kind, pose, x, y, paint) {
    if (!figureColors.has(kind)) figureColors.set(kind, new Set());
    const colors = figureColors.get(kind);
    const unit = TILE / PIXELS_PER_CELL;
    const middle = FIGURE_SIZE / 2;
    // Whole pixels and a few drawn phases, like frames of a sprite sheet.
    pose.stride = Math.round(pose.stride * 2) / 2;
    pose.lift = Math.round(pose.lift);
    pose.chunky = true;
    figureCtx.setTransform(1, 0, 0, 1, 0, 0);
    figureCtx.clearRect(0, 0, figure.width, figure.height);
    const detail = FIGURE_DETAIL / unit;
    figureCtx.setTransform(pose.mirrored ? -detail : detail, 0, 0, detail, middle * FIGURE_DETAIL, (middle + 4) * FIGURE_DETAIL);
    collectPaints(colors, () => paint(figureCtx, pose));
    hardenPixels(figureCtx, colors);
    // The whole scene is hardened once more, and must know these paints to keep them.
    for (const color of colors) sceneColors.add(color);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(figure, Math.round(x / unit) - middle, Math.round(y / unit) - middle - 4, FIGURE_SIZE, FIGURE_SIZE);
    ctx.restore();
  }

  function drawActor(actor, time, kind, paint, offset) {
    const position = getRenderPosition(actor);
    const x = position.x * TILE;
    const y = position.y * TILE - 3;
    const pose = poseOf(actor, time, offset);
    if (pixel) {
      drawPixelFigure(kind, pose, x, y, paint);
      return;
    }
    ctx.save();
    ctx.translate(x, y);
    if (pose.mirrored) ctx.scale(-1, 1);
    paint(ctx, pose);
    ctx.restore();
  }

  function drawScene(game, theme, time) {
    if (game.exit) at(ctx, game.exit.col, game.exit.row, (c) => drawGate(c, game.hasKey, time));

    const layers = Array.from({ length: ROWS }, () => []);
    const push = (row, paint) => layers[Math.min(ROWS - 1, Math.max(0, row))].push(paint);
    game.grid.forEach((cells, row) => cells.forEach((tile, col) => {
      if (tile === HAY) push(row, () => at(ctx, col, row, (c) => drawHay(c, col, row)));
    }));
    for (const item of game.items) push(item.row, () => at(ctx, item.col, item.row, (c) => drawItem(c, item.type, time + item.col), true));
    for (const bomb of game.bombs) push(bomb.row, () => at(ctx, bomb.col, bomb.row, (c) => drawBomb(c, bomb.timer, time), true));
    for (const enemy of game.enemies) {
      push(getActorCell(enemy, { nearest: true }).row, () => drawActor(enemy, time, enemy.type, (c, pose) => drawGuard(c, enemy.type, pose), enemy.moodOffset ?? 0));
    }
    const { player } = game;
    if (player.invulnerable <= 0 || Math.floor(player.invulnerable * 10) % 2 === 1) {
      push(getActorCell(player, { nearest: true }).row, () => drawActor(player, time, "pig", drawPig, 1));
    }
    for (const layer of layers) for (const paint of layer) paint();

    for (const { cells, time: left, maxTime } of game.explosions) {
      for (const cell of cells) at(ctx, cell.col, cell.row, (c) => drawBlast(c, Math.max(0, left / maxTime), time, cell.col * 3 + cell.row), true);
    }
    effects.draw(ctx, { labels: !pixel });
    if (theme === "fair") drawLights(ctx, time);
  }

  return {
    setPixel(value) {
      pixel = value;
      groundKey = "";
    },
    draw(game, theme) {
      const time = pixel
        ? Math.floor(game.animationTime * PIXEL_FRAMES_PER_SECOND) / PIXEL_FRAMES_PER_SECOND
        : game.animationTime;
      fitToScreen();
      paintGround(game.grid, theme);
      const shake = effects.offset(time);
      screen.setTransform(scale, 0, 0, scale, 0, 0);
      screen.imageSmoothingEnabled = !pixel;
      screen.drawImage(ground, 0, 0, WIDTH, HEIGHT);
      screen.translate(shake.x, shake.y);
      if (shake.x || shake.y) screen.drawImage(ground, 0, 0, WIDTH, HEIGHT);
      if (!pixel) {
        ctx = screen;
        drawScene(game, theme, time);
        return;
      }
      ctx = smallCtx;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, small.width, small.height);
      ctx.setTransform(small.width / WIDTH, 0, 0, small.width / WIDTH, 0, 0);
      collectPaints(sceneColors, () => drawScene(game, theme, time));
      hardenPixels(ctx, sceneColors);
      screen.drawImage(small, 0, 0, WIDTH, HEIGHT);
      effects.draw(screen, { shapes: false });
    },
  };
}
