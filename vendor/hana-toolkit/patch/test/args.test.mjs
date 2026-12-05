import assert from "node:assert/strict";
import test from "node:test";
import { parseArgs } from "../args.mjs";

test("parses value flags, equals syntax and declared booleans", () => {
  assert.deepEqual(
    parseArgs(["--app", "a", "--version=3", "--remove", "--home", "h"], {
      booleans: ["remove"],
    }),
    { app: "a", version: "3", remove: true, home: "h" },
  );
});

test("treats an unset value as a boolean flag without consuming the next option", () => {
  assert.deepEqual(parseArgs(["--quiet", "--app", "a"]), {
    quiet: true,
    app: "a",
  });
});
