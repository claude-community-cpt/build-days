import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("../.claude/skills/add-demo/check-demos.mjs", import.meta.url));
const GOOD = "---\ntitle: Lunch planner\nby: Thandi\ntrack: Everyday\n---\n\nIt plans lunch around the load-shedding schedule so I never cook in the dark.\n";

/** Runs the check on a folder holding these files. `args` replaces the usual argument, which is the folder. */
function check(files, args = (root) => [root]) {
  const root = mkdtempSync(join(tmpdir(), "demos-"));
  try {
    for (const [name, content] of Object.entries(files)) {
      mkdirSync(dirname(join(root, name)), { recursive: true });
      writeFileSync(join(root, name), content);
    }
    const run = spawnSync(process.execPath, [script, ...args(root)], { encoding: "utf8" });
    return { ok: run.status === 0, said: run.stdout + run.stderr };
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}
const at = "2027-01-30-build-day/lunch-planner";
const base = { [`${at}/README.md`]: GOOD, [`${at}/screenshot.png`]: "picture" };

test("a complete demo passes", () => {
  const { ok, said } = check({ ...base, [`${at}/index.html`]: "<h1>Lunch</h1>" });
  assert.ok(ok, said);
  assert.match(said, /1 demo checked/);
  assert.match(said, /Nothing stood out/);
});

test("Windows line endings and quoted values are fine", () => {
  assert.ok(check({ ...base, [`${at}/README.md`]: GOOD.replace("Lunch planner", '"Lunch planner"').replaceAll("\n", "\r\n") }).ok);
});

for (const [name, files, expected] of [
  ["no README", { [`${at}/index.html`]: "" }, /add a README/],
  ["no maker", { [`${at}/README.md`]: GOOD.replace("by: Thandi\n", "") }, /needs a "by"/],
  ["an unknown track", { [`${at}/README.md`]: GOOD.replace("Everyday", "Fun") }, /"track" is one of/],
  ["a link that is not https", { [`${at}/README.md`]: GOOD.replace("track:", "link: javascript:alert(1)\ntrack:") }, /"link" must be/],
  ["a badly named event", { "January/lunch-planner/README.md": GOOD }, /an event folder is named/],
  ["a key in the code", { ...base, [`${at}/src/app.js`]: `const key = "sk-ant-${"a1".repeat(20)}"` }, /app\.js looks like it holds an Anthropic key/],
  ["a .env file", { ...base, [`${at}/.env.local`]: "A=1" }, /leave out \.env\.local/],
  ["node_modules", { ...base, [`${at}/node_modules/a/index.js`]: "" }, /leave out node_modules/],
  ["no screenshot", { [`${at}/README.md`]: GOOD }, /add a picture of it working/],
  ["no idea in words", { ...base, [`${at}/README.md`]: GOOD.replace(/It plans.*/, "![Screenshot](screenshot.png)") }, /explain the idea in your own words/],
  ["a program", { ...base, [`${at}/setup.exe`]: "MZ" }, /leave out setup\.exe/],
  ["an archive", { ...base, [`${at}/more.zip`]: "PK" }, /leave out more\.zip/],
  ["marks that disguise code", { ...base, [`${at}/app.js`]: "let a = 1; // \u202E } evil" }, /app\.js has invisible marks/],
  ["a huge file", { ...base, [`${at}/film.mp4`]: Buffer.alloc(6 * 1024 * 1024) }, /keep it under 5 MB/],
]) {
  test(`stops ${name}`, () => {
    const { ok, said } = check(files);
    assert.equal(ok, false);
    assert.match(said, expected);
  });
}

for (const [what, code, expected] of [
  ["a script from another site", '<script src="https://cdn.example.com/a.js"></script>', /loads code from another site/],
  ["a network call", "<script>fetch('/x')</script>", /talks to the internet/],
  ["text run as code", "<script>eval(atob('YQ=='))</script>", /turns text into code/],
  ["a password box", '<input type="password">', /asks for a password/],
  ["a redirect", "<script>location.href = 'https://example.com'</script>", /sends people to another page/],
]) {
  test(`points out ${what} without stopping it`, () => {
    const { ok, said } = check({ ...base, [`${at}/index.html`]: code });
    assert.ok(ok, said);
    assert.match(said, expected);
  });
}

const LOCK = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'">`;
test("one unzipped demo can be checked alone, and says when its page is locked", () => {
  const alone = (page) => check({ "README.md": GOOD, "screenshot.png": "picture", "index.html": page }, (root) => ["--one", root]);
  assert.match(alone(`${LOCK}<script>1</script>`).said, /index\.html is locked/);
  assert.doesNotMatch(alone(`<script>1</script>${LOCK}`).said, /is locked/);
  assert.equal(check({ "index.html": "" }, (root) => ["--one", root]).ok, false);
});

/** A repository like GitHub's checkout of a pull request, with the skill in it, that adds one demo. */
function pullRequest(env) {
  const root = mkdtempSync(join(tmpdir(), "pull-"));
  const git = (...args) => spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], { cwd: root });
  const add = (files) => {
    for (const [name, content] of Object.entries(files)) {
      mkdirSync(dirname(join(root, name)), { recursive: true });
      writeFileSync(join(root, name), content);
    }
    git("add", "-A");
    git("commit", "-qm", "x");
  };
  try {
    git("init", "-q");
    // Already on main and broken, which is not this pull request's fault.
    add({ ".claude/skills/add-demo/check-demos.mjs": readFileSync(script), "demos/2026-01-01-old/old/README.md": "nothing" });
    add(Object.fromEntries(Object.entries(base).map(([name, content]) => [`demos/${name}`, content])));
    const run = spawnSync(process.execPath, [join(root, ".claude/skills/add-demo/check-demos.mjs"), "--changed"], {
      encoding: "utf8",
      env: { ...process.env, GITHUB_STEP_SUMMARY: "", ...env },
    });
    return { ok: run.status === 0, said: run.stdout + run.stderr };
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}
const statement = readFileSync(script, "utf8").match(/STATEMENT = "(.*)"/)[1];

test("a pull request from a visitor needs the safety statement, ticked", () => {
  assert.match(pullRequest({ FROM_FORK: "true", PR_BODY: "Hi" }).said, /add this line to the description/);
  assert.equal(pullRequest({ FROM_FORK: "true", PR_BODY: `- [ ] ${statement}` }).ok, false);
  const good = pullRequest({ FROM_FORK: "true", PR_BODY: `Hi\r\n- [x] ${statement}\r\n` });
  assert.ok(good.ok, good.said);
  assert.match(good.said, /1 demo checked/);
});

test("a host's pull request does not", () => {
  assert.ok(pullRequest({ FROM_FORK: "false", PR_BODY: "" }).ok);
});

test("the skill and the pull request template use the same statement as the check", () => {
  for (const file of ["../.claude/skills/add-demo/SKILL.md", "../.github/PULL_REQUEST_TEMPLATE.md"]) {
    assert.ok(readFileSync(new URL(file, import.meta.url), "utf8").includes(statement), file);
  }
});
