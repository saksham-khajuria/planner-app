# Planner

A personal planner for the iPhone Home Screen. Plain HTML, CSS and JavaScript: no framework, no build step, no account, no server.

Everything you enter stays in your browser's storage on your device. The app makes no requests except to load its own files, and it works offline.

## Use it

Open https://saksham-khajuria.github.io/planner-app/ in Safari, then Share → Add to Home Screen. Always open it from the icon: Safari and the Home Screen app keep separate data. Export a backup regularly from the menu.

## Work on it

```
python3 -m http.server 8000   # then open http://localhost:8000
npm test                      # rules, logger, backup and file-list tests
npm run stamp                 # run before every push: updates the offline file list and version
```

- `js/logic.js`, `js/state.js` and `js/logger.js` hold the rules and data checks, and never touch the page.
- `js/blocks/` holds the blocks. A tab is a saved list of blocks, so a new block type works in every tab.
- To add a block type: register it in `BLOCKS`, and list it in `js/state.js`.

Never commit a backup file or real entries.

Fonts: Fraunces and Inter, under the SIL Open Font License (see `fonts/`).
