import { paintPixelScene } from "./pixel/backdrop.js";
import { MOONLIGHT, mix, sceneOf } from "./scenes.js";
import { OUTLINE, blob, box, rect, shape } from "./shapes.js";

/** Several circles that share one outline. */
function cluster(ctx, circles, fill) {
  for (const [x, y, radius] of circles) blob(ctx, x, y, radius, radius, fill, 5);
  for (const [x, y, radius] of circles) blob(ctx, x, y, radius, radius, fill, 0);
}

function cloud(ctx, x, y, size, fill) {
  cluster(ctx, [[x - 34, y + 4, 17], [x - 10, y - 8, 24], [x + 18, y - 2, 20], [x + 38, y + 6, 14]]
    .map(([cx, cy, radius]) => [x + (cx - x) * size, y + (cy - y) * size, radius * size]), fill);
}

function tree(ctx, x, y, size, fill) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  box(ctx, -7, -34, 14, 38, 4, "#8a5638", 3);
  cluster(ctx, [[-20, -48, 20], [20, -48, 20], [0, -70, 25], [0, -46, 20]], fill);
  blob(ctx, -8, -78, 8, 5, "#ffffff22", 0, -0.5);
  ctx.restore();
}

function hill(ctx, width, height, base, rise, phase, fill) {
  ctx.beginPath();
  ctx.moveTo(-10, height + 10);
  for (let x = -10; x <= width + 20; x += 12) {
    ctx.lineTo(x, base - Math.sin(x / 210 + phase) * rise - Math.sin(x / 97 + phase * 2) * rise * 0.3);
  }
  ctx.lineTo(width + 20, height + 10);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
}

function barn(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  shape(ctx, "M-58 4V-62L-36 -98L0 -114L36 -98L58 -62V4Z", "#dc5a4a", 3.4);
  shape(ctx, "M-66 -58L-40 -102L0 -121L40 -102L66 -58L57 -54L34 -93L0 -109L-34 -93L-57 -54Z", "#fff3dc", 3);
  box(ctx, -25, -50, 50, 54, 3, "#b94438", 3);
  shape(ctx, "M-23 -48L23 2M23 -48L-23 2", null, 7);
  shape(ctx, "M-23 -48L23 2M23 -48L-23 2", null, 3.2, "#fff3dc");
  blob(ctx, 0, -76, 11, 11, "#6a3a2c", 3);
  ctx.restore();
}

function ferrisWheel(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  shape(ctx, "M-46 4L0 -100L46 4", null, 9);
  shape(ctx, "M-46 4L0 -100L46 4", null, 4, "#b86f9e");
  ctx.translate(0, -100);
  blob(ctx, 0, 0, 78, 78, null, 8);
  blob(ctx, 0, 0, 78, 78, null, 3.4, 0, "#f0963f");
  for (let index = 0; index < 8; index += 1) {
    const angle = (index / 8) * Math.PI * 2 + 0.2;
    const [dx, dy] = [Math.cos(angle) * 78, Math.sin(angle) * 78];
    shape(ctx, `M0 0L${dx.toFixed(1)} ${dy.toFixed(1)}`, null, 2.4, "#f0963f");
    box(ctx, dx - 11, dy - 4, 22, 18, 6, index % 2 ? "#e2506a" : "#ffd34f", 3);
  }
  blob(ctx, 0, 0, 10, 10, "#fff3dc", 3);
  ctx.restore();
}

function fence(ctx, width, y, fill) {
  for (const offset of [16, 38]) box(ctx, -10, y - 58 + offset, width + 20, 10, 3, fill, 3);
  for (let x = 26; x < width; x += 74) shape(ctx, `M${x} ${y + 6}V${y - 52}L${x + 9} ${y - 62}L${x + 18} ${y - 52}V${y + 6}Z`, fill, 3);
}

function plants(ctx, width, height, theme) {
  for (let index = 0; index < width / 46; index += 1) {
    const x = 20 + index * 46 + Math.sin(index * 5.1) * 14;
    const y = height - 14 - Math.abs(Math.sin(index * 2.3)) * 26;
    if (theme === "maze") {
      shape(ctx, `M${x} ${height}V${y - 62}`, null, 8);
      shape(ctx, `M${x} ${height}V${y - 62}`, null, 3.4, "#5bb055");
      shape(ctx, `M${x} ${y - 10}q-22 -6 -24 -28q20 4 24 28ZM${x} ${y - 24}q22 -6 24 -28q-20 4 -24 28Z`, "#5bb055", 2.6);
      blob(ctx, x, y - 52, 7, 14, "#ffd34f", 2.6);
    } else if (theme === "fair") {
      if (index % 3 === 0) blob(ctx, x, y, 3, 3, "#ffd76a", 0);
    } else {
      shape(ctx, `M${x} ${y + 12}V${y}`, null, 3, "#4d8a3f");
      const petal = theme === "garden" ? "#ff9db0" : index % 2 ? "#ffffff" : "#ffd34f";
      cluster(ctx, [[x - 5, y, 4], [x + 5, y, 4], [x, y - 5, 4], [x, y + 5, 4]], petal);
      blob(ctx, x, y, 3.6, 3.6, "#f6a03b", 0);
    }
  }
}

function moonAndStars(ctx, width, horizon, scene) {
  for (let index = 0; index < 46; index += 1) {
    const x = (Math.sin(index * 78.2) * 0.5 + 0.5) * width;
    const y = (Math.sin(index * 41.7) * 0.5 + 0.5) * horizon * 0.8;
    blob(ctx, x, y, index % 5 ? 1.8 : 3, index % 5 ? 1.8 : 3, "#fff3c4", 0);
  }
  const x = width * 0.9;
  blob(ctx, x - 6, 104, 74, 74, "rgba(255, 243, 196, .12)", 0);
  shape(ctx, `M${x} 60a40 40 0 1 0 34 62a34 34 0 0 1 -34 -62Z`, scene.sun, 3.4);
}

/** Lamps in the barn and glow-worms over the grass, painted after the moonlight. */
function nightLights(ctx, width, height, horizon) {
  const [x, y] = [width * 0.12, horizon + 92];
  blob(ctx, x, y - 76, 40, 40, "rgba(255, 211, 79, .22)", 0);
  blob(ctx, x, y - 76, 11, 11, "#ffd34f", 3);
  for (let index = 0; index < width / 44; index += 1) {
    const spotX = (Math.sin(index * 63.1) * 0.5 + 0.5) * width;
    const spotY = height * (0.55 + (Math.sin(index * 29.9) * 0.5 + 0.5) * 0.42);
    blob(ctx, spotX, spotY, 9, 9, "rgba(216, 245, 110, .22)", 0);
    blob(ctx, spotX, spotY, 2.6, 2.6, "#f8ffb0", 0);
  }
}

function paintScene(ctx, width, height, theme, night) {
  const scene = sceneOf(theme, night);
  const isNight = Boolean(scene.dark || scene.moonlit);
  const horizon = height * 0.42;
  const bands = 7;
  for (let index = 0; index < bands; index += 1) {
    // Flat bands instead of a gradient suit the cartoon look.
    rect(ctx, 0, (horizon / bands) * index, width, horizon / bands + 40, mix(...scene.sky, index / (bands - 1)));
  }
  if (!isNight) {
    blob(ctx, width * 0.9, 120, 64, 64, "#fff6cf", 0);
    blob(ctx, width * 0.9, 120, 46, 46, scene.sun, 3.4);
  }
  if (scene.dark) moonAndStars(ctx, width, horizon, scene);
  const cloudColor = scene.dark ? "#7d72b0" : scene.moonlit ? "#a9a6e6" : "#ffffff";
  cloud(ctx, width * 0.09, 130, 1.1, cloudColor);
  cloud(ctx, width * 0.74, 96, 0.85, cloudColor);
  cloud(ctx, width * 0.42, 60, 0.7, cloudColor);

  hill(ctx, width, height, horizon + 6, 26, 0.4, scene.far);
  tree(ctx, width * 0.965, horizon + 46, 1, scene.leaves);
  tree(ctx, width * 0.03, horizon + 60, 1.1, scene.leaves);
  if (scene.dark) ferrisWheel(ctx, width * 0.12, horizon + 84);
  else barn(ctx, width * 0.12, horizon + 92);
  hill(ctx, width, height, horizon + 110, 22, 2.1, scene.near);
  tree(ctx, width * 0.9, horizon + 190, 1.35, scene.leaves);
  hill(ctx, width, height, height - 118, 16, 4, scene.front);
  fence(ctx, width, height - 62, scene.dark ? "#7a6fa8" : "#e8c79a");
  plants(ctx, width, height, theme);
  if (!scene.moonlit) return;
  ctx.globalCompositeOperation = "multiply";
  rect(ctx, 0, 0, width, height, MOONLIGHT);
  ctx.globalCompositeOperation = "source-over";
  moonAndStars(ctx, width, horizon, scene);
  nightLights(ctx, width, height, horizon);
}

export function drawBackdrop(canvas, theme, { pixel, night }) {
  const width = window.innerWidth;
  const height = window.innerHeight;
  // A phone is small, so its big pixels are a little smaller.
  const scale = pixel ? 1 / (width < 700 ? 3 : 4) : Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.ceil(width * scale);
  canvas.height = Math.ceil(height * scale);
  const ctx = canvas.getContext("2d");
  if (pixel) {
    paintPixelScene(ctx, canvas.width, canvas.height, theme, night);
    return;
  }
  ctx.scale(scale, scale);
  paintScene(ctx, width, height, theme, night);
}
