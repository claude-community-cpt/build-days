// Checks demos before a host merges or opens them: the README and screenshot
// are there, nothing is too big, no key was left in, and nothing hides what it
// does. It also lists what a host should look at. It reads files only and never
// runs a demo.
//
//   node check-demos.mjs                  every folder in demos/
//   node check-demos.mjs --one <folder>   one demo, such as an unzipped one
//   node check-demos.mjs --changed        only what a pull request changed, and
//                                         its safety statement (used by GitHub)
import { execFileSync } from "node:child_process";
import { appendFileSync, existsSync, lstatSync, readFileSync, readdirSync } from "node:fs";
import { basename, extname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const args = process.argv.slice(2);
const one = args[0] === "--one" ? resolve(args[1] ?? ".") : null;
const onlyChanged = args.includes("--changed");
const root = !one && args[0] && !args[0].startsWith("--") ? args[0] : fileURLToPath(new URL("../../../demos", import.meta.url));

/** What a maker ticks in the pull request. SKILL.md and the pull request template use the same words. */
const STATEMENT = "As far as I know, this demo has no harmful or hidden code and is safe to open and run.";
const MAX_FOLDER = 5 * 1024 * 1024;
const TRACKS = ["Delight", "Breakthrough", "Everyday"];
const SKIPPED = new Set(["node_modules", ".git", ".venv", "venv", "__pycache__", ".next"]);
const PICTURES = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif"]);
const SCREENSHOT = /^screenshot\.(jpe?g|png|webp)$/;
/** Programs and archives: nobody can read what is inside. */
const CLOSED = /\.(exe|dll|msi|scr|com|dmg|pkg|app|deb|rpm|apk|jar|vbs|lnk|zip|rar|7z|tar|t?gz|iso)$/i;
const SECRETS = [
  ["an Anthropic key", /sk-ant-[A-Za-z0-9_-]{16,}/],
  ["an API key", /\bsk-(?:proj-)?[A-Za-z0-9_-]{24,}/],
  ["a GitHub token", /\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,})/],
  ["an AWS key", /\bAKIA[0-9A-Z]{16}\b/],
  ["a Google key", /\bAIza[0-9A-Za-z_-]{35}/],
  ["a Slack token", /\bxox[abprs]-[A-Za-z0-9-]{10,}/],
  ["a private key", /-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----/],
];
/** Not wrong by themselves, but a host should know why they are there. */
const WORTH_A_LOOK = [
  ["loads code from another site", /<script[^>]+src=["']?(?:https?:)?\/\/|\bfrom\s+["']https?:|import\(\s*["']https?:|importScripts\(/i],
  ["talks to the internet", /\bfetch\(|XMLHttpRequest|new WebSocket|new EventSource|sendBeacon|RTCPeerConnection|\baxios\b|\brequests\.(?:get|post|put)\(|\burllib\b|\bhttpx\b/],
  ["turns text into code", /\beval\(|new Function\(|\bexec\(|\batob\(|setTimeout\(\s*["'`]/],
  ["starts other programs", /child_process|\bsubprocess\b|os\.system\(|\bpowershell\b|\b(?:curl|wget)\b[^\n]*\|\s*(?:ba|z)?sh\b|Invoke-Expression|\biex\b/i],
  ["deletes files", /\brm -\w*[rf]|\brmSync\(|\bunlinkSync?\(|shutil\.rmtree|os\.remove\(|Remove-Item/],
  ["asks for a password or card", /type=["']?password|autocomplete=["']?cc-/i],
  ["uses the camera, microphone, location or clipboard", /getUserMedia|getDisplayMedia|geolocation|clipboard\.read/],
  ["sends people to another page", /\blocation(?:\.href)?\s*=[^=]|location\.(?:assign|replace)\(|window\.open\(|http-equiv=["']?refresh/i],
  ["runs something when it is installed", /"(?:pre|post)?install"\s*:|"prepare"\s*:/],
  ["has code squeezed into very long lines", /^.{5000,}$/m],
  ["has letters written as codes", /(?:\\x[0-9a-f]{2}){20,}|(?:\\u[0-9a-f]{4}){20,}|fromCharCode\((?:\s*\d+\s*,){10,}/i],
];
/** Marks that make code read differently from what it does. */
const HIDDEN = /[\u202A-\u202E\u2066-\u2069]/;
/** A first line in the page that makes the browser refuse to contact anything. */
const LOCK = /<meta[^>]+Content-Security-Policy[^>]+default-src 'none'/i;

const problems = [];
const notes = [];
let demos = 0;
const say = (where, what) => problems.push(`${where}: ${what}`);
const folders = (dir) => readdirSync(dir, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name);

/** Every file under `dir`. Reports what should not be there instead of going into it. */
function* filesIn(dir, where) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    const info = lstatSync(path);
    if (name === ".DS_Store" || name === "__MACOSX") continue;
    if (SKIPPED.has(name)) say(where, `leave out ${name}`);
    else if (info.isSymbolicLink()) say(where, `${name} is a link to another file; add the file itself`);
    else if (info.isDirectory()) yield* filesIn(path, where);
    else yield { path, name, size: info.size };
  }
}

/** The lines between the two --- at the top of a README as an object, and the text after them. */
function readReadme(text) {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)([\s\S]*)$/);
  if (!match) return null;
  const head = Object.fromEntries(
    match[1].split(/\r?\n/).flatMap((line) => {
      const [, key, value] = line.match(/^(\w+):\s*(.*?)\s*$/) ?? [];
      return key ? [[key, value.replace(/^(["'])(.*)\1$/, "$2")]] : [];
    }),
  );
  return { head, idea: match[2].trim().split(/\r?\n\s*\r?\n/)[0] };
}

function checkReadme(dir, where) {
  const readme = join(dir, "README.md");
  if (!existsSync(readme)) return say(where, "add a README.md");
  const page = readReadme(readFileSync(readme, "utf8"));
  if (!page) return say(where, "README.md must start with title, by and track between two --- lines");
  const { head, idea } = page;
  for (const field of ["title", "by"]) if (!head[field]) say(where, `README.md needs a "${field}" line at the top`);
  if (!TRACKS.includes(head.track)) say(where, `"track" is one of ${TRACKS.join(", ")}`);
  if (head.link !== undefined && !/^https:\/\/\S+$/.test(head.link)) say(where, '"link" must be a full https:// address, or left out');
  if (idea.length < 40 || /^[#!<[>|`-]/.test(idea)) say(where, "after the top lines, explain the idea in your own words, in a sentence or two");
}

function checkFiles(dir, where) {
  const seen = new Map();
  let total = 0;
  for (const { path, name, size } of filesIn(dir, where)) {
    total += size;
    const file = relative(dir, path);
    if (/^\.env(\.|$)/.test(name) && !/\.(example|sample)$/.test(name)) say(where, `leave out ${file}, it usually holds keys`);
    if (CLOSED.test(name)) say(where, `leave out ${file}; nobody can see what is inside it`);
    if (size > MAX_FOLDER || PICTURES.has(extname(name).toLowerCase())) continue;
    const text = readFileSync(path, "utf8");
    const secret = SECRETS.find(([, pattern]) => pattern.test(text));
    if (secret) say(where, `${file} looks like it holds ${secret[0]}. Take it out, and delete that key where you made it`);
    if (text.includes("\0") || /\.md$/i.test(name)) continue;
    if (HIDDEN.test(text)) say(where, `${file} has invisible marks that change how the code reads. Take them out`);
    for (const [what, pattern] of WORTH_A_LOOK) if (pattern.test(text)) seen.set(what, [...(seen.get(what) ?? []), file]);
    if (/\.html?$/i.test(name)) {
      const lock = text.search(LOCK);
      const script = text.search(/<script/i);
      if (lock >= 0 && (script < 0 || lock < script)) notes.push(`${where}: ${file} is locked, so the browser won't let it load or send anything`);
    }
  }
  if (total > MAX_FOLDER) say(where, `the folder is ${(total / 1024 / 1024).toFixed(1)} MB; keep it under 5 MB`);
  for (const [what, files] of seen) notes.push(`${where}: ${what} (${files.join(", ")})`);
}

function checkDemo(dir, where) {
  demos += 1;
  checkReadme(dir, where);
  if (!readdirSync(dir).some((name) => SCREENSHOT.test(name))) say(where, "add a picture of it working, called screenshot.jpg, .png or .webp");
  checkFiles(dir, where);
}

/** The demos a pull request touches, as event/demo. GitHub checks out the merge, so its first parent is main. */
function changedDemos() {
  const files = execFileSync("git", ["diff", "--name-only", "-z", "HEAD^1", "HEAD"], { cwd: root, encoding: "utf8" }).split("\0").filter(Boolean);
  const outside = files.filter((file) => !/^demos\/[^/]+\/[^/]+\//.test(file));
  if (outside.length && outside.length < files.length) notes.push(`pull request: also changes files that are not part of a demo (${outside.join(", ")})`);
  return new Set(files.flatMap((file) => file.match(/^demos\/([^/]+\/[^/]+)\//)?.[1] ?? []));
}

if (one) {
  if (!existsSync(one)) say(one, "there is no such folder");
  else checkDemo(one, basename(one));
} else {
  const changed = onlyChanged ? changedDemos() : null;
  for (const event of existsSync(root) ? folders(root) : []) {
    const mine = folders(join(root, event)).filter((demo) => !changed || changed.has(`${event}/${demo}`));
    if (mine.length && !/^\d{4}-\d{2}-\d{2}-[a-z0-9-]+$/.test(event)) say(event, "an event folder is named like 2026-09-12-claude-fable-build-day");
    for (const demo of mine) {
      const where = `${event}/${demo}`;
      if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(demo)) say(where, "use lower case letters, numbers and hyphens for the folder name");
      checkDemo(join(root, event, demo), where);
    }
  }
  // Hosts, who can push here, are not asked for the statement.
  if (changed && demos && process.env.FROM_FORK === "true") {
    const ticked = (process.env.PR_BODY ?? "").split(/\r?\n/).some((line) => /^\s*[-*] \[x\] /i.test(line) && line.includes(STATEMENT));
    if (!ticked) say("pull request", `add this line to the description, ticked: "- [x] ${STATEMENT}"`);
  }
}

const lines = [];
const list = (items) => items.map((item) => `- ${item}`).join("\n");
if (problems.length) lines.push(`${problems.length} thing${problems.length === 1 ? "" : "s"} to fix:\n${list(problems)}`);
else lines.push(`${demos} demo${demos === 1 ? "" : "s"} checked, nothing to fix.`);
if (notes.length) lines.push(`For the host to look at:\n${list(notes)}`);
else if (demos) lines.push("Nothing stood out for the host to look at. This can miss things, so still read the code before you run it.");
const report = lines.join("\n\n");
(problems.length ? console.error : console.log)(report);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${report}\n`);
process.exit(problems.length ? 1 : 0);
