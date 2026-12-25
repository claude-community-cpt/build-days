# Demos

What people built at Claude Cape Town build days and workshops. One folder per
event, one folder per demo.

## Add yours

In Claude Code, in your project's folder:

```
/plugin install build-day --marketplace claude-community-cpt/build-days
/build-day:add-demo
```

Claude asks a few questions, writes the page for your demo, checks that no API
key is left in it, and opens the pull request once you say yes. You need a free
GitHub account. If you have cloned this repository, `/add-demo` works without
installing anything.

You can also do it by hand: copy the layout of
[Clawd's Fable](2026-09-12-claude-fable-build-day/clawds-fable/README.md) into
`demos/<event>/<your-demo>/` and open a pull request. `<event>` is the last part
of the event's address on [claudecapetown.com/events](https://claudecapetown.com/events/).

- Everything here is public. Leave out keys, private data and anything you
  would not post online. Any name you like is fine.
- Keep a demo under 5 MB, without `node_modules` or build output.
- Your demo stays yours. By sending it you agree that we may show it here and
  on claudecapetown.com. Ask a host if you want it taken down.

## For hosts

`node scripts/check-demos.mjs` runs on every pull request. It looks at the
README, the size and forgotten keys, and never runs the code. It cannot catch
everything, so read a demo before you merge it, and read the code before you
run it on your own laptop.
