# Planner: rules for changes

Read `README.md` first for how the code is laid out.

- **Every new feature ships with the logger.** If a person can record, plan or change something in the app, then in the same change:
  1. add a line the logger reads (`js/paste.js` for `- [x] Place - Title` lines, `js/logger.js` for `command | ...` lines), and make pasting it twice change nothing;
  2. explain that line in `instructions()` in `js/logger.js`, with an example, in words an AI chat can follow;
  3. add it to the tests. The test "every kind of record can be logged" in `tests/lists.test.js` must cover any new kind of record.
- It is a calm helper: no block, notice or instruction that does not earn its place. New things stay off Today unless they are for today.
- Check phone and laptop sizes, and every theme.
- Raise `VERSION` in `js/state.js` when the shape of the saved data changes, with an upgrade step that gives two devices the same result.
- Run `npm test`, and `npm run stamp` before a push. Pushing `main` publishes the app, so do it only when asked.
- This repository is public: never commit a backup, real entries, personal details or a secret key.
