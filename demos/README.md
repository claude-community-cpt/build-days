# Demos

What people built at Claude Cape Town build days and workshops. One folder per
event, one folder per demo.

## Add yours

In Claude Code, in your project's folder:

```
/plugin install build-day --marketplace claude-community-cpt/build-days
/build-day:add-demo
```

Claude asks about your idea, takes a screenshot, checks that the code is safe and
holds no keys, and helps you share it in whichever way suits you:

- **Here**, with a pull request it opens for you. You need a free GitHub account.
- **On your own GitHub Pages**, so anyone can open it, with a card here too.
- **As a zip for our Discord**, if you don't use GitHub.

Merged demos get a place at [claudecapetown.com/demos](https://claudecapetown.com/demos/).
If you have cloned this repository, `/add-demo` works without installing anything.

You can also do it by hand: copy the layout of
[Clawd's Fable](2026-09-12-claude-fable-build-day/clawds-fable/README.md) into
`demos/<event>/<your-demo>/` and open a pull request. `<event>` is the last part
of the event's address on [claudecapetown.com/events](https://claudecapetown.com/events/).
You need a `README.md` that explains the idea in your own words, a picture of it
working called `screenshot.jpg` (or `.png`, `.webp`), and the safety line ticked
in the pull request.

- Everything here is public. Leave out keys, private data and anything you
  would not post online. Any name you like is fine.
- Keep a demo under 5 MB, without `node_modules` or build output.
- Your demo stays yours. By sending it you agree that we may show it here and
  on claudecapetown.com. Ask a host if you want it taken down.

## For hosts

**A pull request.** Every one is checked for the README, the screenshot, the
size, forgotten keys and the maker's safety statement. Open the check's summary
to see what is worth a look, such as code that talks to the internet. Before you
merge, look at the "Files changed" tab: a demo should only touch its own folder.

**A zip from Discord.** Unpack it, but don't open it yet. In Claude Code say
"check this demo", or run
`node .claude/skills/add-demo/check-demos.mjs --one <folder>`. A demo made with
the skill is one `index.html` with a line at the top that stops it loading or
sending anything, so it opens with a double click.

The check reads files and never runs them. It can miss things, so read a demo's
code before you open it on your own laptop.
