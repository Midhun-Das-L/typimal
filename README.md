# TypeFast

A calm, fast typing trainer for the browser. Take timed tests, type real quotes or your own text, and see exactly which keys are slowing you down.

**Live site:** https://midhun-das-l.github.io/typefast/

## Features

- **Four test modes**: time (15 / 30 / 60 / 120 s), word count (10 / 25 / 50 / 100), quotes (short, medium, long) and custom text.
- **Optional punctuation and numbers** to practise real-world typing, not just lowercase words.
- **Smooth caret and live stats**: words per minute, accuracy and a countdown, with the rest of the interface fading away while you type.
- **Detailed results**: wpm, raw speed, accuracy, consistency, a per-second speed chart with error markers, and the keys you missed.
- **Progress page**: history of your tests, personal bests per test type, a speed trend chart and a keyboard heatmap of where your errors land.
- **Weak-key drills**: one click builds a practice test from words that use the keys you miss most.
- **On-screen keyboard** that highlights the next key, for learning touch typing.
- **Four themes** (Paper, Dune, Ink, Lagoon), keyboard-first controls, reduced-motion support and a mobile-friendly layout.
- **Private by design**: everything is stored in your browser's local storage. No accounts, no tracking, no server.

## Keyboard shortcuts

| Keys | Action |
| --- | --- |
| `Tab` then `Enter` | Restart, or start the next test from the results screen |
| `Esc` | New test immediately |
| `Backspace` on an empty word | Go back and fix the previous word |
| `Ctrl` + `Backspace` | Clear the current word |

## How the numbers are calculated

- **wpm**: characters in correctly typed words (plus the space after each), divided by 5, per minute.
- **raw**: every character typed, divided by 5, per minute.
- **accuracy**: correct keystrokes over all keystrokes, counted as you type.
- **consistency**: how even your per-second speed was, from the coefficient of variation of your raw speed.

## Run it locally

There is no build step. Open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

## Project structure

```
index.html          page markup
css/styles.css      themes and layout
js/app.js           test engine, results, charts, progress
data/words.js       word list for generated tests
data/quotes.js      public-domain quotes for quote mode
```

## Deployment

Pushing to `main` deploys to GitHub Pages through `.github/workflows/pages.yml`.

First-time setup on a new fork:

1. Go to **Settings → Pages** and set **Source** to **GitHub Actions**. There is no save button; the change applies right away.
2. Start a deploy: open the **Actions** tab, choose **Deploy to GitHub Pages**, and click **Run workflow** (or push any commit). Runs from before step 1 fail and are not retried automatically.
3. When the run shows a green check, the site is live at `https://<your-username>.github.io/typefast/`.

## Contributing

Contributions are welcome, from new words and quotes to new themes and features. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE)
