export const KEY_DIRECTIONS = Object.freeze({
  ArrowUp: "up", KeyW: "up",
  ArrowDown: "down", KeyS: "down",
  ArrowLeft: "left", KeyA: "left",
  ArrowRight: "right", KeyD: "right",
});

const FORM_FIELDS = new Set(["INPUT", "SELECT", "TEXTAREA"]);

/** Keys typed into a form field or used as a browser shortcut do not belong to the game. */
export function isGameKeyEvent(event) {
  if (event.ctrlKey || event.metaKey || event.altKey) return false;
  return !FORM_FIELDS.has(event.target?.tagName) && !event.target?.isContentEditable;
}

/** Turns a touch offset from the d-pad centre into a direction, or null inside the dead zone. */
export function directionFromOffset(x, y, deadZone = 12) {
  if (Math.hypot(x, y) < deadZone) return null;
  if (Math.abs(x) > Math.abs(y)) return x > 0 ? "right" : "left";
  return y > 0 ? "down" : "up";
}
