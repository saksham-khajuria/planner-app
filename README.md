# Planner

A personal planner for the iPhone Home Screen and the laptop. Plain HTML, CSS and JavaScript: no framework and no build step.

Everything you enter is saved on your device first, so it works offline. If you sign in, it also syncs through a private Supabase project, and that is the only other address the page may contact.

## Use it

Open https://saksham-khajuria.github.io/planner-app/ in Safari, then Share → Add to Home Screen. Always open it from the icon: Safari and the Home Screen app keep separate data. Sign in under menu → Sync to use the same planner on a laptop. On a wide window it has a sidebar and two columns; Phone view switches that off. Export a backup now and then from the menu: a deletion syncs too.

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
- Three themes, picked under menu → Theme and saved per device: Sisyphus (light or dark), Sidetrack and Shade (one mode each). `js/hero.js` draws Sidetrack and `js/shade.js` draws Shade, both original characters, with one scene per page in `ART`; a new kind in `PAGES` needs a scene in each. `js/looks.js` lists what each one shows and says, and their styles are under `[data-theme=hero]` and `[data-theme=shade]`.
- Sync: `js/merge.js` joins two copies by comparing both with the last one they shared, `js/sync.js` talks to the server, and `js/cloud.js` is the screen. The shared copy is always saved together with the planner. `tools/supabase.sql` sets up the table.
- `js/config.js` holds the project address and publishable key, which are public by design. `npm run stamp` copies the address into the page's security policy. Never commit a secret key.
- To add a block type: register it in `BLOCKS`, and list it in `js/state.js`.

Never commit a backup file or real entries.

Fonts: Fraunces, Inter, Bangers and Klee, under the SIL Open Font License (see `fonts/`).
