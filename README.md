# Planner

A personal planner for the iPhone Home Screen and the laptop. Plain HTML, CSS and JavaScript: no framework and no build step.

Everything you enter is saved on your device first, so it works offline. If you sign in, it also syncs through a private Supabase project, and that is the only other address the page may contact. Notifications are optional and come from there too.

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
- Quick log (`js/blocks/quick.js`) shows the activities done most lately until someone changes it. Then each activity's `ql` is its place, and 0 keeps it off. `ask` is what a tile asks for: `mins`, `count` of a `unit`, kept as `n` on the record, `both`, or `none`. With nothing saved it is minutes, and km too for a run or a walk. All of it is optional when logging. `what` is a question of its own on top of that, like "What did you cook?", and the answer is the record's note. Without it the question is guessed from the name (`whatOf` in `js/logic.js`).
- Weeks run Sunday to Saturday. An activity with no target is never due and only adds to a day.
- Each block has up to three sizes: `S` is a square drawn by `js/blocks/small.js` (a new block type needs an entry there), `M` is the full block cut to its first rows, `L` is all of it. Which ones fit a type, and the column rules, are at the end of `js/logic.js`. `js/arrange.js` does the dragging. The phone keeps `size` and the order of `blocks`; the laptop keeps `wsize` and `tab.wide`.
- A price on something done is an expense with the id `cost-` plus the id of what it was for, kept in step by `logCost`.
- Lists (`S.lists`, with `want` items) hold things to buy or do one day. They are never due or scored. Giving a list or a thing a day makes a to-do that remembers where it came from in `list` or `want`. The rules are under "lists" in `js/logic.js`.
- **Every feature goes in the logger too.** Anything a person can record in the app needs a line that `js/logger.js` or `js/paste.js` reads, and an entry in the AI instructions (`instructions()` in `js/logger.js`). `tests/lists.test.js` fails when a new kind of record has none.
- Talk to Claude (Logger, iPhone and iPad only) opens the Apple shortcut named in `SHORTCUT` in `js/more.js`. It sends nothing; the answer is pasted into the box by hand.
- A note has a `title` and the note itself in `text`; either one is enough. The focus timer starts fresh each day, in `settleTimer`; finished sessions stay on the day they ended. From the logger a Pomodoro number is that day's total, and `+2` adds.
- Tiles open pages: register one in `PAGES` and link to it with `tile('kind|id', ...)`.
- Choosing: `js/blocks/plan.js` is the picker under Right now and the Plan today window. `S.focus` is the one thing picked; it lets go when that is done or moved to a later day. `S.days[date].off` holds what was put aside for a day (`work` for a day off). An activity put on today is an open to-do with its name, and doing the activity uses it up.
- The note above Right now (`js/blocks/pause.js`) shows one line a day in the theme's own words (`pause` in `js/looks.js`) and opens Plan today. It holds nothing to record.
- `js/climb.js` draws Today's hill: the day score is how far up the boulder is. `nextUp` in `js/logic.js` picks the one thing shown under Right now.
- Three themes, picked under menu → Theme and saved per device: Sisyphus (light or dark), Sidetrack and Shade (one mode each). `js/hero.js` draws Sidetrack and `js/shade.js` draws Shade, both original characters, with one scene per page in `ART`; a new kind in `PAGES` needs a scene in each. `js/looks.js` lists what each one shows and says, and their styles are under `[data-theme=hero]` and `[data-theme=shade]`.
- Sync: `js/merge.js` joins two copies by comparing both with the last one they shared, `js/sync.js` talks to the server, and `js/cloud.js` is the screen. The shared copy is always saved together with the planner. `tools/supabase.sql` sets up the table.
- `js/config.js` holds the project address and publishable key, which are public by design. `npm run stamp` copies the address into the page's security policy. Never commit a secret key.
- Notifications: `js/remind.js` decides what is sent and when, `js/push.js` is the settings screen, and `sw.js` shows them. They are sent by an Edge Function called `notify` in the same Supabase project. `npm run stamp` builds it from `js/logic.js`, `js/remind.js` and `tools/notify/` into `tools/notify/function.js`. The database looks once a minute and wakes the function only when something is due or the planner changed. The sending key is made inside Supabase and never leaves it.
- To set notifications up, or after changing their rules: paste `tools/notify/function.js` into the `notify` function in Supabase (Verify JWT off: it has its own check) and deploy it. The first time, also run `tools/notify/setup.sql` in the SQL Editor.
- To add a block type: register it in `BLOCKS`, and list it in `js/state.js`.

Never commit a backup file or real entries.

Fonts: Fraunces, Inter, Bangers and Klee, under the SIL Open Font License (see `fonts/`).
