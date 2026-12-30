import { OUTLINE, blob, box, rect, shadow, shape } from "./shapes.js";

// Scenery is drawn from the top left corner of a 48 px cell.
// Walls are tall dark blocks and floors stay pale, so a path always reads at a glance.
export const THEMES = Object.freeze({
  pasture: { floor: ["#a9da86", "#9fd27c"], detail: "#83bb62", wall: "logs" },
  garden: { floor: ["#b9e08d", "#aed883"], detail: "#8cbf66", wall: "planter" },
  barn: { floor: ["#ecd3a0", "#e4c891"], detail: "#cfae74", wall: "crate" },
  maze: { floor: ["#ece0a8", "#e4d69b"], detail: "#cdbb78", wall: "corn" },
  fair: { floor: ["#8d8fc4", "#8486bb"], detail: "#7476ab", wall: "stall" },
});

const noise = (col, row, salt = 0) => {
  const value = Math.sin(col * 127.1 + row * 311.7 + salt * 74.7) * 43758.5453;
  return value - Math.floor(value);
};

export function drawFloor(ctx, theme, col, row) {
  const { floor, detail, wall } = THEMES[theme];
  rect(ctx, 0, 0, 48, 48, floor[(col + row) % 2]);
  const pick = noise(col, row);
  const x = 10 + noise(col, row, 1) * 26;
  const y = 12 + noise(col, row, 2) * 24;
  if (wall === "crate") {
    shape(ctx, "M0 16H48M0 32H48", null, 1.4, detail);
    if (pick < 0.5) shape(ctx, `M${x} 0V16M${48 - x} 32V48`, null, 1.4, detail);
    return;
  }
  if (wall === "stall") {
    if (pick < 0.4) box(ctx, x - 6, y - 5, 13, 10, 4, detail, 0);
    if (pick > 0.9) blob(ctx, x, y, 2, 2, "#ffd76a", 0);
    return;
  }
  if (pick < 0.45) shape(ctx, `M${x - 5} ${y}l-2 -6M${x - 3} ${y}v-8M${x - 1} ${y}l3 -6`, null, 1.8, detail);
  if (pick > 0.88 && wall !== "corn") {
    const petal = wall === "planter" ? "#ff9db0" : "#fffbe6";
    for (const [dx, dy] of [[-2.6, 0], [2.6, 0], [0, -2.6], [0, 2.6]]) blob(ctx, x + dx, y + dy, 2, 2, petal, 0);
    blob(ctx, x, y, 1.7, 1.7, "#f6b93b", 0);
  }
}

function block(ctx, top, front) {
  box(ctx, 1.5, 2.5, 45, 44, 8, front, 2.4);
  box(ctx, 1.5, 2.5, 45, 33, 8, top, 2.4);
}

const WALLS = {
  logs(ctx) {
    block(ctx, "#a8683e", "#6f4028");
    shape(ctx, "M4 13H44M4 24H44", null, 2, "#834c2c");
    shape(ctx, "M9 7.5H26M20 18.5H39M8 29.5H22", null, 2.2, "#c88a58");
    for (const x of [12, 24, 36]) blob(ctx, x, 41, 3.4, 3.2, "#d9a26a", 1.6);
  },
  planter(ctx, col, row) {
    block(ctx, "#c96f4a", "#8f452f");
    shape(ctx, "M6 41.5H42", null, 2, "#b45f41");
    for (const [x, y, r] of [[13, 21, 9], [35, 21, 9], [24, 25, 9], [18, 12, 9], [31, 12, 9]]) blob(ctx, x, y, r, r, "#3f8f4c", 2.2);
    blob(ctx, 24, 18, 13, 10, "#3f8f4c", 0);
    blob(ctx, 18, 11, 4, 2.6, "#62b264", 0, -0.4);
    for (let index = 0; index < 3; index += 1) {
      blob(ctx, 12 + noise(col, row, index + 3) * 24, 12 + noise(col, row, index + 7) * 15, 2.8, 3.2, "#e8475a", 1.4);
    }
  },
  crate(ctx) {
    block(ctx, "#8f5a3a", "#5a3424");
    box(ctx, 7, 8, 34, 22, 3, "#a66c45", 2);
    shape(ctx, "M9 10L39 28M39 10L9 28", null, 5.5, OUTLINE);
    shape(ctx, "M9 10L39 28M39 10L9 28", null, 2.4, "#c98d5b");
    shape(ctx, "M9 41H20M28 41H39", null, 2.2, "#7d4b32");
  },
  corn(ctx, col, row) {
    block(ctx, "#3d8a45", "#24582f");
    shape(ctx, "M8 32C6 22 9 12 14 7M40 32C42 22 39 12 34 7M24 33V6", null, 2.4, "#2c6b37");
    shape(ctx, "M14 28C6 24 6 16 8 11C14 14 17 20 14 28ZM34 28C42 24 42 16 40 11C34 14 31 20 34 28Z", "#5bb055", 1.8);
    if (noise(col, row, 5) > 0.35) {
      shape(ctx, "M24 8C31 10 31 24 24 29C17 24 17 10 24 8Z", "#ffd34f", 2);
      shape(ctx, "M20 15H28M19.5 20H28.5M24 10V27", null, 1.2, "#d99c26");
    }
    shape(ctx, "M10 41V38M18 42V38M30 42V38M38 41V38", null, 2.2, "#3d8a45");
  },
  stall(ctx, col, row) {
    block(ctx, "#fff3dc", "#4a3566");
    const color = (col + row) % 2 ? "#e2506a" : "#f0963f";
    for (const x of [3, 20.5, 38]) box(ctx, x, 3.8, 7, 30, 2, color, 0);
    shape(ctx, "M2 31q5.6 8 11 0q5.6 8 11 0q5.6 8 11 0q5.6 8 11 0", "#fff3dc", 2.2);
    box(ctx, 1.5, 2.5, 45, 32, 8, null, 2.4);
    for (const x of [13, 24, 35]) blob(ctx, x, 41.5, 2, 2, "#ffd76a", 0);
  },
};

export function drawWall(ctx, theme, col, row) {
  WALLS[THEMES[theme].wall](ctx, col, row);
}

export function drawHay(ctx, col, row) {
  shadow(ctx, 24, 43, 19, 5);
  ctx.save();
  ctx.translate(24, 25);
  ctx.rotate((noise(col, row, 9) - 0.5) * 0.12);
  // Ragged edges and loose stalks keep the bale from looking like a barrel.
  shape(ctx, "M-18 -13l3 -5l3 3l4 -5l3 4l5 -5l3 5l5 -4l2 4l5 -2l3 5l2 5l-1 5l2 5l-2 6l1 5l-4 3l-5 -1l-4 2l-6 -2l-6 2l-5 -2l-6 1l-3 -4l1 -5l-2 -5l2 -6l-2 -5Z", "#ffd45f", 2.4);
  shape(ctx, "M-19 5l2 5l-1 4l3 3l6 -1l5 2l6 -2l6 2l4 -2l5 1l4 -3l-1 -5l1 -4C10 9 -10 9 -19 5Z", "#e5a93c", 0);
  shape(ctx, "M-14 -8l9 2M-2 -11l8 1M9 -7l6 -2M-13 1l7 -1M-1 -3l10 2M-9 7l8 1M5 6l9 -2M-13 12l6 0M2 13l8 -1", null, 2, "#c98a2c");
  shape(ctx, "M-10 -4l7 -2M3 -7l6 2M-6 4l6 0M8 1l6 0", null, 1.6, "#fff0a8");
  shape(ctx, "M-19 -2C-8 1 8 1 19 -2", null, 2.6, "#b5533c");
  ctx.restore();
}

export function drawGate(ctx, open, time) {
  shadow(ctx, 24, 44, 20, 4);
  if (open) {
    const glow = 0.45 + Math.sin(time * 5) * 0.15;
    blob(ctx, 24, 24, 27, 27, `rgba(255, 240, 150, ${glow})`, 0);
  }
  shape(ctx, "M4 45V18C4 -2 44 -2 44 18V45Z", "#8a5638", 2.4);
  shape(ctx, "M10 45V20C10 5 38 5 38 20V45Z", open ? "#fff3b0" : "#5a3424", 2.2);
  if (open) {
    shape(ctx, "M10 45L24 24L38 45Z", "#a9da86", 0);
    shape(ctx, "M17 45L23 30H26L33 45Z", "#f3dda0", 0);
    shape(ctx, "M10 45V20C10 15 11 13 13 11L17 18V48Z", "#c98d5b", 2.2);
    return;
  }
  shape(ctx, "M12 44V19C12 9 23 8.5 23 8.5V44ZM25 44V8.5C25 8.5 36 9 36 19V44Z", "#c98d5b", 2);
  shape(ctx, "M12 20H23M25 20H36M12 36H23M25 36H36", null, 2.2, "#8a5638");
  shape(ctx, "M19 26V22C19 16 29 16 29 22V26", null, 5.4);
  shape(ctx, "M19 26V22C19 16 29 16 29 22V26", null, 2.2, "#dfe3ea");
  box(ctx, 15.5, 24, 17, 13, 3.5, "#f7c843", 2.2);
  blob(ctx, 24, 29.5, 2, 2, OUTLINE, 0);
}

export const UPGRADE_ICONS = {
  bomb(ctx) {
    blob(ctx, -5, 2, 5, 7, "#f08a34", 1.8);
    blob(ctx, 5, 2, 5, 7, "#f08a34", 1.8);
    blob(ctx, 0, 2, 5, 7.6, "#ffa64d", 1.8);
    shape(ctx, "M0 -6q1 -4 4 -4", null, 2.8, "#4d8a3f");
  },
  flame(ctx) {
    shape(ctx, "M0 10C-9 10 -9 1 -5 -2C-5 1 -3 1 -3 -1C-4 -6 0 -9 2 -11C2 -6 9 -4 8 3C7 8 4 10 0 10Z", "#f2643d", 1.8);
    shape(ctx, "M1 9C-4 9 -4 4 0 0C1 3 5 4 4 7C3.4 8.6 2 9 1 9Z", "#ffd34f", 0);
  },
  speed(ctx) {
    shape(ctx, "M3 -11L-7 2H-1L-3 11L8 -3H2Z", "#ffd34f", 1.8);
  },
};
const ITEM_COLORS = { bomb: "#ffe3c4", flame: "#ffd9cf", speed: "#cdeafb" };

/** Upgrades and the key, drawn around the middle of the cell. */
export function drawItem(ctx, type, time) {
  shadow(ctx, 0, 17, 11);
  ctx.save();
  ctx.translate(0, Math.sin(time * 4) * 2 - 1);
  if (type === "key") {
    blob(ctx, 0, 0, 20 + Math.sin(time * 6) * 1.5, 20 + Math.sin(time * 6) * 1.5, "rgba(255, 241, 150, .75)", 0);
    ctx.rotate(-0.7 + Math.sin(time * 3) * 0.12);
    shape(ctx, "M-2 -3H14V7H9V3H6V6H2V3H-2Z", "#ffc93c");
    blob(ctx, -7, 0, 7.5, 7.5, "#ffc93c");
    blob(ctx, -7, 0, 2.8, 2.8, "#fff6cf", 1.6);
  } else {
    blob(ctx, 0, 0, 15.5, 15.5, ITEM_COLORS[type], 2.2);
    blob(ctx, 0, 0, 12.8, 12.8, null, 1.6, 0, "rgba(255, 255, 255, .8)");
    UPGRADE_ICONS[type]?.(ctx);
  }
  ctx.restore();
}

export function drawBomb(ctx, timer, time) {
  const urgent = timer < 0.8;
  const pulse = 1 + Math.sin(time * (urgent ? 22 : 8)) * (urgent ? 0.09 : 0.04);
  const flash = urgent && Math.sin(time * 22) > 0;
  shadow(ctx, 0, 17, 15);
  ctx.save();
  ctx.translate(0, 16);
  ctx.scale(pulse, 2 - pulse);
  ctx.translate(0, -14);
  blob(ctx, -9, 1, 9, 12.5, flash ? "#f0503c" : "#ec7f2c");
  blob(ctx, 9, 1, 9, 12.5, flash ? "#f0503c" : "#ec7f2c");
  blob(ctx, 0, 1, 9, 13.5, flash ? "#ff7a5c" : "#ff9d3f");
  blob(ctx, -4, -5, 2, 4, "rgba(255, 255, 255, .5)", 0, 0.3);
  blob(ctx, -5, 2, 1.8, 2.4, "#4a2f2b", 0);
  blob(ctx, 5, 2, 1.8, 2.4, "#4a2f2b", 0);
  shape(ctx, urgent ? "M-3 8q3 -3 6 0" : "M-3 7q3 3 6 0", null, 1.8);
  box(ctx, -3.5, -17, 7, 6.5, 2.5, "#5d9a48");
  shape(ctx, "M2 -17q3 -8 10 -6", null, 2.6, "#8a5638");
  const spark = 3.4 + Math.sin(time * 26) * 1.2;
  blob(ctx, 13, -23, spark + 3, spark + 3, "rgba(255, 170, 60, .4)", 0);
  blob(ctx, 13, -23, spark, spark, "#ffd34f", 0);
  blob(ctx, 13, -23, spark * 0.45, spark * 0.45, "#ffffff", 0);
  ctx.restore();
}

/** One blast cell; `life` runs from 1 to 0. */
export function drawBlast(ctx, life, time, seed) {
  const size = Math.min(1, (1 - life) * 9 + 0.45) * Math.min(1, life * 2.6);
  const wobble = Math.sin(time * 34 + seed) * 1.4;
  for (const [radius, color] of [[26, "#ef5b34"], [20.5, "#ff9a35"], [14, "#ffd95a"], [7, "#fffbe0"]]) {
    const spread = radius * 0.42 * size;
    const petal = Math.max(0, radius * 0.66 * size + wobble * size);
    rect(ctx, 0, 0, 0, 0, color);
    ctx.beginPath();
    for (const [dx, dy] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]]) {
      ctx.moveTo(dx * spread + petal, dy * spread);
      ctx.arc(dx * spread, dy * spread, petal, 0, Math.PI * 2);
    }
    ctx.fill();
  }
}

/** Coloured lights strung along the top of the fair. */
export function drawLights(ctx, time) {
  const colors = ["#ffd76a", "#ff8fa3", "#8fe0c0"];
  for (let index = 0; index < 12; index += 1) {
    const x = 26 + index * 52;
    const y = 9 + Math.sin((index % 4) * 1.05) * 7;
    const glow = 0.24 + Math.sin(time * 3 + index * 1.7) * 0.12;
    ctx.globalAlpha = glow;
    blob(ctx, x, y, 14, 14, colors[index % 3], 0);
    ctx.globalAlpha = 1;
    blob(ctx, x, y, 4, 5, colors[index % 3], 1.4);
  }
}
