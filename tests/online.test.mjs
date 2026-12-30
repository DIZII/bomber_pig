import test from "node:test";
import assert from "node:assert/strict";
import { createOnlineBoard } from "../src/online.js";

const reply = (body, ok = true) => async () => ({ ok, json: async () => body });

test("without an address nothing is sent", async () => {
  let calls = 0;
  const board = createOnlineBoard({ url: "", player: "", request: async () => { calls += 1; } });
  assert.equal(board.enabled, false);
  assert.equal(await board.top("first-pasture"), null);
  assert.equal(await board.save({ run: board.openRun("first-pasture") }), null);
  assert.equal(calls, 0);
});

test("a silent or broken server never throws", async () => {
  for (const request of [async () => { throw new Error("offline"); }, reply({}, false), reply("nonsense")]) {
    const board = createOnlineBoard({ url: "https://board.test", player: "p", request });
    assert.equal(await board.top("first-pasture"), null);
    assert.equal(await board.openRun("first-pasture"), null);
    assert.equal(await board.save({ run: Promise.resolve("id") }), null);
  }
});
