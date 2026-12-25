import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("check-demos.mjs", import.meta.url));
const GOOD = "---\ntitle: Lunch planner\nby: Thandi\ntrack: Everyday\n---\n\nPlans lunch.\n";

/** Runs the check on a folder holding these files. */
function check(files) {
  const root = mkdtempSync(join(tmpdir(), "demos-"));
  try {
    for (const [name, content] of Object.entries(files)) {
      mkdirSync(dirname(join(root, name)), { recursive: true });
      writeFileSync(join(root, name), content);
    }
    const run = spawnSync(process.execPath, [script, root], { encoding: "utf8" });
    return { ok: run.status === 0, said: run.stdout + run.stderr };
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}
const at = "2027-01-30-build-day/lunch-planner";

test("a complete demo passes", () => {
  const { ok, said } = check({ [`${at}/README.md`]: GOOD, [`${at}/index.html`]: "<h1>Lunch</h1>" });
  assert.ok(ok, said);
  assert.match(said, /1 demo checked/);
});

test("Windows line endings and quoted values are fine", () => {
  assert.ok(check({ [`${at}/README.md`]: GOOD.replace("Lunch planner", '"Lunch planner"').replaceAll("\n", "\r\n") }).ok);
});

for (const [name, files, expected] of [
  ["no README", { [`${at}/index.html`]: "" }, /add a README/],
  ["no maker", { [`${at}/README.md`]: GOOD.replace("by: Thandi\n", "") }, /needs a "by"/],
  ["an unknown track", { [`${at}/README.md`]: GOOD.replace("Everyday", "Fun") }, /"track" is one of/],
  ["a link that is not https", { [`${at}/README.md`]: GOOD.replace("track:", "link: javascript:alert(1)\ntrack:") }, /"link" must be/],
  ["a badly named event", { "January/lunch-planner/README.md": GOOD }, /an event folder is named/],
  ["a key in the code", { [`${at}/README.md`]: GOOD, [`${at}/src/app.js`]: `const key = "sk-ant-${"a1".repeat(20)}"` }, /app\.js looks like it holds an Anthropic key/],
  ["a .env file", { [`${at}/README.md`]: GOOD, [`${at}/.env.local`]: "A=1" }, /leave out \.env\.local/],
  ["node_modules", { [`${at}/README.md`]: GOOD, [`${at}/node_modules/a/index.js`]: "" }, /leave out node_modules/],
  ["a huge file", { [`${at}/README.md`]: GOOD, [`${at}/film.mp4`]: Buffer.alloc(6 * 1024 * 1024) }, /keep it under 5 MB/],
]) {
  test(`stops ${name}`, () => {
    const { ok, said } = check(files);
    assert.equal(ok, false);
    assert.match(said, expected);
  });
}
