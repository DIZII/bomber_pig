import test from "node:test";
import assert from "node:assert/strict";
import { directionFromOffset, isGameKeyEvent } from "../src/input.js";

test("keys typed into form fields stay out of the game", () => {
  assert.equal(isGameKeyEvent({ target: { tagName: "INPUT" } }), false);
  assert.equal(isGameKeyEvent({ target: { tagName: "SELECT" } }), false);
  assert.equal(isGameKeyEvent({ target: { tagName: "CANVAS" } }), true);
  assert.equal(isGameKeyEvent({ target: { tagName: "BODY" } }), true);
});

test("browser shortcuts are not treated as movement", () => {
  assert.equal(isGameKeyEvent({ ctrlKey: true, target: { tagName: "BODY" } }), false);
  assert.equal(isGameKeyEvent({ metaKey: true, target: { tagName: "BODY" } }), false);
});

test("a thumb on the d-pad picks the dominant axis", () => {
  assert.equal(directionFromOffset(40, 10), "right");
  assert.equal(directionFromOffset(-40, 10), "left");
  assert.equal(directionFromOffset(5, -30), "up");
  assert.equal(directionFromOffset(-5, 30), "down");
  assert.equal(directionFromOffset(4, 4), null);
});
