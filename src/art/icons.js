import { drawPig } from "./characters.js";
import { ICON_CELL, drawIcon } from "./pixel/icons.js";
import { UPGRADE_ICONS, drawHay } from "./scenery.js";
import { OUTLINE, blob, box, shape } from "./shapes.js";

const SIZE = 32;

const speaker = (ctx) => shape(ctx, "M-12 -4H-6L1 -10V10L-6 4H-12Z", "#f6cf63");

// Every icon fits a 32 px square around the middle.
const ICONS = {
  heart: (ctx) => {
    shape(ctx, "M0 12C-16 2 -14 -11 -6 -11C-3 -11 -1 -9 0 -6C1 -9 3 -11 6 -11C14 -11 16 2 0 12Z", "#ff6f6a");
    blob(ctx, -6, -5, 2.6, 2, "#ffd0cb", 0, -0.6);
  },
  bomb: (ctx) => {
    ctx.scale(1.25, 1.25);
    UPGRADE_ICONS.bomb(ctx);
  },
  flame: (ctx) => {
    ctx.scale(1.2, 1.2);
    UPGRADE_ICONS.flame(ctx);
  },
  star: (ctx) => shape(ctx, "M0 -13L4 -4.5L13 -3.5L6.5 3L8 12L0 7.5L-8 12L-6.5 3L-13 -3.5L-4 -4.5Z", "#ffd34f"),
  clock: (ctx) => {
    blob(ctx, 0, 0, 12.5, 12.5, "#fffaf0", 2.4);
    shape(ctx, "M0 -7V0L5 3", null, 2.6);
  },
  key: (ctx) => {
    ctx.rotate(-0.7);
    shape(ctx, "M-2 -3H14V7H9V3H6V6H2V3H-2Z", "#ffc93c");
    blob(ctx, -7, 0, 7, 7, "#ffc93c");
    blob(ctx, -7, 0, 2.5, 2.5, "#fffaf0", 1.6);
  },
  sound: (ctx) => {
    speaker(ctx);
    shape(ctx, "M5 -5q4 5 0 10M9 -9q8 9 0 18", null, 2.6);
  },
  mute: (ctx) => {
    speaker(ctx);
    shape(ctx, "M5 -5L13 5M13 -5L5 5", null, 3, "#d94a42");
  },
  music: (ctx) => {
    shape(ctx, "M-5 9V-8L9 -11V6", null, 3);
    shape(ctx, "M-5 -8L9 -11V-6L-5 -3Z", "#f7a8b8");
    blob(ctx, -8, 9, 4.4, 3.4, "#f7a8b8", 2, -0.3);
    blob(ctx, 6, 6, 4.4, 3.4, "#f7a8b8", 2, -0.3);
  },
  pause: (ctx) => {
    box(ctx, -10, -11, 7.5, 22, 3, "#ff9d3f");
    box(ctx, 2.5, -11, 7.5, 22, 3, "#ff9d3f");
  },
  play: (ctx) => shape(ctx, "M-7 -11L11 0L-7 11Z", "#7cc46a", 2.4),
  brush: (ctx) => {
    shape(ctx, "M12 -13L14 -11L1 5L-4 0Z", "#c98d5b");
    shape(ctx, "M-4 0L1 5C1 12 -6 13 -13 11C-9 9 -10 1 -4 0Z", "#6fb7ea");
  },
  moon: (ctx) => {
    shape(ctx, "M3 -12A12 12 0 1 0 12 5A10 10 0 0 1 3 -12Z", "#ffe27a", 2.4);
    shape(ctx, "M9 -10L10.4 -6.4L14 -5L10.4 -3.6L9 0L7.6 -3.6L4 -5L7.6 -6.4Z", "#fffaf0", 1.4);
  },
  sun: (ctx) => {
    shape(ctx, "M0 -14V-11M0 11V14M-14 0H-11M11 0H14M-10 -10L-8 -8M8 8L10 10M10 -10L8 -8M-8 8L-10 10", null, 3);
    blob(ctx, 0, 0, 7.5, 7.5, "#ffd34f", 2.4);
  },
  lock: (ctx) => {
    shape(ctx, "M-6 -1V-6C-6 -14 6 -14 6 -6V-1", null, 5.6);
    shape(ctx, "M-6 -1V-6C-6 -14 6 -14 6 -6V-1", null, 2, "#dfe3ea");
    box(ctx, -10, -2, 20, 14, 4, "#cfc6b4");
    blob(ctx, 0, 5, 2.2, 2.2, OUTLINE, 0);
  },
  hay: (ctx) => {
    ctx.scale(0.66, 0.66);
    ctx.translate(-24, -25);
    drawHay(ctx, 1, 1);
  },
  pig: (ctx) => {
    ctx.scale(0.8, 0.8);
    ctx.translate(0, 11);
    drawPig(ctx, { view: "front", stride: 0, lift: 0, blink: false, headOnly: true });
  },
  pasture: (ctx) => {
    shape(ctx, "M-13 -4H13M-13 6H13", null, 6.5);
    shape(ctx, "M-13 -4H13M-13 6H13", null, 2.8, "#c98d5b");
    for (const x of [-10, 4]) box(ctx, x, -11, 6, 22, 2.5, "#a8683e");
  },
  garden: (ctx) => {
    shape(ctx, "M0 13C-12 8 -13 -5 -5 -6C-2 -6 2 -6 5 -6C13 -5 12 8 0 13Z", "#ee4b5e");
    for (const [x, y] of [[-5, 0], [4, 1], [0, 6]]) blob(ctx, x, y, 1, 1.4, "#ffd76a", 0);
    shape(ctx, "M0 -5L-8 -7L-4 -9L-5 -13L0 -10L5 -13L4 -9L8 -7Z", "#5bb055", 1.8);
  },
  barn: (ctx) => {
    shape(ctx, "M-12 12V-3L-7 -10L0 -13L7 -10L12 -3V12Z", "#dc5a4a");
    box(ctx, -5, 1, 10, 11, 1, "#fff3dc", 1.8);
    shape(ctx, "M-5 1L5 12M5 1L-5 12", null, 1.6);
  },
  maze: (ctx) => {
    shape(ctx, "M0 -13C7 -11 7 5 0 11C-7 5 -7 -11 0 -13Z", "#ffd34f");
    shape(ctx, "M-4 -5H4M-4.6 0H4.6M0 -11V6", null, 1.3, "#d99c26");
    shape(ctx, "M0 13C-10 12 -12 2 -10 -4C-5 0 -2 6 0 13ZM0 13C10 12 12 2 10 -4C5 0 2 6 0 13Z", "#5bb055", 1.8);
  },
  fair: (ctx) => {
    shape(ctx, "M-13 12L-9 0H9L13 12Z", "#fff3dc");
    shape(ctx, "M-4 12L-3 0H3L4 12Z", "#e2506a", 0);
    shape(ctx, "M-13 0C-8 -2 -2 -7 0 -11C2 -7 8 -2 13 0Z", "#e2506a");
    shape(ctx, "M0 -11V-14L6 -12.5L0 -11", "#ffd34f", 1.6);
  },
};

function paint(canvas, pixel) {
  const icon = ICONS[canvas.dataset.icon];
  if (!icon) return;
  const wanted = Number(canvas.dataset.size) || SIZE;
  // Pixel icons grow in whole steps only, so all their pixels stay equally large.
  const cssSize = pixel ? Math.max(1, Math.round(wanted / ICON_CELL)) * ICON_CELL : wanted;
  const pixels = pixel ? ICON_CELL : Math.round(cssSize * Math.min(3, Math.max(2, window.devicePixelRatio || 1)));
  canvas.width = pixels;
  canvas.height = pixels;
  canvas.style.width = `${cssSize}px`;
  canvas.style.height = `${cssSize}px`;
  const ctx = canvas.getContext("2d");
  if (pixel) {
    drawIcon(ctx, canvas.dataset.icon);
    return;
  }
  ctx.setTransform(pixels / SIZE, 0, 0, pixels / SIZE, pixels / 2, pixels / 2);
  icon(ctx);
}

/** A decorative picture; the text or label around it carries the meaning. */
export function createIcon(name, size, pixel) {
  const canvas = document.createElement("canvas");
  canvas.className = "icon";
  canvas.dataset.icon = name;
  canvas.dataset.size = String(size);
  canvas.setAttribute("aria-hidden", "true");
  paint(canvas, pixel);
  return canvas;
}

export function setIcon(holder, name, pixel) {
  const canvas = holder.querySelector("canvas[data-icon]");
  canvas.dataset.icon = name;
  paint(canvas, pixel);
}

export function paintIcons(root, pixel) {
  for (const canvas of root.querySelectorAll("canvas[data-icon]")) paint(canvas, pixel);
}
