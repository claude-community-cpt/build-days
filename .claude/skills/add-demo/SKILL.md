---
name: add-demo
description: Add what someone built at a Claude Cape Town build day or workshop to the community's build-days repository, by opening a pull request for them. Use when they say "add my demo", "submit my demo", "share what I built" or "put my project in the build day repo".
---

# Add a demo to the build-days repository

You are helping someone share what they built at a Claude Cape Town event. You
do the GitHub work. They answer a few short questions and approve the result.
Many people at these events are new to git, so use plain words and ask one
thing at a time.

A demo is one folder in https://github.com/claude-community-cpt/build-days:

```
demos/<event>/<demo>/
  README.md        what it is, who made it, how to run it (required)
  screenshot.jpg   one picture of it working (.jpg, .png or .webp)
  ...              the code, if they want to include it
```

Add only that folder. Never edit another file or another person's demo, so
that many people can open pull requests on the same day without conflicts.

## 1. Look before you ask

Work out what you can from the folder you are in and this conversation: what
the project does, what it is written in and how to start it. If this folder is
not the project, ask where it is.

Then ask only for what is missing:

1. The demo's name.
2. The name to show with it. It will be public, so a first name or a GitHub
   handle is fine.
3. Which event it was made at. Read https://claudecapetown.com/llms.txt, which
   lists the events, and suggest the most recent one that has started. `<event>`
   is the last part of that event's address, for example
   `2026-09-12-claude-fable-build-day`.
4. Which track it fits: `Delight` (surprising, beautiful or fun),
   `Breakthrough` (not possible before) or `Everyday` (solves a real problem).
   Suggest one.
5. Whether to include the code, or only a link to where it lives.

`<demo>` is the name in lower case with hyphens.

## 2. Check that GitHub is ready

Run `gh auth status`.

- **`gh` is not installed:** offer to install it, following
  https://cli.github.com.
- **Not signed in:** ask them to run `gh auth login` in another terminal window
  and to choose GitHub.com, HTTPS and "Login with a web browser".
- **No GitHub account, or they would rather not:** stop here. Write the
  README text for them and suggest they give it to one of the hosts.

## 3. Make the folder

Fork and clone into a new temporary folder, never inside their project:

```bash
gh repo fork claude-community-cpt/build-days --clone --default-branch-only
cd build-days
git fetch upstream
git switch -c demo/<demo> upstream/main
```

If they can push to `claude-community-cpt/build-days` themselves, clone it and
branch from `main` instead. If the fork already exists, clone it and add
`upstream` if it is missing.

Write `README.md` in this shape:

```markdown
---
title: Load-shedding lunch planner
by: Thandi
track: Everyday
link: https://example.com
---

One or two sentences on what it does and who it is for.

![Screenshot](screenshot.jpg)

## How Claude helped

Two or three sentences. What surprised you?

## Run it

The exact commands, or "Open `index.html` in a browser."
```

`link` is optional; leave the line out if there is none. Use their words where
you can. Do not invent features, results or quotes.

For the screenshot, ask for one or take one if you have the tools. Leave out
the picture line if there is no picture.

If the code is going in, copy only what is needed to run it. Leave out
`node_modules`, build output, `.git`, `.env` files, large data and anything
private. The whole folder must stay under 5 MB.

## 4. Check for secrets

The repository is public and a build day project often has an API key in it.
Read every file you copied. Look for keys, tokens, passwords, email addresses,
phone numbers and other people's data. Replace a key with an environment
variable and say so in "Run it".

If you find a real key, tell them to delete it in the Claude Console (or
wherever it came from), even though it is not being published.

Then run the repository's own check, if Node.js is installed:

```bash
node scripts/check-demos.mjs
```

The same check runs on the pull request. Fix what it reports.

## 5. Show them, then open the pull request

Show the finished README and the list of files. Say plainly that the pull
request is public and will carry their GitHub name. Wait for a clear yes.

```bash
git add demos/<event>/<demo>
git commit -m "Add demo: <title>"
git push -u origin demo/<demo>
gh pr create --repo claude-community-cpt/build-days --base main \
  --title "Add demo: <title>" --body "<what it is, in one or two sentences>"
```

Give them the pull request link. Tell them a host will look at it and merge
it, and that they can ask you for changes until then.
