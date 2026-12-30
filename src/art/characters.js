import { blob, box, eyes, shadow, shape } from "./shapes.js";

// Every figure is drawn around the middle of its cell and looks right in the side view.
// `pose` is { view: "front" | "back" | "side", stride: -1..1, lift: 0..1, blink, alert }.

const PINK = "#f7a8b8";
const PINK_DARK = "#ec8aa0";
const DENIM = "#4f7fc4";
const DENIM_DARK = "#3c65a3";

function feet(ctx, spots, stride, color, radiusX = 4.2, radiusY = 3.2) {
  spots.forEach(([x, y], index) => {
    const side = index % 2 === 0 ? 1 : -1;
    blob(ctx, x, y - Math.max(0, stride * side) * 4, radiusX, radiusY, color);
  });
}

function strawHat(ctx, x, y, tilt = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  blob(ctx, 0, 0, 16, 4.6, "#f6cf63");
  shape(ctx, "M-9 -1C-9 -11 9 -11 9 -1C5 1.5 -5 1.5 -9 -1Z", "#fbdc7d");
  shape(ctx, "M-9 -2.6C-5 0 5 0 9 -2.6L9 0C5 2.4 -5 2.4 -9 0Z", "#e25b4c", 0);
  ctx.restore();
}

function pigFace(ctx, blink, chunky) {
  shape(ctx, "M-16 -13L-19 -24C-12 -27 -6 -23 -5 -18Z", PINK_DARK);
  shape(ctx, "M16 -13L19 -24C12 -27 6 -23 5 -18Z", PINK_DARK);
  blob(ctx, 0, -9, 16.5, 14, PINK);
  blob(ctx, -11, -4, 3.4, 2.3, "#f58ca3", 0);
  blob(ctx, 11, -4, 3.4, 2.3, "#f58ca3", 0);
  eyes(ctx, [[-7, -10.5], [7, -10.5]], { closed: blink, chunky });
  blob(ctx, 0, -5, 6.4, 4.6, PINK_DARK);
  blob(ctx, -2.3, -5, 1.1, 1.7, "#a84e63", 0);
  blob(ctx, 2.3, -5, 1.1, 1.7, "#a84e63", 0);
  shape(ctx, "M-3 1.4q3 2.2 6 0", null, 1.7);
  strawHat(ctx, 0, -20);
}

export function drawPig(ctx, pose) {
  const { view, stride, lift, blink, chunky, headOnly = false } = pose;
  if (headOnly) {
    pigFace(ctx, blink, chunky);
    return;
  }
  shadow(ctx, 0, 19, 15);
  ctx.save();
  ctx.translate(0, -lift * 2.4);
  if (view === "side") {
    feet(ctx, [[-5 + stride * 5, 18], [5 - stride * 5, 18]], stride, PINK_DARK);
    shape(ctx, "M-13 6c-6 -1 -7 -7 -3 -7s3 5 -1 5", null, 2.4, PINK_DARK);
    blob(ctx, -1, 8, 13, 10.5, PINK);
    shape(ctx, "M-13.4 7C-9 10 8 10 11.4 6C12 14 7 18.6 -1 18.6S-14 14 -13.4 7Z", DENIM);
    shape(ctx, "M-5 9L-3 0", null, 3.4, DENIM_DARK);
    blob(ctx, 2 - stride * 3, 8, 3.4, 5, PINK, 2, -0.3 + stride * 0.5);
    shape(ctx, "M-7 -18L-9 -28C-3 -29 1 -25 1 -19Z", PINK_DARK);
    blob(ctx, 2, -9, 15.5, 14, PINK);
    blob(ctx, 7, -3, 3.4, 2.2, "#f58ca3", 0);
    blob(ctx, 16, -6.5, 4.4, 5.8, PINK_DARK);
    blob(ctx, 17.2, -7, 1.1, 1.8, "#a84e63", 0);
    eyes(ctx, [[8.5, -11.5]], { closed: blink, chunky });
    shape(ctx, "M9 0.5q3 1.6 5 -0.6", null, 1.7);
    strawHat(ctx, 0, -20.5, -0.12);
  } else {
    feet(ctx, [[-6, 18], [6, 18]], stride, PINK_DARK);
    blob(ctx, -12.5, 7 + stride * 2, 3.6, 5.4, PINK, 2, 0.35);
    blob(ctx, 12.5, 7 - stride * 2, 3.6, 5.4, PINK, 2, -0.35);
    blob(ctx, 0, 8, 12.5, 10.5, PINK);
    shape(ctx, "M-12.4 8C-8 10.4 8 10.4 12.4 8C12.4 14.6 7 18.6 0 18.6S-12.4 14.6 -12.4 8Z", DENIM);
    if (view === "back") {
      shape(ctx, "M-7 9L5 -1M7 9L-5 -1", null, 3.2, DENIM_DARK);
      shape(ctx, "M0 13c-4 -3 -3 -6 0 -5s1 5 4 2", null, 2.4, PINK_DARK);
      shape(ctx, "M-16 -13L-18 -25C-11 -27 -6 -23 -5 -18Z", PINK_DARK);
      shape(ctx, "M16 -13L18 -25C11 -27 6 -23 5 -18Z", PINK_DARK);
      blob(ctx, 0, -9, 16.5, 14, PINK);
      strawHat(ctx, 0, -18.5);
    } else {
      box(ctx, -5.5, 4, 11, 8, 2.5, DENIM);
      blob(ctx, -4, 5.6, 1.2, 1.2, "#ffd76a", 0);
      blob(ctx, 4, 5.6, 1.2, 1.2, "#ffd76a", 0);
      pigFace(ctx, blink, chunky);
    }
  }
  ctx.restore();
}

const FEATHER = "#fff6e6";
const COMB = "#e5484d";

function rooster(ctx, { view, stride, lift, blink, alert, chunky }) {
  shadow(ctx, 0, 19, 13);
  shape(ctx, `M-4 12L${-4 + stride * 3} 18l4 0M4 12L${4 - stride * 3} 18l4 0`, null, 2.8, "#f0982e");
  ctx.save();
  ctx.translate(0, -lift * 2.6);
  if (view === "side") {
    shape(ctx, "M-9 6C-22 4 -23 -10 -15 -15C-15 -8 -9 -7 -5 -3Z", "#2f8f83");
    shape(ctx, "M-9 7C-18 6 -21 -2 -18 -8C-15 -3 -10 -3 -5 0Z", "#f0a63a");
    blob(ctx, -1, 5, 13, 10, FEATHER);
    blob(ctx, -3, 5, 7, 5.6, "#f3dcc0", 2, 0.25 + lift * 0.3);
    shape(ctx, "M1 4C1 -8 2 -17 9 -18S17 -8 12 3Z", FEATHER);
    shape(ctx, "M3 -16C1 -21 5 -24 7 -20C8 -26 13 -24 12 -19C16 -21 17 -16 14 -14Z", COMB);
    shape(ctx, "M15 -13L23 -10L15 -7Z", "#f7b23b");
    blob(ctx, 14, -4, 2.4, 3.6, COMB);
    eyes(ctx, [[11, -11.5]], { closed: blink, chunky, size: 2.2, angry: alert });
  } else if (view === "back") {
    blob(ctx, 0, 4, 12.5, 11.5, FEATHER);
    blob(ctx, 0, -10, 8.5, 8.5, FEATHER);
    shape(ctx, "M-5 -16C-7 -22 -2 -24 0 -20C2 -24 7 -22 5 -16Z", COMB);
    shape(ctx, "M0 11C-13 8 -13 -6 -7 -10C-6 -4 -3 -4 0 -9C3 -4 6 -4 7 -10C13 -6 13 8 0 11Z", "#2f8f83");
    shape(ctx, "M0 11C-6 8 -6 0 0 -4C6 0 6 8 0 11Z", "#f0a63a");
  } else {
    blob(ctx, 0, 4, 12.5, 11.5, FEATHER);
    blob(ctx, -11.5, 5, 3.6, 7, "#f3dcc0", 2, 0.25 + lift * 0.3);
    blob(ctx, 11.5, 5, 3.6, 7, "#f3dcc0", 2, -0.25 - lift * 0.3);
    blob(ctx, 0, -9, 9, 9, FEATHER, 2);
    shape(ctx, "M-5 -15C-8 -21 -3 -24 -1 -20C0 -26 6 -24 4 -19C8 -20 8 -16 5 -15Z", COMB);
    blob(ctx, 0, -1, 2.6, 3.8, COMB);
    shape(ctx, "M-4 -8L0 -2.6L4 -8C2 -10 -2 -10 -4 -8Z", "#f7b23b");
    eyes(ctx, [[-5, -11], [5, -11]], { closed: blink, chunky, size: 2.2, angry: alert });
  }
  ctx.restore();
}

const HIDE = "#fffaf0";
const PATCH = "#8a5a3c";

function cow(ctx, { view, stride, lift, blink, alert, chunky }) {
  shadow(ctx, 0, 19, 17);
  ctx.save();
  if (view === "side") {
    feet(ctx, [[-12 + stride * 4, 18], [-6 - stride * 4, 18], [5 + stride * 4, 18], [10 - stride * 4, 18]], stride, PATCH, 3.4, 3.4);
    ctx.translate(0, -lift * 2);
    shape(ctx, "M-17 0C-22 3 -21 9 -20 12", null, 2.6);
    blob(ctx, -20, 13, 2, 3, PATCH);
    box(ctx, -18, -6, 31, 22, 10, HIDE);
    shape(ctx, "M-12 -5C-14 4 -5 6 -3 0C-2 -4 -4 -6 -6 -6Z", PATCH, 0);
    blob(ctx, 2, 10, 5, 3.6, PATCH, 0);
    shape(ctx, "M6 -17C2 -20 3 -26 6 -27C6 -23 9 -21 11 -19Z", "#f3dfae");
    blob(ctx, 2, -13, 5, 3, PATCH, 2, 0.4);
    blob(ctx, 11, -9, 10, 10, HIDE);
    shape(ctx, "M4 -15C7 -19 12 -19 13 -17C13 -11 9 -8 4 -8Z", PATCH, 0);
    blob(ctx, 18, -4, 5.6, 5, "#f6b3b0");
    blob(ctx, 20, -5.4, 1.1, 1.4, "#a2595d", 0);
    eyes(ctx, [[13, -11.5]], { closed: blink, chunky, size: 2.3, angry: alert });
    blob(ctx, 8, 3, 3, 3.4, "#f7c843");
  } else {
    feet(ctx, [[-8, 18], [8, 18]], stride, PATCH, 4.4, 3.6);
    ctx.translate(0, -lift * 2);
    blob(ctx, 0, 6, 14.5, 12, HIDE);
    shape(ctx, "M-13 2C-9 0 -5 4 -8 9C-11 11 -14 8 -13 2Z", PATCH, 0);
    shape(ctx, "M9 9C12 7 14 10 11 13C9 15 6 12 9 9Z", PATCH, 0);
    if (view === "back") shape(ctx, "M0 1C2 5 -1 8 1 13", null, 2.6);
    shape(ctx, "M-7 -15C-14 -15 -15 -23 -12 -25C-11 -20 -7 -20 -4 -18Z", "#f3dfae");
    shape(ctx, "M7 -15C14 -15 15 -23 12 -25C11 -20 7 -20 4 -18Z", "#f3dfae");
    blob(ctx, -14, -10, 5, 3, PATCH, 2, 0.25);
    blob(ctx, 14, -10, 5, 3, PATCH, 2, -0.25);
    blob(ctx, 0, -8, 12, 11, HIDE);
    if (view === "back") {
      shape(ctx, "M-9 -13C-3 -20 6 -18 6 -12C4 -6 -5 -5 -9 -13Z", PATCH, 0);
    } else {
      shape(ctx, "M1 -18C8 -19 12 -13 11 -7C7 -4 2 -8 1 -18Z", PATCH, 0);
      blob(ctx, 0, -2, 9, 6, "#f6b3b0");
      blob(ctx, -3.4, -3, 1.2, 1.7, "#a2595d", 0);
      blob(ctx, 3.4, -3, 1.2, 1.7, "#a2595d", 0);
      eyes(ctx, [[-5.4, -11], [5.4, -11]], { closed: blink, chunky, size: 2.3, angry: alert });
      blob(ctx, 0, 7, 3, 3.4, "#f7c843");
    }
  }
  ctx.restore();
}

const WOOL = "#c9c3cf";
const WOOL_DARK = "#8d8597";
const HORN = "#7d5a45";

function goat(ctx, { view, stride, lift, blink, alert, chunky }) {
  shadow(ctx, 0, 19, 15);
  ctx.save();
  if (view === "side") {
    feet(ctx, [[-11 + stride * 4, 18], [-6 - stride * 4, 18], [4 + stride * 4, 18], [8 - stride * 4, 18]], stride, WOOL_DARK, 3, 3.4);
    ctx.translate(0, -lift * 2.4);
    shape(ctx, "M-14 0C-20 -3 -20 -8 -17 -9C-16 -6 -13 -5 -11 -4Z", WOOL);
    box(ctx, -16, -5, 27, 20, 9, WOOL);
    shape(ctx, "M-12 12q3 4 6 0q3 4 6 0q3 4 6 0", null, 1.8, WOOL_DARK);
    shape(ctx, "M11 -17C8 -28 -7 -29 -11 -18C-5 -22 1 -19 4 -13Z", HORN);
    shape(ctx, "M4 -13C-3 -13 -5 -8 -3 -6C1 -6 5 -8 6 -11Z", WOOL_DARK);
    shape(ctx, "M4 -14C8 -20 15 -18 17 -12L21 -4C21 0 15 1 12 -1C5 0 1 -7 4 -14Z", WOOL);
    shape(ctx, "M12 -0.6C12 5 14 7 16 8C17 5 17 2 17 -0.4Z", "#f4f0f5");
    eyes(ctx, [[11.5, -11.5]], { closed: blink, chunky, size: 2.3, angry: alert });
    shape(ctx, "M16 -2.6q2 0.8 3.6 -0.6", null, 1.6);
  } else {
    feet(ctx, [[-7, 18], [7, 18]], stride, WOOL_DARK, 3.8, 3.6);
    ctx.translate(0, -lift * 2.4);
    blob(ctx, 0, 6, 12.5, 11.5, WOOL);
    shape(ctx, "M-7 10q3 4 5 0q3 4 5 0q3 4 5 0", null, 1.8, WOOL_DARK);
    if (view === "back") shape(ctx, "M-3 8C-5 2 -2 -1 0 -1S5 2 3 8Z", "#f4f0f5");
    shape(ctx, "M-3 -16C-6 -24 -14 -26 -18 -20C-13 -21 -11 -16 -9 -12Z", HORN);
    shape(ctx, "M3 -16C6 -24 14 -26 18 -20C13 -21 11 -16 9 -12Z", HORN);
    shape(ctx, "M-8 -11C-16 -12 -18 -6 -16 -4C-12 -4 -9 -6 -7 -8Z", WOOL_DARK);
    shape(ctx, "M8 -11C16 -12 18 -6 16 -4C12 -4 9 -6 7 -8Z", WOOL_DARK);
    if (view !== "back") shape(ctx, "M-4.5 0C-4 7 -1 10 0 11C1 10 4 7 4.5 0Z", "#f4f0f5");
    shape(ctx, "M-9 -12C-8 -21 8 -21 9 -12C9 -5 6 3 0 3S-9 -5 -9 -12Z", WOOL);
    if (view !== "back") {
      eyes(ctx, [[-4.6, -10.5], [4.6, -10.5]], { closed: blink, chunky, size: 2.3, angry: alert });
      shape(ctx, "M-2.4 -3.6L0 -1.6L2.4 -3.6Z", WOOL_DARK, 1.4);
    }
  }
  ctx.restore();
}

const GUARDS = { rooster, cow, goat };

export function drawGuard(ctx, type, pose) {
  GUARDS[type]?.(ctx, pose);
  if (!pose.alert) return;
  ctx.save();
  // The sign must stay readable when the side view is mirrored.
  if (pose.mirrored) ctx.scale(-1, 1);
  shape(ctx, "M13 -39h9q3 0 3 3v8q0 3 -3 3h-5l-5 4l1 -4q-3 0 -3 -3v-8q0 -3 3 -3Z", "#fffdf2");
  shape(ctx, "M17.5 -36v5", null, 3, "#d8403a");
  blob(ctx, 17.5, -27.8, 1.6, 1.6, "#d8403a", 0);
  ctx.restore();
}
