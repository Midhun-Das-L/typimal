# TypeFast

**Find out what kind of typist you are, then get faster with an adaptive tutor that learns how you type.**

TypeFast times every keystroke, finds the keys, fingers and letter pairs that slow you down, and builds your next lesson around them. New letters unlock as you reach your target speed, a coach explains what to work on in plain language, and you can race your own best or a friend.

**Live site:** https://midhun-das-l.github.io/typefast/

## What makes it different

| | |
| --- | --- |
| **The one-minute test** | Sixty seconds of everyday words with a countdown ring, live WPM / CPM / accuracy meters, and a creature track that wakes up animals as your speed passes them. Your result is one of nine original typing creatures, from Sloth to Dragon, flavoured by accuracy ("a Precise Octopus"). Download a share card, challenge a friend on the same words, and collect all nine. |
| **Adaptive lessons** | Start with six letters. Each key's speed is tracked as a running average; the slowest key becomes your focus key and appears in about half of the next lesson's words. Every key at target speed unlocks the next letter. |
| **Pronounceable practice words** | A small letter-level language model, trained on English, generates real-feeling words from only the letters you have unlocked. |
| **Unlock forecast** | Estimates how many more lessons until your next letter, from your recent improvement rate. |
| **Coach** | Plain-language insights: your slowest finger, keys you mix up (and with what), slowest letter pairs, accuracy-versus-speed advice and trend changes. Each comes with a one-click drill. |
| **Finger guidance** | On-screen keyboard coloured by finger zone, highlighting the next key and naming the finger to use. QWERTY, Dvorak and Colemak. |
| **Pace caret** | Race a ghost caret at your personal best, your average, or any speed you choose. |
| **Challenge links** | Share a link: your friend gets the exact same words (seeded generation) and races a ghost of your score. No accounts or server needed. |
| **Replays** | Watch any test play back keystroke by keystroke, at 1×, 2× or 4×. |
| **Code mode** | Type real JavaScript, Python and SQL with Enter for new lines and automatic indentation. |
| **Progress you can see** | Practice calendar, speed history, keyboard heatmaps for errors and speed, speed by finger, personal bests. |
| **Motivation** | XP and levels, daily practice goal with a progress ring, day streaks, and 21 achievements. |

Plus classic tests (time, word count, public-domain quotes, custom text), punctuation and numbers, stop-on-error and blind modes, three caret styles, synthesised keystroke sounds, six themes, a command palette (`Ctrl/⌘ + K`), focus mode, export/import of progress, and a layout that works on phones.

Everything is stored in your browser. There are no accounts, no tracking and no server.

## Keyboard shortcuts

| Keys | Action |
| --- | --- |
| `Ctrl/⌘` + `K` | Command palette |
| `Tab` then `Enter` | Restart, or next test from the results screen |
| `Esc` | New test or lesson |
| `Backspace` on an empty word | Go back and fix the previous word |
| `Enter` | New line in code mode |

## How the numbers work

- **wpm**: characters in correctly typed words plus the space after each, divided by 5, per minute.
- **raw**: every character typed, divided by 5, per minute.
- **accuracy**: correct keystrokes over all keystrokes, counted as you type.
- **consistency**: how even your per-second speed was.
- **key speed**: time from the previous correct keystroke to this one, shown as the wpm that pace would give.
- **confidence** (Learn): target time per key divided by your average time, scaled down until a key has at least 15 timed keystrokes. A key is ready at 1.0.

## Run it locally

No build step and no dependencies:

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

## Project structure

```
index.html          page markup
css/styles.css      themes, layout, motion
js/util.js          helpers, seeded random numbers, toasts, confetti
js/layouts.js       keyboard layouts, finger map, keyboard rendering
js/model.js         letter-level language model and lesson generator
js/profile.js       key stats, letter pairs, XP, streaks, achievements, coach insights
js/engine.js        typing engine: rendering, caret, pace caret, timing, replays
js/charts.js        SVG line chart and practice calendar
js/creatures.js     the nine typing creatures (original SVG art) and speed bands
js/sound.js         Web Audio keystroke sounds
js/app.js           pages, settings, command palette, challenges
data/words.js       word list
data/quotes.js      public-domain quotes
data/code.js        code snippets for code mode
```

## Deployment

Pushing to `main` deploys to GitHub Pages through `.github/workflows/pages.yml`.

First-time setup on a new fork:

1. Go to **Settings → Pages** and set **Source** to **GitHub Actions**. There is no save button; the change applies right away.
2. Start a deploy: open the **Actions** tab, choose **Deploy to GitHub Pages**, and click **Run workflow** (or push any commit). Runs from before step 1 fail and are not retried automatically.
3. When the run shows a green check, the site is live at `https://<your-username>.github.io/typefast/`.

## Contributing

New words, quotes, code snippets, layouts, themes and features are all welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE)

## Typing creatures

| Creature | Speed |
| --- | --- |
| Sloth | under 20 wpm |
| Tortoise | 20–29 |
| Penguin | 30–39 |
| T-Rex | 40–51 |
| Octopus | 52–64 |
| Hummingbird | 65–79 |
| Cheetah | 80–99 |
| Falcon | 100–119 |
| Dragon | 120+ |

Accuracy adds a personality: 98% or more is *Precise*, 88–94% is *Wild*, under 88% is *Chaotic*.
