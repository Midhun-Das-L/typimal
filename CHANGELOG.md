# Changelog

All notable changes to Typimal are listed here. Versions follow [semantic versioning](https://semver.org/).
Pushing a tag such as `v2.3.0` publishes a GitHub release with that version's notes.

## [Unreleased]

## [2.4.0] - 2026-12-24

Accounts, sync and a public leaderboard.

### Added
- **Sign in with GitHub** (optional). Typing still works without an account. Google can be added in `js/config.js`.
- **Progress sync** across devices. Each device merges its history, personal bests, key statistics, XP, achievements and creatures with the cloud copy, without double counting.
- **Leaderboard** page: each typist's best one-minute test today, this week or of all time, with your own rank.
- One-minute results show your rank; guests are offered sign-in, and their score is added after they sign in.
- Account dialog: choose your leaderboard username, hide yourself from the leaderboard, sync now, sign out, or delete your account and all its data.
- `supabase/schema.sql`: tables with Row Level Security, a plausibility-checked `submit_sprint()` and leaderboard functions.
- Database security tests against real Postgres in CI (`npm run test:db`), unit tests for sync merging and PKCE, and browser tests for sign-in, sync, score submission and the account dialog against a simulated Supabase.
- `docs/CLOUD-SETUP.md`: step-by-step setup for GitHub sign-in, plus optional Google.

### Changed
- The site still has no runtime dependencies: the Supabase client is a small built-in module that calls the API directly.

## [2.3.0] - 2026-12-24

A quality release: tests, safer data and accessibility.

### Added
- Unit tests (`npm test`) for scoring, key timing, letter unlocking, seeded word generation, challenge links, storage and theme contrast.
- Browser tests (`npm run test:e2e`) for the one-minute test, challenges, typing modes, Learn unlocking, import and export, accessibility and phone layouts.
- GitHub Actions: tests on every push and pull request, unit tests before every deploy, and automatic releases from version tags.
- Saved data now has a schema version, with migrations from TypeFast 1 and 2 data.
- Damaged saved data is detected at start-up, reset, and kept aside instead of breaking the app.
- Imports are validated first; a damaged or foreign file is rejected with a clear message.
- An automatic backup is taken before every import and reset, with **Restore** in Settings. A restore can itself be undone.
- Settings: **High-contrast text** and **Reduce motion**.
- Screen-reader announcements for results, lessons, unlocks and the last seconds of the one-minute test.
- Issue forms, a pull request template, and this changelog.

### Changed
- The one-minute test shows three lines of text, so the next line is always visible.
- Small labels, inactive tabs and secondary text meet WCAG AA contrast in all six themes.
- Live statistics update once per frame and touch only the text that changed; the keystroke handler averages under 1 ms.
- The settings drawer keeps keyboard focus inside while open and returns it on close; the command palette is a proper combobox.

### Fixed
- Keys typed just after a test ends no longer scroll the page or restart the test.

## [2.2.0] - 2026-12-23

### Changed
- Renamed from TypeFast to **Typimal**.
- New README with screenshots, a demo GIF and the creature artwork; social preview tags for shared links.

## [2.1.0] - 2026-12-23

### Added
- **The one-minute test**: countdown ring, live WPM, CPM and accuracy meters, and a creature track.
- Nine original typing creatures, from Sloth to Dragon, with accuracy personalities ("a Precise Octopus").
- Result reveal, downloadable share card, challenge links on the same words, sharing to X and LinkedIn, and a creature collection.

## [2.0.0] - 2026-12-23

### Added
- **Learn**: adaptive lessons with per-key timing, a focus key, letter unlocking at a target speed, and an unlock forecast.
- Phonetic practice words from a letter-level language model.
- Coach insights with one-click drills, keyboard heatmaps, speed by finger, slowest letter pairs and mix-ups.
- Pace caret, seeded challenge links, keystroke replays, code mode (JavaScript, Python, SQL).
- XP, levels, streaks, a daily goal, achievements, six themes, three layouts, a settings drawer and a command palette.

## [1.0.0] - 2026-12-08

### Added
- First release as TypeFast: time, word, quote and custom tests, live statistics, results with a speed chart, a progress page and weak-key drills.

[Unreleased]: https://github.com/Midhun-Das-L/typimal/compare/v2.4.0...HEAD
[2.4.0]: https://github.com/Midhun-Das-L/typimal/compare/v2.3.0...v2.4.0
[2.3.0]: https://github.com/Midhun-Das-L/typimal/compare/v2.2.0...v2.3.0
[2.2.0]: https://github.com/Midhun-Das-L/typimal/compare/v2.1.0...v2.2.0
[2.1.0]: https://github.com/Midhun-Das-L/typimal/compare/v2.0.0...v2.1.0
[2.0.0]: https://github.com/Midhun-Das-L/typimal/compare/v1.0.0...v2.0.0
[1.0.0]: https://github.com/Midhun-Das-L/typimal/releases/tag/v1.0.0
