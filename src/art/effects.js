import { blob, box, shape } from "./shapes.js";

const MAX_PARTICLES = 220;
const between = (from, to) => from + Math.random() * (to - from);

function paintSmooth(ctx, { kind, x, y, angle, size, color }, left) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalAlpha = Math.min(1, left * 2);
  if (kind === "straw") box(ctx, -size / 2, -1.4, size, 2.8, 1.4, color, 0);
  if (kind === "puff") blob(ctx, 0, 0, size * (1.3 - left * 0.6), size * (1.3 - left * 0.6), color, 0);
  if (kind === "star") {
    ctx.scale(size / 6, size / 6);
    shape(ctx, "M0 -6L1.8 -1.8L6 0L1.8 1.8L0 6L-1.8 1.8L-6 0L-1.8 -1.8Z", color, 1);
  }
  ctx.restore();
}

/** Short-lived decoration in field pixels. It never influences the game itself. */
export function createEffects({ calm = false } = {}) {
  let particles = [];
  let shake = 0;

  const add = (particle) => {
    if (particles.length < MAX_PARTICLES) particles.push({ spin: 0, angle: 0, gravity: 0, ...particle, age: 0 });
  };

  return {
    clear() {
      particles = [];
      shake = 0;
    },
    straw(x, y) {
      for (let index = 0; index < 9; index += 1) {
        add({
          kind: "straw", x, y, vx: between(-110, 110), vy: between(-170, -40), gravity: 420,
          angle: between(0, 6), spin: between(-9, 9), life: between(0.45, 0.75), size: between(7, 12),
          color: Math.random() < 0.5 ? "#ffd66b" : "#e3a63c",
        });
      }
    },
    smoke(x, y) {
      add({ kind: "puff", x: x + between(-6, 6), y: y + between(-6, 6), vx: between(-14, 14), vy: -34, life: 0.6, size: between(7, 11), color: "#fff4dc" });
    },
    dust(x, y) {
      add({ kind: "puff", x, y, vx: between(-10, 10), vy: -12, life: 0.32, size: 3.6, color: "#fffbe8" });
    },
    sparkle(x, y, color = "#ffd34f") {
      for (let index = 0; index < 10; index += 1) {
        const angle = (index / 10) * Math.PI * 2;
        add({ kind: "star", x, y, vx: Math.cos(angle) * 90, vy: Math.sin(angle) * 90 - 20, gravity: 60, life: 0.55, size: between(4, 7), spin: 5, color });
      }
    },
    /** A scared guard drops out of the chase in a cloud of dust. */
    poof(x, y) {
      for (let index = 0; index < 8; index += 1) {
        add({ kind: "puff", x, y, vx: between(-60, 60), vy: between(-70, 20), life: between(0.4, 0.7), size: between(8, 13), color: "#ffffff" });
      }
      this.sparkle(x, y - 8, "#ffe38a");
    },
    label(x, y, text) {
      add({ kind: "text", x, y, vx: 0, vy: -38, life: 0.9, text });
    },
    bump(strength) {
      if (!calm) shake = Math.max(shake, strength);
    },
    update(delta) {
      shake = Math.max(0, shake - delta * 16);
      for (const particle of particles) {
        particle.age += delta;
        particle.x += particle.vx * delta;
        particle.y += particle.vy * delta;
        particle.vy += particle.gravity * delta;
        particle.angle += particle.spin * delta;
      }
      particles = particles.filter((particle) => particle.age < particle.life);
    },
    offset(time) {
      return { x: Math.sin(time * 71) * shake, y: Math.cos(time * 57) * shake };
    },
    /** Everything but the labels; a style may bring its own way to paint a particle. */
    draw(ctx, paint = paintSmooth) {
      for (const particle of particles) {
        if (particle.kind !== "text") paint(ctx, particle, 1 - particle.age / particle.life);
      }
    },
    /** Labels come last and in full resolution: small letters need it. */
    drawLabels(ctx, font) {
      ctx.save();
      ctx.font = font;
      ctx.textAlign = "center";
      ctx.lineJoin = "round";
      ctx.lineWidth = 4;
      ctx.strokeStyle = "#4a2f2b";
      ctx.fillStyle = "#fff3b0";
      for (const { kind, x, y, text, age, life } of particles) {
        if (kind !== "text") continue;
        ctx.globalAlpha = Math.min(1, (1 - age / life) * 2);
        ctx.strokeText(text, x, y);
        ctx.fillText(text, x, y);
      }
      ctx.restore();
    },
  };
}
