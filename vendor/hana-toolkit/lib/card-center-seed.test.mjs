import assert from "node:assert/strict";
import test from "node:test";
import {
  cardCenterSeedId,
  nativeStackOffset,
  nativeStackSeed,
} from "./card-center-seed.mjs";

test("card center seeds follow the host card ids", () => {
  assert.equal(
    cardCenterSeedId({ definitionId: "builtin:parallel-chat" }),
    "parallel-chat",
  );
  assert.equal(
    cardCenterSeedId({
      pluginId: "demo",
      pluginCardId: "tool",
      definitionId: "plugin:demo:card:tool",
    }),
    "plugin:demo:card:tool",
  );
  assert.equal(
    cardCenterSeedId({
      pluginId: "demo",
      pluginSurface: "page",
      surface: "page",
    }),
    "plugin:demo:page",
  );
  assert.equal(
    cardCenterSeedId({
      pluginId: "demo",
      pluginSurface: "widget",
      surface: "card",
    }),
    "plugin:demo:widget",
  );
});

test("plugin surface falls back to widget when the host omits the raw surface", () => {
  assert.equal(
    cardCenterSeedId({ pluginId: "demo", surface: "card" }),
    "plugin:demo:widget",
  );
  assert.equal(
    cardCenterSeedId({ pluginId: "demo", surface: "page" }),
    "plugin:demo:page",
  );
});

test("rest offsets stay crisp and hover restores native rotation", () => {
  const key = "plugin:demo:card:tool2";
  assert.equal(nativeStackSeed(key, "r"), nativeStackSeed(key, "r"));
  const rest = nativeStackOffset(key, 1, 3);
  assert.equal(rest.rotate, 0);
  assert.equal(Number.isInteger(rest.x), true);
  assert.equal(Number.isInteger(rest.y), true);
  const hovered = nativeStackOffset(key, 1, 3, { hovered: true });
  assert.notEqual(hovered.rotate, 0);
  assert.notEqual(hovered.rotate, rest.rotate);
});

test("crispRest can be disabled to read the native rest angle", () => {
  const nativeRest = nativeStackOffset("plugin:demo:card:tool2", 1, 3, {
    crispRest: false,
  });
  assert.notEqual(nativeRest.rotate, 0);
});
