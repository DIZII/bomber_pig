import { COLS, ROWS, TILE } from "../level.js";
import { getRenderPosition } from "../grid-motion.js";

// Dark enough to feel like night, light enough to see every guard from afar.
const MOONLIT_FIELD = "#6f7cc0";
const LAMP = [255, 240, 205];
const FIRE = [255, 214, 150];
const GOLD = [255, 246, 190];
const GUARD = [196, 200, 235];

/** Everything on the field that shines, in cells: x, y, radius and colour. */
export function lightsOf(game, time) {
  const middle = ({ col, row }) => [col + 0.5, row + 0.5];
  const lights = [];
  const flicker = Math.sin(time * 9) * 0.08;
  for (const enemy of game.enemies) {
    const { x, y } = getRenderPosition(enemy);
    lights.push({ x, y, radius: 1.3, color: GUARD });
  }
  for (const item of game.items) {
    const [x, y] = middle(item);
    lights.push({ x, y, radius: item.type === "key" ? 1.9 : 1.4, color: GOLD });
  }
  if (game.exit) {
    const [x, y] = middle(game.exit);
    lights.push({ x, y, radius: game.hasKey ? 2.4 : 1.2, color: GOLD });
  }
  for (const bomb of game.bombs) {
    const [x, y] = middle(bomb);
    lights.push({ x, y, radius: 1.7 + flicker + (bomb.timer < 0.8 ? 0.4 : 0), color: FIRE });
  }
  for (const { cells, time: left, maxTime } of game.explosions) {
    for (const cell of cells) {
      const [x, y] = middle(cell);
      lights.push({ x, y, radius: 0.8 + Math.max(0, left / maxTime) * 1.6, color: LAMP });
    }
  }
  const { x, y } = getRenderPosition(game.player);
  lights.push({ x, y, radius: 3.1 + flicker, color: LAMP });
  return lights;
}

const STEPS = [[1, 0.3], [0.78, 0.62], [0.55, 1]];

/** Dims the field like moonlight and leaves pools of light; `cell` is the size of a cell in `ctx`. */
export function createNight() {
  const map = document.createElement("canvas");
  // Many tiny strips on a small canvas: quicker without the graphics card.
  const paint = map.getContext("2d", { willReadFrequently: true });
  const base = [1, 3, 5].map((at) => Number.parseInt(MOONLIT_FIELD.slice(at, at + 2), 16));
  const tone = (color, amount) => `rgb(${base.map((value, part) => Math.round(value + (color[part] - value) * amount)).join(" ")})`;

  return function drawNight(ctx, game, time, { cell, pixel }) {
    // The pixel style has one light value per pixel, the smooth one can be stretched from less.
    const unit = pixel ? cell : 12;
    if (map.width !== COLS * unit) [map.width, map.height] = [COLS * unit, ROWS * unit];
    paint.globalCompositeOperation = "source-over";
    paint.fillStyle = MOONLIT_FIELD;
    paint.fillRect(0, 0, map.width, map.height);
    paint.globalCompositeOperation = "lighten";
    const lights = lightsOf(game, time);
    if (pixel) {
      for (const [size, amount] of STEPS) {
        for (const { x, y, radius, color } of lights) {
          paint.fillStyle = tone(color, amount);
          disc(paint, Math.round(x * unit), Math.round(y * unit), Math.round(radius * size * unit));
        }
      }
    } else {
      for (const { x, y, radius, color } of lights) {
        const glow = paint.createRadialGradient(x * unit, y * unit, 0, x * unit, y * unit, radius * unit);
        glow.addColorStop(0, tone(color, 1));
        glow.addColorStop(0.45, tone(color, 0.85));
        glow.addColorStop(1, tone(color, 0));
        paint.fillStyle = glow;
        paint.fillRect((x - radius) * unit, (y - radius) * unit, radius * 2 * unit, radius * 2 * unit);
      }
    }
    ctx.save();
    ctx.globalCompositeOperation = "multiply";
    ctx.imageSmoothingEnabled = !pixel;
    ctx.drawImage(map, 0, 0, COLS * cell, ROWS * cell);
    ctx.restore();
    fireflies(ctx, time, cell, pixel);
  };
}

function disc(ctx, x, y, radius) {
  for (let row = -radius; row < radius; row += 1) {
    const half = Math.round(Math.sqrt(radius * radius - (row + 0.5) ** 2));
    ctx.fillRect(x - half, y + row, half * 2, 1);
  }
}

function fireflies(ctx, time, cell, pixel) {
  for (let index = 0; index < 9; index += 1) {
    const x = (COLS * (0.5 + 0.47 * Math.sin(time * 0.17 + index * 2.4))) * cell;
    const y = (ROWS * (0.5 + 0.46 * Math.sin(time * 0.23 + index * 4.1))) * cell;
    const glow = Math.sin(time * 2.2 + index * 1.9);
    if (glow < -0.2) continue;
    if (pixel) {
      ctx.fillStyle = "#f8ffb0";
      ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
      continue;
    }
    for (const [radius, color] of [[0.13, "rgba(216, 245, 110, .25)"], [0.045, "#f8ffb0"]]) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, radius * cell, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
