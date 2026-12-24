# Contributing to Typimal

Thanks for helping out. Typimal is plain HTML, CSS and JavaScript with no runtime dependencies. The only tooling is for tests.

## Getting started

1. Fork the repository and clone your fork.
2. Install the test tools (one time): `npm install`, then `npx playwright install chromium`.
3. Start the site: `npm start`, then open http://localhost:4173. Any static server works too, for example `python3 -m http.server`.
4. Create a branch: `git checkout -b my-change`.
5. Make your change, run the tests (below), and try it in a light and a dark theme.
6. Open a pull request. The template has a short checklist.

## Testing

Every pull request runs both suites in GitHub Actions, and deploys only happen when the unit tests pass.

| Command | What it runs | Time |
| --- | --- | --- |
| `npm test` | Unit tests in Node (`tests/unit/`): scoring, key timing and EMA, letter unlocking, seeded word generation, challenge links, storage migrations and recovery, import validation, backups, theme contrast | ~1 s |
| `npm run test:e2e` | Browser tests with Playwright (`tests/e2e/`): the one-minute test, challenge reproducibility, typing modes, Learn unlocking, import and export, accessibility scans with axe, keyboard navigation, phone layouts, keystroke performance | ~1 min |
| `npm run test:all` | Both | |

When you change behaviour, add or update a test next to the closest existing one:

- **Pure logic** (scores, unlocking, word generation, storage) belongs in `tests/unit/`. `tests/helpers/load.js` loads the browser scripts into Node with a fake `localStorage`, so you can call `TF.*` functions directly.
- **Anything a user does** belongs in `tests/e2e/`. `tests/e2e/fixtures.js` has `typeWords()` for typing through a test and `seed()` for starting with saved progress.
- **New colours** are checked by `tests/unit/contrast.test.js`. Text must reach WCAG AA (4.5:1) against its background.
- **Anything timed** (like the one-minute test) can use Playwright's clock, as in `tests/e2e/sprint.spec.js`, so the test doesn't wait for real time to pass.

To debug a browser test, run `npx playwright test --headed` or `npx playwright test --ui`.

## Good first contributions

- **Words**: add common words to `data/words.js`. Lowercase, letters only.
- **Quotes**: add quotes to `data/quotes.js`. Only use **public-domain** text (generally published before 1929) and include the author, work and year in `source`. Use plain ASCII punctuation (straight quotes, no em dashes) so every keyboard can type them.
- **Code snippets**: add to `data/code.js` under a language. Write them yourself (no copied code), indent with spaces, keep lines short. A new language key shows up in the palette automatically; add a button for it in the code options in `index.html`.
- **Keyboard layouts**: add four rows to `TF.LAYOUTS` in `js/layouts.js`, with the same row lengths as QWERTY. Finger zones are assigned by position.
- **Achievements**: add an entry to `P.ACHIEVEMENTS` in `js/profile.js` with an id, name, description and test function.
- **Themes**: copy a `[data-theme]` block in `css/styles.css`, pick your colours, and add it to `THEMES` in `js/app.js`. Run `npm test`: the contrast test tells you exactly which colour pair is too weak.

Issues labelled **good first issue** are a good place to start.

## Saved data

All progress lives in `localStorage` under `tf-*` keys. If you change the shape of anything stored:

1. Bump `SCHEMA` in `js/storage.js`.
2. Add a migration to `MIGRATIONS` that upgrades the previous version's data.
3. Update the sanitiser in `clean` so imports of the new shape are accepted.
4. Add a unit test in `tests/unit/storage.test.js` that starts from the old shape.

Never delete a user's data on a parse error: `js/storage.js` keeps damaged values under `tf-corrupt-<key>`.

## Releases

1. Move the notes from **Unreleased** in `CHANGELOG.md` into a new version section.
2. Update `version` in `package.json` and `TF.VERSION` in `js/util.js`.
3. Commit, then tag and push: `git tag v2.4.0 && git push origin v2.4.0`.

The release workflow runs the tests and publishes a GitHub release with that version's notes.

## Bigger ideas

Open an issue first so we can agree on the approach. Some directions that would be welcome:

- More languages and word lists (the language model trains on whatever list it is given)
- More keyboard layouts, such as AZERTY and Workman
- Live multiplayer races
- Lessons for numbers and symbols

## Code style

- No frameworks, no runtime dependencies, no build step; the site must load straight from a static host.
- Two-space indentation, single quotes in JavaScript, semicolons.
- Keep functions small and named for what they do. Each file in `js/` has one job (see the README); `js/app.js` is split into numbered sections.
- Keep logic that can be pure out of the DOM (see `js/scoring.js`) so it can be unit tested.
- The typing engine (`js/engine.js`) must not know about pages or storage. Wire new behaviour through its callbacks.
- New animations must respect both `prefers-reduced-motion` and the **Reduce motion** setting (the `reduce-motion` class on `<html>`).
- Interactive elements are real `<button>`s or links with visible focus, and every control works from the keyboard.

## Reporting bugs

Use the **Bug report** issue form. Your browser, device, keyboard layout and the steps to reproduce make it much faster to fix.

## Code of conduct

Be kind and assume good intent. See [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).
