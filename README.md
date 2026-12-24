<div align="center">

<img src="docs/images/banner.png" alt="Typimal: What kind of typist are you?" width="100%">

<h3>The one-minute typing test that tells you what kind of typist you are,<br>and the adaptive tutor that makes you faster.</h3>

<p>
  <a href="https://midhun-das-l.github.io/typimal/"><img alt="Live demo" src="https://img.shields.io/badge/live%20demo-typimal-3355e0?style=for-the-badge"></a>
  <a href="https://github.com/Midhun-Das-L/typimal/actions/workflows/ci.yml"><img alt="Tests" src="https://img.shields.io/github/actions/workflow/status/Midhun-Das-L/typimal/ci.yml?branch=main&label=tests&style=for-the-badge"></a>
  <a href="https://github.com/Midhun-Das-L/typimal/releases"><img alt="Latest release" src="https://img.shields.io/github/v/release/Midhun-Das-L/typimal?style=for-the-badge&color=d6457a"></a>
  <img alt="No runtime dependencies" src="https://img.shields.io/badge/runtime%20dependencies-0-1f9d63?style=for-the-badge">
  <img alt="No build step" src="https://img.shields.io/badge/build%20step-none-8a5ad6?style=for-the-badge">
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-e0a030?style=for-the-badge"></a>
</p>

<p>
  <a href="https://midhun-das-l.github.io/typimal/"><b>Try it now</b></a> ·
  <a href="#-features">Features</a> ·
  <a href="#-how-the-tutor-works">How it works</a> ·
  <a href="#-run-it-locally">Run locally</a> ·
  <a href="CONTRIBUTING.md">Contribute</a>
</p>

<img src="docs/images/demo.gif" alt="Typing the one-minute test: the countdown ring, live meters and creature track update as you type, then the result reveals 'a Precise Cheetah'" width="88%">

</div>

---

## Contents

- [Why Typimal](#-why-typimal)
- [Features](#-features)
  - [The one-minute test](#the-one-minute-test)
  - [Adaptive Learn mode](#adaptive-learn-mode)
  - [Coach and progress](#coach-and-progress)
  - [Tests, code mode and replays](#tests-code-mode-and-replays)
  - [Make it yours](#make-it-yours)
- [Accounts and the leaderboard](#-accounts-and-the-leaderboard)
- [The nine typing creatures](#-the-nine-typing-creatures)
- [How the tutor works](#-how-the-tutor-works)
- [Architecture](#-architecture)
- [Keyboard shortcuts](#%EF%B8%8F-keyboard-shortcuts)
- [Run it locally](#-run-it-locally)
- [Testing and quality](#-testing-and-quality)
- [Privacy](#-privacy)
- [Project status and roadmap](#%EF%B8%8F-project-status-and-roadmap)
- [Contributing](#-contributing)

## ✨ Why Typimal

Most typing sites give you a number and stop there. Typimal does three things they don't:

| 🦖 **It's fun to share** | 🧠 **It actually teaches** | 📈 **It explains itself** |
| --- | --- | --- |
| Your one-minute result is one of nine original creatures, given a personality by your accuracy: *a Precise Cheetah*, *a Wild Octopus*. Download the card, send a challenge link, collect them all. | Learn mode times every keystroke, builds each lesson around your slowest key, and unlocks new letters only when you're ready. | A coach turns your data into plain sentences: your slowest finger, the keys you swap, the letter pairs holding you back. Each comes with a one-click drill. |

It's plain HTML, CSS and JavaScript: no frameworks, no runtime dependencies, no build step, no tracking. Accounts are optional: sign in with Google to sync your progress and join the public leaderboard. It's covered by 75+ automated tests, including database security tests, and meets WCAG AA contrast in every theme.

## 🚀 Features

### The one-minute test

Sixty seconds of everyday words. The timer starts on your first keystroke. A countdown ring, live **WPM**, **CPM** and **accuracy** meters, and a **creature track** show your progress: each animal wakes up as your speed passes it.

<p align="center">
  <img src="docs/images/one-minute-test.png" alt="One-minute test in progress with countdown ring, meters and creature track" width="49%">
  <img src="docs/images/one-minute-result.png" alt="Result reveal: a Precise Cheetah, 88 wpm, 99% accuracy" width="49%">
</p>

When time is up, your creature spins in, along with how far you are from the next one, a ladder of all nine, and your collection so far.

- **Accuracy personalities**: 98%+ is *Precise*, 88–94% is *Wild*, under 88% is *Chaotic*.
- **Share card**: a 1200×630 image, ready for social media, generated in the browser.
- **Challenge links**: words come from a seeded generator, so a friend gets the *same* words and races a ghost caret at your speed.
- **Share to X and LinkedIn** with one click.

<p align="center"><img src="docs/images/share-card.png" alt="Downloadable share card: I type like a Precise Cheetah" width="70%"></p>

### Adaptive Learn mode

<img src="docs/images/learn.png" alt="Learn mode: letter progress strip, focus key card, forecast and finger-coloured keyboard" width="100%">

- Starts with six frequent letters: **e n i t r l**.
- Every keystroke is timed. The slowest key becomes the **focus key** and appears in about half of the next lesson's words.
- A new letter **unlocks** only when every learned key reaches your target speed (35 wpm by default; you can change it).
- Practice words come from a **letter-level language model** trained on English, so even six letters produce real-feeling words.
- A **forecast** estimates how many lessons remain until the next unlock.
- The **finger-coloured keyboard** highlights the next key and names the finger to use (QWERTY, Dvorak or Colemak).

### Coach and progress

<p align="center">
  <img src="docs/images/coach.png" alt="Coach insights: slowest finger, key mix-ups, slowest letter pairs" width="49%">
  <img src="docs/images/progress-dark.png" alt="Progress page in the Aurora theme" width="49%">
</p>

- **Coach**: spots your slowest finger, the keys you mix up (and with what), your slowest letter pairs, accuracy-versus-speed balance, and recent trends. Every note has a drill button.
- **Practice calendar**, daily goal ring and **day streaks**.
- **Keyboard heatmaps** for errors, speed or finger zones, plus **speed by finger** and **slowest letter pairs**.
- **XP, levels and 24 achievements**, plus personal bests for every test type.

<details>
<summary><b>See the full Progress page</b></summary>
<br>
<img src="docs/images/progress.png" alt="Full Progress page with cards, calendar, coach, speed chart, heatmap, finger bars, pairs, mix-ups, achievements and tables" width="100%">
</details>

### Tests, code mode and replays

<p align="center">
  <img src="docs/images/test-results.png" alt="Test results with per-second chart, XP, achievements, a tip and the keystroke replay" width="49%">
  <img src="docs/images/code-mode.png" alt="SQL code mode with indentation, return markers and the next-key keyboard" width="49%">
</p>

- **Modes**: timed (15 / 30 / 60 / 120 s), word count, public-domain quotes, your own text, and **code** (JavaScript, Python, SQL) with Enter for new lines and automatic indentation.
- **Punctuation and numbers** toggles.
- **Pace caret**: race a ghost at your best, your average, or any speed.
- **Replays**: watch any run play back keystroke by keystroke at 1×, 2× or 4×.
- **Results**: a per-second speed chart with error markers, raw speed, consistency, a character breakdown and a tip written for that run.

### Make it yours

<p align="center">
  <img src="docs/images/settings.png" alt="Settings drawer with theme picker, caret, typing and sound options" width="49%">
  <img src="docs/images/command-palette.png" alt="Command palette filtering drill commands" width="49%">
</p>

- **Six themes**: Paper, Dune, Sakura, Ink, Lagoon, Aurora.
- **Caret**: line, block or underline; smooth or instant.
- **Stop-on-error** and **blind** modes.
- **Keystroke sounds** (soft, click, typewriter), generated on the fly with Web Audio.
- **Command palette** (`Ctrl/⌘ + K`) for everything.
- **Focus mode** that fades the interface while you type.
- **Export and import** your progress as JSON.
- **High-contrast text** and **Reduce motion** options, full keyboard navigation, and screen-reader announcements for results.
- **Mobile-friendly** layout.

<p align="center"><img src="docs/images/mobile.png" alt="Typimal on a phone" width="260"></p>

## 🏆 Accounts and the leaderboard

Sign in with Google (optional) to:

- **Sync your progress** across devices. History, personal bests, key statistics, XP, achievements and creatures are merged without double counting, and offline typing syncs later.
- **Join the leaderboard**: each typist's best one-minute test today, this week and of all time, with your own rank. Your result screen shows where you placed.
- **Control your data**: pick your username, hide yourself from the leaderboard, or delete your account and everything linked to it.

The backend is [Supabase](https://supabase.com) (Postgres and Auth) with Row Level Security on every table. Scores can only arrive through a function that rejects implausible results. The site talks to Supabase through a small built-in client, so it still loads no libraries. Setup for your own copy: **[docs/CLOUD-SETUP.md](docs/CLOUD-SETUP.md)**.

## 🦁 The nine typing creatures

All artwork is original and drawn as inline SVG for Typimal.

| | Creature | Speed | What it says about you |
| :---: | --- | --- | --- |
| <img src="docs/images/creatures/sloth.svg" width="56"> | **Sloth** | under 20 wpm | Unhurried and unbothered. Every key gets your full attention. |
| <img src="docs/images/creatures/tortoise.svg" width="56"> | **Tortoise** | 20–29 | Slow and steady, and you always finish the race. |
| <img src="docs/images/creatures/penguin.svg" width="56"> | **Penguin** | 30–39 | A confident waddle across the keys. Right around the average typist. |
| <img src="docs/images/creatures/trex.svg" width="56"> | **T-Rex** | 40–51 | Big energy, short arms. You hit the keys like you mean it. |
| <img src="docs/images/creatures/octopus.svg" width="56"> | **Octopus** | 52–64 | Eight arms on the keyboard. Faster than most people. |
| <img src="docs/images/creatures/hummingbird.svg" width="56"> | **Hummingbird** | 65–79 | Wings a blur. Professional-typist territory. |
| <img src="docs/images/creatures/cheetah.svg" width="56"> | **Cheetah** | 80–99 | Built for speed. Very few people can keep pace. |
| <img src="docs/images/creatures/falcon.svg" width="56"> | **Falcon** | 100–119 | Diving at full speed. Top tier. |
| <img src="docs/images/creatures/dragon.svg" width="56"> | **Dragon** | 120+ | Legendary. Your keyboard may need a fire extinguisher. |

## 🧠 How the tutor works

```mermaid
flowchart LR
    A[Type a lesson] --> B[Time every keystroke]
    B --> C[Update each key's<br/>running average speed]
    C --> D{Every learned key<br/>at target speed?}
    D -- no --> E[Pick the slowest key<br/>as the focus key]
    E --> F[Generate words:<br/>about half contain the focus key]
    F --> A
    D -- yes --> G[Unlock the next letter] --> E
```

**Key speed** is the time from the previous correct keystroke to this one, kept as an exponential moving average per key (α = 0.12). It is shown as the wpm that pace would give (12000 ÷ ms).

**Confidence** for a key is `target ms ÷ average ms × min(1, samples ÷ 15)`. A key is ready at 1.0, and the next letter unlocks when every learned key is ready. The **forecast** fits a line to recent lessons' lowest confidence and projects when it reaches 1.0.

**Words** come from a Markov chain with two letters of context, trained on the word list and quotes. Generation is restricted to unlocked letters, so pseudo-words stay pronounceable. Real words that fit the unlocked letters are mixed in once there are enough of them.

**Scoring** follows common typing-test conventions:

| Metric | Definition |
| --- | --- |
| **wpm** | characters in correctly typed words, plus the space after each, ÷ 5, per minute |
| **cpm** | the same correct characters, per minute |
| **raw** | every character typed, right or wrong, ÷ 5, per minute |
| **accuracy** | correct keystrokes ÷ all keystrokes, so fixed mistakes still count |
| **consistency** | 100 × (1 − tanh(cv + cv³/3 + cv⁵/5)), where cv is the coefficient of variation of per-second raw speed |

## 🧩 Architecture

```mermaid
flowchart TB
    subgraph data [data/]
      W[words.js]
      Q[quotes.js]
      C[code.js]
    end
    subgraph core [js/]
      U[util.js<br/>seeded RNG, toasts]
      M[model.js<br/>Markov word generator]
      L[layouts.js<br/>layouts and fingers]
      P[profile.js<br/>stats, XP, coach]
      E[engine.js<br/>typing engine and replays]
      CH[charts.js]
      CR[creatures.js]
      S[sound.js]
    end
    APP[app.js<br/>pages, settings, palette, challenges]
    data --> M
    U --> M
    M --> APP
    L --> APP
    P --> APP
    E --> APP
    CH --> APP
    CR --> APP
    S --> APP
    P <--> LS[(localStorage)]
```

The typing **engine** knows nothing about pages or storage. Each page (1-Minute, Learn, Test) owns its own engine instance and wires results through callbacks. That keeps new modes cheap to add.

```
index.html          page markup
css/styles.css      themes, layout, motion
js/config.js        Supabase project URL and publishable key (optional)
js/util.js          helpers, seeded random numbers, toasts, confetti, announcements
js/storage.js       schema versions, migrations, validation, recovery, backups
js/scoring.js       pure scoring functions (wpm, accuracy, consistency)
js/layouts.js       keyboard layouts, finger map, keyboard rendering
js/model.js         letter-level language model and lesson generator
js/profile.js       key stats, letter pairs, XP, streaks, achievements, coach
js/engine.js        typing engine: rendering, caret, pace caret, timing, replays
js/charts.js        SVG line chart and practice calendar
js/creatures.js     the nine typing creatures and speed bands
js/sound.js         Web Audio keystroke sounds
js/cloud.js         Google sign-in (PKCE), sync and leaderboard client
js/app.js           pages, settings, command palette, challenges
data/words.js       word list
data/quotes.js      public-domain quotes
data/code.js        code snippets for code mode
supabase/schema.sql database tables, security rules and functions
docs/CLOUD-SETUP.md accounts and leaderboard setup
docs/images/        README images
tests/unit/         Node unit tests (node:test, no dependencies)
tests/e2e/          Playwright browser tests
tests/sql/          database security tests (real Postgres)
```

## ⌨️ Keyboard shortcuts

| Keys | Action |
| --- | --- |
| `Ctrl/⌘` + `K` | Command palette |
| `Tab` then `Enter` | Restart, or try again from a result |
| `Esc` | New test or lesson |
| `Backspace` on an empty word | Go back and fix the previous word |
| `Enter` | New line in code mode |

## 💻 Run it locally

No install, no build:

```bash
git clone https://github.com/Midhun-Das-L/typimal.git
cd typimal
python3 -m http.server 8000     # or any static server
# open http://localhost:8000
```

### Deploy your own

Pushing to `main` deploys to GitHub Pages through [`.github/workflows/pages.yml`](.github/workflows/pages.yml). On a new fork:

1. **Settings → Pages**: set **Source** to **GitHub Actions**.
2. **Actions → Deploy to GitHub Pages → Run workflow** (or push a commit).
3. The site goes live at `https://<your-username>.github.io/typimal/`.

Any static host works too (Netlify, Vercel, Cloudflare Pages): just serve the repository root.

## 🧪 Testing and quality

```bash
npm install                      # test tools only; the site itself has no dependencies
npx playwright install chromium
npm test                         # unit tests, about 1 second
npm run test:e2e                 # browser tests, about 2 minutes
DATABASE_URL=postgres://… npm run test:db   # database security tests
```

| Suite | Covers |
| --- | --- |
| **Unit** (`tests/unit/`, 44 tests) | WPM, CPM, accuracy and consistency maths · key-speed moving average · letter unlocking · seeded word generation · challenge-link reproducibility across sessions · schema migrations from older versions · recovery from damaged data · import validation · export/import round trips · backup and restore · WCAG contrast for all six themes · sync merging (idempotent, no double counting) · PKCE sign-in codes against the RFC 7636 test vector |
| **Browser** (`tests/e2e/`, 31 tests) | A full one-minute test to a creature result · a friend's challenge link getting identical words · word, code and stop-on-error modes · Learn unlocking a letter · damaged-data recovery and import/export in a real browser · axe accessibility scans of every page · keyboard-only palette and settings · phone layouts · keystroke handling speed (mean under 1 ms) · Google sign-in, sync, score submission and the account dialog against a simulated Supabase |
| **Database** (`tests/sql/`, real Postgres 16) | Users can't read or write each other's progress, insert scores directly, flood or fake implausible scores, or rename other users · private users stay off the leaderboard · deleting an account removes everything |

All three suites run in GitHub Actions on every push and pull request, and the site deploys only when the unit tests pass. Tagging a version publishes a [release](https://github.com/Midhun-Das-L/typimal/releases) with notes from the [changelog](CHANGELOG.md).

### Your data is safe across versions

Saved progress carries a schema version. Older data is migrated automatically. Damaged entries are reset without breaking the app, and the original text is kept aside. Every import and reset takes a backup first, which **Settings → Your data → Restore** brings back.

## 🔒 Privacy

Without an account, everything lives in your browser's `localStorage`: tests, lessons, key statistics, XP and settings. Nothing is sent anywhere, and there are no analytics or tracking cookies.

If you sign in with Google, your progress, a username and your Google profile picture are stored in Typimal's Supabase database so they can sync and appear on the leaderboard. You can hide yourself from the leaderboard or delete your account, which removes your synced progress and scores, from the account menu. **Settings → Your data** exports, imports or erases what's on your device.

## 🗺️ Project status and roadmap

**Status: stable.** Everything under *Shipped* is live on the site and covered by tests. See the [changelog](CHANGELOG.md) for what changed in each release.

### ✅ Shipped

| Feature | Since |
| --- | --- |
| Timed, word, quote and custom tests with live stats and results | v1.0 |
| Adaptive Learn mode with key unlocking and a forecast | v2.0 |
| Coach insights, heatmaps, finger speeds and one-click drills | v2.0 |
| Pace caret, keystroke replays, seeded challenge links | v2.0 |
| Code mode (JavaScript, Python, SQL) | v2.0 |
| The one-minute test, nine typing creatures, share cards and collection | v2.1 |
| Automated unit and browser tests, CI, versioned releases | v2.3 |
| Schema versioning, migrations, import validation, recovery, backups | v2.3 |
| WCAG AA contrast, high-contrast and reduce-motion settings, keyboard and screen-reader support | v2.3 |
| Google sign-in, cross-device sync and the public leaderboard | v2.4 |

### 🚧 In progress

- Separate, indexable pages for each mode (`/one-minute-typing-test/`, `/sql-typing-test/`, …) to improve search visibility

### 🧭 Planned

- More languages and word lists
- AZERTY, Workman and other layouts
- Number and symbol lessons
- Installable app (PWA) with offline support
- Live multiplayer races

Have an idea? [Open a feature request](https://github.com/Midhun-Das-L/typimal/issues/new?template=feature_request.yml).

## 🤝 Contributing

Words, quotes, code snippets, layouts, themes, achievements and features are all welcome. Each lives in its own small file. [CONTRIBUTING.md](CONTRIBUTING.md) explains where things go, how to run the tests, and how releases work. Issues labelled **good first issue** are a good place to start, and the issue forms make reporting a bug or proposing content quick.


## 📄 License

[MIT](LICENSE) © Midhun Das L

<sub>Screenshots use a demo profile so that the charts and heatmaps have data to show.</sub>
