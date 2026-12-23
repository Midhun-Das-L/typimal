# Contributing to TypeFast

Thanks for helping out. TypeFast is plain HTML, CSS and JavaScript, so you can work on it with nothing more than a browser and an editor.

## Getting started

1. Fork the repository and clone your fork.
2. Serve the folder locally: `python3 -m http.server 8000`, then open http://localhost:8000.
3. Create a branch: `git checkout -b my-change`.
4. Make your change, check it in at least one Chromium-based browser and Firefox, and in both a light and a dark theme.
5. Open a pull request describing what changed and why. Screenshots help for anything visual.

## Good first contributions

- **Words**: add common words to `data/words.js`. Lowercase, letters only.
- **Quotes**: add quotes to `data/quotes.js`. Only use **public-domain** text (generally published before 1929) and include the author, work and year in `source`. Use plain ASCII punctuation (straight quotes, no em dashes) so every keyboard can type them.
- **Code snippets**: add to `data/code.js` under a language. Write them yourself (no copied code), indent with spaces, keep lines short. A new language key shows up in the palette automatically; add a button for it in the code options in `index.html`.
- **Keyboard layouts**: add four rows to `TF.LAYOUTS` in `js/layouts.js`, with the same row lengths as QWERTY. Finger zones are assigned by position.
- **Achievements**: add an entry to `P.ACHIEVEMENTS` in `js/profile.js` with an id, name, description and test function.
- **Themes**: copy a `[data-theme]` block in `css/styles.css`, pick your colours (including `--good` and `--warn`), and add it to `THEMES` in `js/app.js`. Check that untyped text, typed text and errors are all easy to tell apart.

## Bigger ideas

Open an issue first so we can agree on the approach. Some directions that would be welcome:

- More languages and word lists (the language model trains on whatever list it is given)
- More keyboard layouts, such as AZERTY and Workman
- Live multiplayer races
- Lessons for numbers and symbols
- Accessibility improvements

## Code style

- No frameworks or build tools; keep the site loadable straight from the file system.
- Two-space indentation, single quotes in JavaScript, semicolons.
- Keep functions small and named for what they do. Each file in `js/` has one job (see the project structure in the README); `js/app.js` is split into numbered sections.
- The typing engine (`js/engine.js`) must not know about pages or storage. Wire new behaviour through its callbacks.
- Respect `prefers-reduced-motion` for any new animation.

## Reporting bugs

Open an issue with your browser and OS, the test mode you were using, what you expected and what happened. A screenshot or screen recording makes it much faster to fix.
