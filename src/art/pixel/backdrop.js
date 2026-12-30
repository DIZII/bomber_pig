import { MOONLIGHT, mix, sceneOf } from "../scenes.js";
import { mirrored, outlined, toCanvas } from "./sprites.js";

const INK = "#2b1328";

const BARN = mirrored([
  "...............XXX",
  ".............XXXRR",
  "...........XXXRRRR",
  ".........XXXRRRRRR",
  ".......XXXRRRRRRRR",
  ".....XXXRRRRRRXXXX",
  "....XXRRRRRRRRXkkk",
  "...XXRRRRRRRRRXkkk",
  "...XRRRRRRRRRRXkkk",
  "..XXRSRRRSRRRSXXXX",
  "..XRRSRRRSRRRSRRRS",
  ".XXRRSRRRSRRRSRRRS",
  ".XRRRSRRRSRRRSRRRS",
  "XXRRRSRRRSRRRSRRRS",
  "X.RRRSXXXXXXXXXXXX",
  "..RRRSXXSSSSSSSSSX",
  "..RRRSXSXSSSSSSSXX",
  "..RRRSXSSXSSSSSXSX",
  "..RRRSXSSSXSSSXSSX",
  "..RRRSXSSSSXSXSSSX",
  "..RRRSXSSSSSXSSSSX",
  "..RRRSXSSSSXSXSSSX",
  "..RRRSXSSSXSSSXSSX",
  "..RRRSXSSXSSSSSXSX",
  "..RRRSXSXSSSSSSSXX",
  "..SSSSXXXXXXXXXXXX",
]);

const POST = ["..X..", ".XXX.", "XXXXx", "XXxXx", "XXXXx", "XXXXx", "XXXXx", "XxXXx", "XXXXx", "XXXXx", "XXXXx", "XXXXx"];
const FLOWER = [".A.", "AyA", ".A.", ".h.", "hh.", ".h."];
const CORN = mirrored(["....y", "...yY", "...yy", "g..yY", "gg.yy", ".ggoy", "g.ggg", "gg.gg", ".gggg", "..hgg", "...hg", "....h", "....h", "....h"]);

// A 4 x 4 pattern that blends two paints without inventing a third one.
const DITHER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
const dithered = (x, y) => (DITHER[y & 3][x & 3] + 0.5) / 16;

function pixelsOf(ctx, width, height, paint) {
  for (let y = 0; y < height; y += 1) {
    let start = 0;
    let color = null;
    // Runs of one colour are filled at once, a whole screen of single pixels would be slow.
    for (let x = 0; x <= width; x += 1) {
      const next = x < width ? paint(x, y) : null;
      if (next === color) continue;
      if (color) {
        ctx.fillStyle = color;
        ctx.fillRect(start, y, x - start, 1);
      }
      start = x;
      color = next;
    }
  }
}

/** Round clumps lit from the upper left: clouds, crowns of trees and bushes. */
function clump(ctx, left, top, circles, [light, base, dark]) {
  const width = Math.max(...circles.map(([x, , r]) => x + r)) + 2;
  const height = Math.max(...circles.map(([, y, r]) => y + r)) + 2;
  const inside = (x, y) => circles.some(([cx, cy, r]) => Math.hypot(x - cx, y - cy) < r);
  ctx.save();
  ctx.translate(Math.round(left), Math.round(top));
  pixelsOf(ctx, width, height, (x, y) => {
    if (!inside(x, y)) return inside(x - 1, y) || inside(x + 1, y) || inside(x, y - 1) || inside(x, y + 1) ? INK : null;
    let lit = -1;
    for (const [cx, cy, r] of circles) {
      const away = Math.hypot(x - cx, y - cy) / r;
      if (away < 1) lit = Math.max(lit, ((cx - x) * 0.55 + (cy - y) * 0.85) / r);
    }
    const tone = lit + (dithered(x, y) - 0.5) * 0.35;
    return tone > 0.32 ? light : tone > -0.38 ? base : dark;
  });
  ctx.restore();
}

function tree(ctx, x, y, big, leaves) {
  const ramp = [mix(leaves, "#e6ff8a", 0.42), leaves, mix(leaves, "#1d3a5a", 0.42)];
  const trunk = big ? 5 : 4;
  ctx.fillStyle = INK;
  ctx.fillRect(x - trunk / 2 - 1 | 0, y - 14, trunk + 2, 16);
  ctx.fillStyle = "#925634";
  ctx.fillRect(x - trunk / 2 | 0, y - 14, trunk, 15);
  ctx.fillStyle = "#c98850";
  ctx.fillRect(x - trunk / 2 | 0, y - 14, 1, 15);
  if (big) clump(ctx, x - 15, y - 37, [[8, 19, 7.5], [23, 19, 7.5], [15, 10, 9.5], [15, 20, 8]], ramp);
  else clump(ctx, x - 11, y - 29, [[6, 14, 5.6], [17, 14, 5.6], [11, 8, 7.4], [11, 15, 6]], ramp);
}

function cloud(ctx, x, y, big, night) {
  const ramp = night ? ["#8f8fd0", "#6d6bb0", "#514e92"] : ["#ffffff", "#ffffff", "#c4dcf4"];
  clump(ctx, x, y, big ? [[7, 12, 6.5], [16, 8, 8.5], [27, 10, 7.5], [35, 13, 5.5]] : [[5, 8, 4.6], [12, 6, 6.2], [20, 9, 4.6]], ramp);
}

function hill(ctx, width, height, base, rise, phase, color) {
  const light = mix(color, "#f4ffa8", 0.35);
  const dark = mix(color, "#1d4a5a", 0.22);
  const tops = Array.from({ length: width }, (_, x) => Math.round(base - Math.sin(x / 52 + phase) * rise - Math.sin(x / 24 + phase * 2) * rise * 0.3));
  tops.forEach((top, x) => {
    for (const [from, tall, paint] of [[top - 1, 1, INK], [top, 2, light], [top + 2, height - top, color]]) {
      ctx.fillStyle = paint;
      ctx.fillRect(x, from, 1, tall);
    }
  });
  // Tufts of grass instead of an even fill.
  for (let index = 0; index < width / 5; index += 1) {
    const x = Math.floor((Math.sin(index * 91.7 + phase) * 0.5 + 0.5) * width);
    const y = (tops[x] ?? base) + 5 + Math.floor((Math.sin(index * 37.3 + phase) * 0.5 + 0.5) * 34);
    ctx.fillStyle = index % 3 ? dark : light;
    ctx.fillRect(x, y, 1, 2);
    ctx.fillRect(x + 2, y, 1, 2);
    ctx.fillRect(x + 1, y + 1, 1, 2);
  }
}

function ferrisWheel(ctx, x, y) {
  const ring = (radius, thick, color) => pixelsOf(ctx, 72, 72, (px, py) => {
    const away = Math.hypot(px - 35.5, py - 35.5);
    return away >= radius && away < radius + thick ? color : null;
  });
  const line = (x0, y0, x1, y1, color, thick) => {
    const steps = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)));
    ctx.fillStyle = color;
    for (let step = 0; step <= steps; step += 1) {
      ctx.fillRect(Math.round(x0 + (x1 - x0) * step / steps) - (thick >> 1), Math.round(y0 + (y1 - y0) * step / steps) - (thick >> 1), thick, thick);
    }
  };
  ctx.save();
  ctx.translate(x - 36, y - 66);
  for (const [color, thick] of [[INK, 4], ["#c26aa4", 2]]) {
    line(36, 36, 20, 66, color, thick);
    line(36, 36, 52, 66, color, thick);
  }
  ring(26, 4, INK);
  ring(27, 2, "#ffa63e");
  const cabins = Array.from({ length: 8 }, (_, index) => [36 + Math.cos(index * Math.PI / 4 + 0.2) * 28, 36 + Math.sin(index * Math.PI / 4 + 0.2) * 28]);
  for (const [cx, cy] of cabins) line(36, 36, cx, cy, "#e5672c", 1);
  cabins.forEach(([cx, cy], index) => {
    const left = Math.round(cx) - 4;
    const top = Math.round(cy) - 2;
    ctx.fillStyle = INK;
    ctx.fillRect(left, top, 9, 8);
    ctx.fillStyle = index % 2 ? "#ff5560" : "#ffd04a";
    ctx.fillRect(left + 1, top + 1, 7, 6);
    ctx.fillStyle = "#fff2a6";
    ctx.fillRect(left + 2, top + 2, 5, 2);
  });
  ctx.restore();
}

function fence(ctx, width, y, dim) {
  const post = toCanvas("backdrop:post", () => outlined(POST));
  ctx.fillStyle = INK;
  for (const rail of [4, 9]) ctx.fillRect(0, y + rail - 1, width, 4);
  ctx.fillStyle = dim ? "#b3a4d8" : "#f6e6bd";
  for (const rail of [4, 9]) ctx.fillRect(0, y + rail, width, 1);
  ctx.fillStyle = dim ? "#8474b4" : "#d3b481";
  for (const rail of [4, 9]) ctx.fillRect(0, y + rail + 1, width, 1);
  for (let x = 5; x < width; x += 19) {
    ctx.drawImage(dim ? toCanvas("backdrop:post:dim", () => outlined(POST), { X: "l", x: "m" }) : post, x, y);
  }
}

function plants(ctx, width, height, theme) {
  if (theme === "fair") return;
  const colors = theme === "garden" ? ["p", "R"] : ["W", "O"];
  for (let index = 0; index < width / 11; index += 1) {
    const x = Math.round(3 + index * 11 + Math.sin(index * 5.1) * 3);
    const lift = Math.round(Math.abs(Math.sin(index * 2.3)) * 6);
    if (theme === "maze") {
      ctx.drawImage(toCanvas("backdrop:corn", () => outlined(CORN)), x - 4, height - 13 - lift);
      continue;
    }
    const color = colors[index % 2];
    ctx.drawImage(toCanvas(`backdrop:flower:${color}`, () => outlined(FLOWER), { A: color }), x, height - 8 - lift);
  }
}

function skyLights(ctx, width, horizon, scene) {
  const x = Math.round(width * 0.9);
  if (!scene.dark && !scene.moonlit) {
    pixelsOf(ctx, width, 60, (px, py) => {
      const away = Math.hypot(px - x, py - 30);
      if (away < 11) return away < 10 ? (px - x + (py - 30) > 5 ? mix(scene.sun, "#e8862c", 0.35) : scene.sun) : INK;
      if (away < 14 || (away < 17 && (px + py) % 2 === 0)) return "#fff8d6";
      return null;
    });
    return;
  }
  for (let index = 0; index < 60; index += 1) {
    const sx = Math.floor((Math.sin(index * 78.2) * 0.5 + 0.5) * width);
    const sy = Math.floor((Math.sin(index * 41.7) * 0.5 + 0.5) * horizon * 0.78);
    ctx.fillStyle = index % 3 ? "#c9c6f0" : "#fff3c4";
    ctx.fillRect(sx, sy, 1, 1);
    if (index % 9) continue;
    ctx.fillRect(sx - 1, sy, 3, 1);
    ctx.fillRect(sx, sy - 1, 1, 3);
  }
  pixelsOf(ctx, width, 60, (px, py) => {
    const away = Math.hypot(px - x, py - 28);
    if (away >= 11) return null;
    if (away >= 10) return INK;
    const crater = [[-3, -3, 2.4], [3, 2, 3], [-4, 5, 1.6]].some(([dx, dy, r]) => Math.hypot(px - x - dx, py - 28 - dy) < r);
    return crater ? "#d9cba0" : scene.sun;
  });
}

function windowsAndFireflies(ctx, width, height, barnX, barnY) {
  ctx.fillStyle = "#ffd04a";
  ctx.fillRect(barnX + 16, barnY + 7, 6, 3);
  ctx.fillStyle = "#fff2a6";
  ctx.fillRect(barnX + 17, barnY + 7, 2, 2);
  for (let index = 0; index < width / 12; index += 1) {
    const x = Math.floor((Math.sin(index * 63.1) * 0.5 + 0.5) * width);
    const y = Math.floor(height * (0.55 + (Math.sin(index * 29.9) * 0.5 + 0.5) * 0.42));
    ctx.fillStyle = "#9ccf4a";
    ctx.fillRect(x - 1, y, 3, 1);
    ctx.fillRect(x, y - 1, 1, 3);
    ctx.fillStyle = "#f8ffb0";
    ctx.fillRect(x, y, 1, 1);
  }
}

/** Paints the whole scene; one unit is one large pixel. */
export function paintPixelScene(ctx, width, height, theme, night) {
  const scene = sceneOf(theme, night);
  const horizon = Math.round(height * 0.42);
  const bands = Array.from({ length: 6 }, (_, index) => mix(...scene.sky, index / 5));
  pixelsOf(ctx, width, horizon + 34, (x, y) => {
    const place = Math.min(4.999, y / (horizon + 6) * 5);
    const band = Math.floor(place);
    // Only the seam between two bands is mixed.
    const seam = Math.max(0, (place - band - 0.6) / 0.4);
    return bands[band + (seam > dithered(x, y) ? 1 : 0)];
  });
  const isNight = scene.dark || scene.moonlit;
  const barnX = Math.round(width * 0.12) - 19;
  const barnY = horizon + 6;

  cloud(ctx, width * 0.03, 24, true, isNight);
  cloud(ctx, width * 0.7, 18, false, isNight);
  cloud(ctx, width * 0.4, 6, false, isNight);
  hill(ctx, width, height, horizon + 2, 6, 0.4, scene.far);
  tree(ctx, Math.round(width * 0.965), horizon + 14, false, scene.leaves);
  tree(ctx, Math.round(width * 0.03), horizon + 18, false, scene.leaves);
  tree(ctx, Math.round(width * 0.26), horizon + 12, false, scene.leaves);
  if (scene.dark) ferrisWheel(ctx, Math.round(width * 0.12), horizon + 32);
  else ctx.drawImage(toCanvas("backdrop:barn", () => outlined(BARN)), barnX, barnY);
  hill(ctx, width, height, horizon + 32, 5, 2.1, scene.near);
  tree(ctx, Math.round(width * 0.9), horizon + 54, true, scene.leaves);
  tree(ctx, Math.round(width * 0.06), horizon + 66, true, scene.leaves);
  hill(ctx, width, height, height - 32, 4, 4, scene.front);
  fence(ctx, width, height - 28, scene.dark);
  plants(ctx, width, height, theme);

  if (scene.moonlit) {
    ctx.globalCompositeOperation = "multiply";
    ctx.fillStyle = MOONLIGHT;
    ctx.fillRect(0, 0, width, height);
    ctx.globalCompositeOperation = "source-over";
  }
  skyLights(ctx, width, horizon, scene);
  if (scene.moonlit) windowsAndFireflies(ctx, width, height, barnX, barnY);
}
