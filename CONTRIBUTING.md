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
- **Themes**: copy a `[data-theme]` block in `css/styles.css`, pick your colours, and add a matching `.swatch` button in `index.html`. Check that untyped text, typed text and errors are all easy to tell apart.

## Bigger ideas

Open an issue first so we can agree on the approach. Some directions that would be welcome:

- More languages and word lists
- Additional keyboard layouts (Dvorak, Colemak, AZERTY) for the on-screen keyboard
- Sound feedback options
- Exporting and importing progress
- Accessibility improvements

## Code style

- No frameworks or build tools; keep the site loadable straight from the file system.
- Two-space indentation, single quotes in JavaScript, semicolons.
- Keep functions small and named for what they do. `js/app.js` is split into numbered sections; put new code in the section it belongs to.
- Respect `prefers-reduced-motion` for any new animation.

## Reporting bugs

Open an issue with your browser and OS, the test mode you were using, what you expected and what happened. A screenshot or screen recording makes it much faster to fix.
