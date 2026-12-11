# Just Notes

A calm, fast, distraction-free notes web app built with zero-dependency HTML, CSS, and JavaScript.

Live demo: https://just-notes.justnotes-ayu.workers.dev

## Features

- Instant local persistence via `localStorage` with cross-tab sync
- Fast search (`Ctrl+K` / `Cmd+K`)
- Pin important notes to the top
- Light & dark themes (follows system preference or manual toggle)
- Copy note text or export any note as `.md`
- Delete with Undo toast
- Keyboard shortcuts: `Alt+N` for a new note, `Ctrl+K` / `Cmd+K` to search, `Tab` indentation in the editor

## Local Development

Serve the directory with any static HTTP server, for example:

```sh
python -m http.server 4173
```

Run the unit tests with Node.js (v20+):

```sh
node --test notes-store.test.js
```
