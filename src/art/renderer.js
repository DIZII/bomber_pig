import { COLS, HAY, ROWS, TILE, WALL, keyOf } from "../level.js";
import { getActorCell, getRenderPosition } from "../grid-motion.js";
import { cartoon } from "./cartoon.js";
import { createNight } from "./night.js";
import { pixels } from "./pixel/painter.js";

const WIDTH = COLS * TILE;
const HEIGHT = ROWS * TILE;
const MAX_SCALE = 3;
const LABEL_FONTS = {
  cartoon: '900 15px "Arial Rounded MT Bold", "Trebuchet MS", sans-serif',
  pixel: '16px "Bomber Pixel", monospace',
};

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

/** Draws a whole frame from the game state with the painter of the chosen style. */
export function createRenderer(canvas, effects) {
  const screen = canvas.getContext("2d");
  const ground = document.createElement("canvas");
  // The pixel style is painted one to one here and then enlarged in whole steps.
  const small = document.createElement("canvas");
  small.width = COLS * pixels.cell;
  small.height = ROWS * pixels.cell;
  // Thousands of single pixels are quicker to paint without the graphics card.
  const smallCtx = small.getContext("2d", { willReadFrequently: true });
  const drawNight = createNight();
  let painter = cartoon;
  let night = false;
  let ctx = screen;
  let groundKey = "";

  function fitToScreen() {
    const width = (canvas.clientWidth || WIDTH) * (window.devicePixelRatio || 1);
    const scale = painter === pixels
      ? Math.min(8, Math.max(2, Math.ceil(width / small.width))) * pixels.cell / TILE
      : Math.min(MAX_SCALE, Math.max(1, width / WIDTH));
    const size = [Math.round(WIDTH * scale), Math.round(HEIGHT * scale)];
    if (canvas.width !== size[0] || canvas.height !== size[1]) [canvas.width, canvas.height] = size;
  }

  function at(target, col, row, paint) {
    target.save();
    target.translate(col * painter.cell, row * painter.cell);
    paint(target);
    target.restore();
  }

  // Floor and walls never change during a round, so they are painted once.
  function paintGround(grid, theme) {
    const target = painter === pixels ? small : canvas;
    const key = `${theme}:${painter.cell}:${target.width}:${grid.map((row) => row.map((tile) => (tile === WALL ? 1 : 0)).join("")).join("")}`;
    if (key === groundKey) return;
    groundKey = key;
    [ground.width, ground.height] = [target.width, target.height];
    const paint = ground.getContext("2d");
    const scale = ground.width / (COLS * painter.cell);
    paint.setTransform(scale, 0, 0, scale, 0, 0);
    grid.forEach((cells, row) => cells.forEach((_, col) => at(paint, col, row, (c) => painter.floor(c, theme, col, row))));
    grid.forEach((cells, row) => cells.forEach((tile, col) => {
      if (tile === WALL) at(paint, col, row, (c) => painter.wall(c, theme, col, row));
      else if (painter.wallShade && grid[row - 1]?.[col] === WALL) at(paint, col, row, painter.wallShade);
    }));
  }

  function drawActor(actor, time, kind, offset) {
    const position = getRenderPosition(actor);
    ctx.save();
    painter.actor(ctx, kind, poseOf(actor, time, offset), (position.x - 0.5) * painter.cell, (position.y - 0.5) * painter.cell);
    ctx.restore();
  }

  function drawBlasts({ cells, time: left, maxTime }, time) {
    const burning = new Set(cells.map(({ col, row }) => keyOf(col, row)));
    for (const { col, row } of cells) {
      const arms = {
        left: burning.has(keyOf(col - 1, row)),
        right: burning.has(keyOf(col + 1, row)),
        up: burning.has(keyOf(col, row - 1)),
        down: burning.has(keyOf(col, row + 1)),
      };
      at(ctx, col, row, (c) => painter.blast(c, Math.max(0, left / maxTime), time, col * 3 + row, arms));
    }
  }

  function drawScene(game, theme, time) {
    if (game.exit) at(ctx, game.exit.col, game.exit.row, (c) => painter.gate(c, game.hasKey, time));

    const layers = Array.from({ length: ROWS }, () => []);
    const push = (row, paint) => layers[Math.min(ROWS - 1, Math.max(0, row))].push(paint);
    game.grid.forEach((cells, row) => cells.forEach((tile, col) => {
      if (tile === HAY) push(row, () => at(ctx, col, row, (c) => painter.hay(c, col, row)));
    }));
    for (const item of game.items) push(item.row, () => at(ctx, item.col, item.row, (c) => painter.item(c, item.type, time + item.col)));
    for (const bomb of game.bombs) push(bomb.row, () => at(ctx, bomb.col, bomb.row, (c) => painter.bomb(c, bomb.timer, time)));
    for (const enemy of game.enemies) {
      push(getActorCell(enemy, { nearest: true }).row, () => drawActor(enemy, time, enemy.type, enemy.moodOffset ?? 0));
    }
    const { player } = game;
    if (player.invulnerable <= 0 || Math.floor(player.invulnerable * 10) % 2 === 1) {
      push(getActorCell(player, { nearest: true }).row, () => drawActor(player, time, "pig", 1));
    }
    for (const layer of layers) for (const paint of layer) paint();
    for (const explosion of game.explosions) drawBlasts(explosion, time);
  }

  return {
    setLook(look) {
      painter = look.pixel ? pixels : cartoon;
      night = look.night;
      groundKey = "";
    },
    draw(game, theme) {
      const isPixel = painter === pixels;
      const rate = painter.framesPerSecond;
      const time = rate ? Math.floor(game.animationTime * rate) / rate : game.animationTime;
      fitToScreen();
      paintGround(game.grid, theme);
      const width = COLS * painter.cell;
      const height = ROWS * painter.cell;
      ctx = isPixel ? smallCtx : screen;
      const scale = isPixel ? 1 : canvas.width / width;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.drawImage(ground, 0, 0, width, height);
      const shake = effects.offset(game.animationTime);
      const moved = [shake.x, shake.y].map((value) => (isPixel ? Math.round(value * painter.cell / TILE) : value));
      if (moved[0] || moved[1]) {
        ctx.translate(...moved);
        ctx.drawImage(ground, 0, 0, width, height);
      }
      drawScene(game, theme, time);
      effects.draw(ctx, painter.particle);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      if (night) drawNight(ctx, game, time, { cell: painter.cell, pixel: isPixel });
      if (theme === "fair") painter.lights(ctx, time);

      if (isPixel) {
        screen.setTransform(1, 0, 0, 1, 0, 0);
        screen.imageSmoothingEnabled = false;
        screen.drawImage(small, 0, 0, canvas.width, canvas.height);
      }
      screen.setTransform(canvas.width / WIDTH, 0, 0, canvas.height / HEIGHT, 0, 0);
      effects.drawLabels(screen, LABEL_FONTS[isPixel ? "pixel" : "cartoon"]);
    },
  };
}
