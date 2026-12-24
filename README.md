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
- The selected date is one shared value, `ui.sel`; every tab reads it and can open the day view with `openDay`.
- Activity history is stored as records (`itemId`, `date`, optional `note`). Last done, next due and the tracker are worked out from them.
- Work is project > task > steps. A step stores the date it was done, so each day's share of a task is worked out from the steps. Finishing a project's last task removes the project; finished tasks keep its name.
- Weeks run Sunday to Saturday. An activity with no target is never due and only adds to a day.
- Tiles open pages: register one in `PAGES` and link to it with `tile('kind|id', ...)`.
- `js/climb.js` draws Today's hill: the day score is how far up the boulder is. `nextUp` in `js/logic.js` picks the one thing shown under Right now.
- To add a block type: register it in `BLOCKS`, and list it in `js/state.js`.

Never commit a backup file or real entries.

Fonts: Fraunces and Inter, under the SIL Open Font License (see `fonts/`).
