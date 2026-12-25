// Checks every folder in demos/ before it is merged: the README has what it
// needs, nothing is too big, and no key was left in the code. It reads files
// only and never runs a demo. Run it with: node scripts/check-demos.mjs
import { existsSync, lstatSync, readFileSync, readdirSync } from "node:fs";
import { extname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = process.argv[2] ?? fileURLToPath(new URL("../demos", import.meta.url));
const MAX_FOLDER = 5 * 1024 * 1024;
const TRACKS = ["Delight", "Breakthrough", "Everyday"];
const SKIPPED = new Set(["node_modules", ".git", ".venv", "venv", "__pycache__", ".next"]);
const PICTURES = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif"]);
const SECRETS = [
  ["an Anthropic key", /sk-ant-[A-Za-z0-9_-]{16,}/],
  ["an API key", /\bsk-(?:proj-)?[A-Za-z0-9_-]{24,}/],
  ["a GitHub token", /\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,})/],
  ["an AWS key", /\bAKIA[0-9A-Z]{16}\b/],
  ["a Google key", /\bAIza[0-9A-Za-z_-]{35}/],
  ["a Slack token", /\bxox[abprs]-[A-Za-z0-9-]{10,}/],
  ["a private key", /-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----/],
];

const problems = [];
let demos = 0;
const say = (where, what) => problems.push(`${where}: ${what}`);
const folders = (dir) => readdirSync(dir, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name);

/** Every file under `dir`. Reports what should not be there instead of going into it. */
function* filesIn(dir, where) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    const info = lstatSync(path);
    if (SKIPPED.has(name)) say(where, `leave out ${name}`);
    else if (info.isSymbolicLink()) say(where, `${name} is a link to another file; add the file itself`);
    else if (info.isDirectory()) yield* filesIn(path, where);
    else yield { path, name, size: info.size };
  }
}

/** The lines between the two --- at the top of a README, as an object. */
function readHead(text) {
  const head = text.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/)?.[1];
  if (head === undefined) return null;
  return Object.fromEntries(
    head.split(/\r?\n/).flatMap((line) => {
      const [, key, value] = line.match(/^(\w+):\s*(.*?)\s*$/) ?? [];
      return key ? [[key, value.replace(/^(["'])(.*)\1$/, "$2")]] : [];
    }),
  );
}

for (const event of existsSync(root) ? folders(root) : []) {
  if (!/^\d{4}-\d{2}-\d{2}-[a-z0-9-]+$/.test(event)) say(event, "an event folder is named like 2026-09-12-claude-fable-build-day");
  for (const demo of folders(join(root, event))) {
    demos += 1;
    const dir = join(root, event, demo);
    const where = `${event}/${demo}`;
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(demo)) say(where, "use lower case letters, numbers and hyphens for the folder name");

    const readme = join(dir, "README.md");
    if (!existsSync(readme)) say(where, "add a README.md");
    else {
      const head = readHead(readFileSync(readme, "utf8"));
      if (!head) say(where, "README.md must start with title, by and track between two --- lines");
      else {
        for (const field of ["title", "by"]) if (!head[field]) say(where, `README.md needs a "${field}" line at the top`);
        if (!TRACKS.includes(head.track)) say(where, `"track" is one of ${TRACKS.join(", ")}`);
        if (head.link !== undefined && !/^https:\/\/\S+$/.test(head.link)) say(where, '"link" must be a full https:// address, or left out');
      }
    }

    let total = 0;
    for (const { path, name, size } of filesIn(dir, where)) {
      total += size;
      const file = relative(dir, path);
      if (/^\.env(\.|$)/.test(name) && !/\.(example|sample)$/.test(name)) say(where, `leave out ${file}, it usually holds keys`);
      if (size > MAX_FOLDER || PICTURES.has(extname(name).toLowerCase())) continue;
      const text = readFileSync(path, "latin1");
      for (const [what, pattern] of SECRETS) {
        if (pattern.test(text)) {
          say(where, `${file} looks like it holds ${what}. Take it out, and delete that key where you made it`);
          break;
        }
      }
    }
    if (total > MAX_FOLDER) say(where, `the folder is ${(total / 1024 / 1024).toFixed(1)} MB; keep it under 5 MB`);
  }
}

if (problems.length) {
  console.error(`${problems.length} thing${problems.length === 1 ? "" : "s"} to fix:\n${problems.map((p) => `- ${p}`).join("\n")}`);
  process.exit(1);
}
console.log(`${demos} demo${demos === 1 ? "" : "s"} checked, all good.`);
