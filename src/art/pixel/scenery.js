import { mirrored, outlined, oval, toCanvas } from "./sprites.js";

const CELL = 16;

const FLOORS = {
  pasture: { tones: ["#94d163", "#89c75a"], dark: "#6cb04b", light: "#aee27a", petals: "#ffffff" },
  garden: { tones: ["#a6d86b", "#9bce61"], dark: "#76b24b", light: "#c3ea86", petals: "#ff94b0" },
  barn: { tones: ["#dfb878", "#d6ad6c"], dark: "#b98a4e", light: "#f1d398" },
  maze: { tones: ["#e2cd8a", "#d9c37f"], dark: "#bda15f", light: "#f3e4ac" },
  fair: { tones: ["#8280c0", "#7a78b7"], dark: "#615d9d", light: "#9d9cd6" },
};

export const WALLS = {
  pasture: [
    "kkkkkkkkkkkkkkkk",
    "kBBBBBBBBBBBBBnk",
    "kBnnBBBBBnnnBBnk",
    "knnnnnnnnnnnnnNk",
    "kNNNNNNNNNNNNNNk",
    "kBBBBBBBBBBBBBnk",
    "kBBBBnnnBBBBnBnk",
    "knnnnnnnnnnnnnNk",
    "kNNNNNNNNNNNNNNk",
    "kBBBBBBBBBBBBBnk",
    "knnBBBnnnnBBBnnk",
    "kkkkkkkkkkkkkkkk",
    "kNxXxNNxXxNNxXxk",
    "kNXBXNNXBXNNXBXk",
    "kNxXxNNxXxNNxXxk",
    "kkkkkkkkkkkkkkkk",
  ],
  garden: [
    "...kkkk..kkkk...",
    ".kkGGggkkGGggkk.",
    "kGGGgggGGgggGggk",
    "kGggRRgggggggghk",
    "kgggRSghgGGgghhk",
    "khgghhhgGGgRRghk",
    "kGGhgggggggRSghk",
    "kGgggGGghhgghhgk",
    "kggRRGgggghgGGhk",
    "khgRSgghhgggghhk",
    "kkhhghhkkhhghhkk",
    "kAAkkkkAAkkkkAAk",
    "kaAaaaaaaaaaaaak",
    "kauuuuuuuuuuuuak",
    "kaaaaaaaaaaaaauk",
    "kkkkkkkkkkkkkkkk",
  ],
  barn: [
    "kkkkkkkkkkkkkkkk",
    "kxBBBBBBBBBBBBxk",
    "kBxnnnnnnnnnnxBk",
    "kBnxNNNNNNNNxnBk",
    "kBnNxBNNNNBxNnBk",
    "kBnNNxBNNBxNNnBk",
    "kBnNNNxBBxNNNnBk",
    "kBnNNNBxxBNNNnBk",
    "kBnNNBxNNxBNNnBk",
    "kBnNBxNNNNxBNnBk",
    "kxxxxxxxxxxxxxxk",
    "kkkkkkkkkkkkkkkk",
    "knnnnnNnnnnnnnnk",
    "knNnnnNnnnnnnNnk",
    "kNNNNNNNNNNNNNNk",
    "kkkkkkkkkkkkkkkk",
  ],
  maze: [
    ".kk..kkkk..kkkk.",
    "kGGkkGyykkkGGggk",
    "kgGGkyYyokGGgghk",
    "khgGGyyoyGggghHk",
    "kGhggyYyogghhGGk",
    "kgGhgyyoyghhGGgk",
    "khgGhyYyohhGGghk",
    "kHhgGgyohGGgghHk",
    "kGHhgGghGGgghHgk",
    "kggHhgghgghhHggk",
    "khggHhghghHHgghk",
    "kHhggHghhHgghhHk",
    "kHHhghHhHhghhHHk",
    "kHNHhhHHHhhHNHHk",
    "kNnNHHNnNHHNnNNk",
    "kkkkkkkkkkkkkkkk",
  ],
  fair: [
    "kkkkkkkkkkkkkkkk",
    "kRRRWWWRRRWWWRRk",
    "kRRRWWWRRRWWWRRk",
    "kRRRWWWRRRWWWRRk",
    "kRRRWWWRRRWWWRRk",
    "kRRRWWWRRRWWWRRk",
    "kRRRWWWRRRWWWRRk",
    "kSSSwwwSSSwwwSSk",
    "kSSSwwwSSSwwwSSk",
    "kkSkkwkkSkkwkkSk",
    "kzkzzkzzkzzkzzkk",
    "kzzyzzzzyzzzzyzk",
    "kzzzzzzzzzzzzzzk",
    "kZZZZZZZZZZZZZZk",
    "kzzzzzzzzzzzzzzk",
    "kkkkkkkkkkkkkkkk",
  ],
};

export const HAY = [
  [
    "...Y..y...Y..y..",
    ".yYYyYYyyYYyYyy.",
    "yYYyYYyYYYyYYyoy",
    ".YyYYyoYyYYoyyo.",
    "yYYoYYYyYYyYYyo.",
    ".SSyYyYYoYYyySSy",
    ".RSRRRRRRRRRRRS.",
    "ySSSSSSSSSSSSSS.",
    ".yyoyyyoyyyyoyo.",
    "oyoyyoyyyoyyyoyo",
    ".yyyoyyboyyoyob.",
    ".obyyoyyobyyobo.",
    "o.boobobooobob.o",
  ],
  [
    "..y...Y..y...Y..",
    ".yyYyYYyYYyyYyy.",
    ".YYoYYYyYyYYYoy.",
    "yYyYYoYYYoYyYYoy",
    ".YYYyYYyYYYoYyo.",
    "ySSYYyYoYYyYySS.",
    ".RSRRRRRRRRRRRSy",
    ".SSSSSSSSSSSSSS.",
    "yoyyyoyyyyoyyyo.",
    ".yyoyyyoyyoyyoyo",
    ".oyyyobyyyoyyyb.",
    "oboyyoyyobyyobo.",
    ".o.boobobooobo.o",
  ],
];

export const GATES = {
  closed: mirrored([
    "...nnnnn",
    ".nnBBBBB",
    "nBBnnnnn",
    "nBnXXXXx",
    "nBXXxXXx",
    "nBXXxXXx",
    "nBnnnnnn",
    "nBXXkkkk",
    "nBXkwwww",
    "nBXkwkkk",
    "nBXkyyyy",
    "nBnkYyyk",
    "nBXkyyyk",
    "nBXkoooo",
    "nBXXkkkk",
  ]),
  open: mirrored([
    "...nnnnn",
    ".nnBBBBB",
    "nBByyyyy",
    "nByYYYYY",
    "nByYWWWW",
    "nXyYWWWW",
    "nXkYYWWW",
    "nXkyYYYW",
    "nXkyyYYY",
    "nXkgGYYY",
    "nXkgGGXX",
    "nXkgGXXX",
    "nXkGGXXX",
    "nXkgXXXX",
    "nXkGXXXX",
  ]),
};

export const ITEMS = {
  bomb: [
    ".....hh.....",
    "....h.......",
    "..OOhOOOO...",
    ".OYOOYOOcO..",
    "OYOcOYOcOOc.",
    "OOOcOOOcOOc.",
    "OOOcOOOcOcc.",
    "cOOcOOOcOcc.",
    ".cOccOccccc.",
    "..cccccccc..",
  ],
  flame: [
    "....R.......",
    "....RR...R..",
    "..R.RcR..R..",
    "..RRcOcRRR..",
    ".RcRcOOccR..",
    ".RcOcOyOcRR.",
    "RcOOOyyOOcR.",
    "RcOyyYYyOcR.",
    "RcOyYWYyOcR.",
    ".RcOyYYyOR..",
    "..RcOyyOR...",
  ],
  speed: [
    "......yyyy..",
    ".....yYYy...",
    "....yYYy....",
    "...yYYy.....",
    "..yYYyyyyy..",
    "..yYYYYYyo..",
    "..oooYYyo...",
    "....yYyo....",
    "...yYyo.....",
    "...yyo......",
    "..yo........",
  ],
  key: [
    "..yyyy......",
    ".yYYYyy.....",
    "yYy..yyo....",
    "yY....yo....",
    "yY....yyyyyy",
    "yYy..yyYYYYy",
    ".yyyyyoooyoy",
    "..ooooo..y.y",
    ".........o.o",
  ],
};

export const PUMPKIN = [
  "......nn......",
  ".....hh.......",
  "..OOOhhOOOO...",
  ".OYYOOOOOOcO..",
  "OYYOcOYOcOOcO.",
  "OYOcOOYOOcOOc.",
  "OOkkOOOOkkOOc.",
  "OOkkcOOOkkOcc.",
  "OOOcOOOOOcOcc.",
  "cOOkOkOkOkOcc.",
  ".cOckkkkkcccc.",
  "..cccOOOcccc..",
];

/** Repeatable scatter: the same cell always gets the same decoration. */
const noise = (col, row, salt = 0) => {
  const value = Math.sin(col * 127.1 + row * 311.7 + salt * 74.7) * 43758.5453;
  return value - Math.floor(value);
};

function dots(ctx, color, spots, x = 0, y = 0) {
  ctx.fillStyle = color;
  for (const [dx, dy, width = 1, height = 1] of spots) ctx.fillRect(x + dx, y + dy, width, height);
}

export function drawFloor(ctx, theme, col, row) {
  const { tones, dark, light, petals } = FLOORS[theme];
  dots(ctx, tones[(col + row) % 2], [[0, 0, CELL, CELL]]);
  if (theme === "barn") {
    for (let plank = 0; plank < 4; plank += 1) {
      const joint = Math.floor(noise(col, row, plank) * 24);
      dots(ctx, dark, [[0, plank * 4 + 3, CELL, 1]]);
      dots(ctx, light, [[0, plank * 4, CELL, 1]]);
      if (joint < CELL) dots(ctx, dark, [[joint, plank * 4, 1, 3], [(joint + 3) % CELL, plank * 4 + 1]]);
    }
    if (noise(col, row, 8) < 0.3) dots(ctx, "#ffd04a", [[4, 6, 4, 1], [9, 9, 3, 1], [6, 11, 1, 2]]);
    return;
  }
  if (theme === "fair") {
    // Cobbles: two staggered rows of stones.
    for (const [y, shift] of [[0, 0], [8, 4]]) {
      dots(ctx, dark, [[0, y + 7, CELL, 1], [shift + 3, y, 1, 7], [shift + 11, y, 1, 7]]);
      dots(ctx, light, [[(shift + 5) % CELL, y + 1, 4, 1], [(shift + 13) % CELL, y + 1, 2, 1]]);
    }
    return;
  }
  for (let index = 0; index < 3; index += 1) {
    const x = 1 + Math.floor(noise(col, row, index * 2 + 1) * 12);
    const y = 2 + Math.floor(noise(col, row, index * 2 + 2) * 11);
    const pick = noise(col, row, index + 20);
    if (theme === "maze") {
      if (pick < 0.5) dots(ctx, dark, [[x, y + 1, 3, 1], [x + 1, y, 1, 1]]);
      else dots(ctx, light, [[x, y, 2, 1]]);
    } else if (petals && pick > 0.9) {
      dots(ctx, petals, [[x + 1, y], [x, y + 1], [x + 2, y + 1], [x + 1, y + 2]]);
      dots(ctx, "#ffb02e", [[x + 1, y + 1]]);
    } else if (pick < 0.55) {
      dots(ctx, dark, [[x, y], [x + 1, y + 1, 1, 2], [x + 3, y + 1], [x + 2, y + 2]]);
      dots(ctx, light, [[x + 2, y, 1, 2]]);
    } else {
      dots(ctx, light, [[x, y, 2, 1]]);
    }
  }
}

// Neighbouring stalls of the fair have awnings of different colours.
const AWNINGS = [{ W: "X", w: "x" }, { W: "X", w: "x", R: "Z", S: "z" }];

export function drawWall(ctx, theme, col, row) {
  const variant = theme === "fair" ? (col + row) % 2 : 0;
  ctx.drawImage(toCanvas(`wall:${theme}:${variant}`, WALLS[theme], theme === "fair" ? AWNINGS[variant] : {}), 0, 0);
}

/** The strip of shade a wall casts on the cell below it. */
export function drawWallShade(ctx) {
  ctx.fillStyle = "rgba(38, 18, 60, .24)";
  ctx.fillRect(0, 0, CELL, 3);
}

const shade = (ctx, width, bottom = CELL) => {
  ctx.fillStyle = "rgba(30, 14, 40, .3)";
  oval(ctx, 8, bottom, width, 4);
};

export function drawHay(ctx, col, row) {
  const variant = noise(col, row, 9) < 0.5 ? 0 : 1;
  shade(ctx, 18, 17);
  ctx.drawImage(toCanvas(`hay:${variant}`, () => outlined(HAY[variant])), -1, 1);
}

export function drawGate(ctx, open, time) {
  const name = open ? "open" : "closed";
  ctx.drawImage(toCanvas(`gate:${name}`, () => outlined(GATES[name])), -1, -1);
  if (!open) return;
  const phase = Math.floor(time * 4) % 4;
  dots(ctx, "#fff2a6", [[[2, 1], [13, 3], [1, 9], [14, 11]][phase]]);
  dots(ctx, "#ffffff", [[[12, 0], [0, 5], [15, 7], [3, 13]][phase]]);
}

const BADGES = { bomb: "#ffe6c2", flame: "#ffd6c4", speed: "#c4e6ff", key: "#fff2a6" };

export function drawItem(ctx, type, time) {
  shade(ctx, 10);
  const bob = Math.round(Math.sin(time * 4));
  const frame = Math.floor(time * 6) % 8;
  // A bright disc keeps small things visible on any floor.
  ctx.fillStyle = "#2b1328";
  oval(ctx, 8, 15 + bob, 16, 16);
  ctx.fillStyle = "#ffffff";
  oval(ctx, 8, 14 + bob, 14, 14);
  ctx.fillStyle = BADGES[type];
  oval(ctx, 8, 13 + bob, 12, 12);
  const sprite = toCanvas(`item:${type}`, () => outlined(ITEMS[type]));
  ctx.drawImage(sprite, Math.round(8.5 - sprite.width / 2), 7 + bob - Math.floor(sprite.height / 2));
  if (frame < 2) dots(ctx, "#ffffff", [[13, 1, 1, 3], [12, 2, 3, 1]], 0, bob);
}

export function drawBomb(ctx, timer, time) {
  const urgent = timer < 0.8;
  const beat = Math.floor(time * (urgent ? 12 : 5)) % 2 === 1;
  const hot = urgent && beat;
  shade(ctx, 14, 17);
  const swap = hot ? { O: "R", Y: "P", c: "S" } : {};
  const sprite = toCanvas(`pumpkin:${hot}`, () => outlined(PUMPKIN), swap);
  // One pixel of squash is enough for a heartbeat.
  ctx.drawImage(sprite, beat ? -1 : 0, beat ? 3 : 2, beat ? 18 : 16, beat ? 13 : 14);
  const spark = Math.floor(time * 12) % 2;
  dots(ctx, "#ffd04a", spark ? [[8, 1, 3, 3]] : [[9, 0, 1, 5], [7, 2, 5, 1]]);
  dots(ctx, "#ffffff", [[9, 2]]);
}

const FIRE = ["#e5672c", "#ffa63e", "#ffd04a", "#fff2a6", "#ffffff"];

/** One cell of a cross-shaped blast; `arms` tells which neighbours burn as well. */
export function drawBlast(ctx, life, time, seed, arms) {
  const size = Math.min(1, (1 - life) * 9 + 0.45) * Math.min(1, life * 2.6);
  const step = Math.floor(time * 14);
  for (let y = 0; y < CELL; y += 1) {
    for (let x = 0; x < CELL; x += 1) {
      const dx = x - 7.5;
      const dy = y - 7.5;
      // Distance to the middle, or to the beam that runs on into a burning neighbour.
      let away = Math.hypot(dx, dy);
      if ((dx < 0 && arms.left) || (dx > 0 && arms.right)) away = Math.min(away, Math.abs(dy) * 1.12);
      if ((dy < 0 && arms.up) || (dy > 0 && arms.down)) away = Math.min(away, Math.abs(dx) * 1.12);
      const flicker = noise(x >> 1, y >> 1, seed + step) * 2.6;
      const heat = 8.6 * size - away - flicker;
      if (heat <= 0) continue;
      ctx.fillStyle = FIRE[Math.min(FIRE.length - 1, Math.floor(heat / 1.55))];
      ctx.fillRect(x, y, 1, 1);
    }
  }
}

const BULBS = [["#ffd04a", "#fff2a6"], ["#ff5560", "#ffd3d8"], ["#4cc29a", "#dcfff0"]];

export function drawLights(ctx, time) {
  for (let index = 0; index < 18; index += 1) {
    const x = 6 + index * 12;
    const sag = [0, 2, 3, 2][index % 4];
    dots(ctx, "#2b1328", [[x - 6, 1 + sag, 12, 1], [x - 1, 2 + sag, 4, 5]]);
    const [color, bright] = BULBS[index % 3];
    const lit = (Math.floor(time * 2) + index) % 3 !== 0;
    dots(ctx, lit ? bright : color, [[x, 3 + sag, 2, 3]]);
    if (lit) dots(ctx, color, [[x, 5 + sag, 2, 1]]);
  }
}
