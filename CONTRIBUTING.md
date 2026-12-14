# Contributing

Thanks for helping. The app is plain HTML, CSS and JavaScript with no build step, so changes show up as soon as you reload.

## Run it locally

```bash
python -m http.server 8000
```

Open http://localhost:8000. While you edit, use a private window or turn off the cache in your browser's developer tools, because the offline cache keeps old files.

## Add an exercise

1. Find the exercise name in [Free Exercise DB](https://github.com/yuhonas/free-exercise-db) (`dist/exercises.json`).
2. Run the helper (needs Python 3 and `pip install pillow`):
   ```bash
   python tools/add_exercise.py "Dumbbell Flyes" chest
   ```
   It saves two photos into `img/` and prints two lines.
3. Paste the first line into `EXTRA` under the muscle in `data/exercises.js`, and the second into `INFO`.
4. Run `python tools/make_sw.py` so the new photos are cached for offline use, and bump `VERSION` in that script.

Muscle keys: `chest shoulders biceps triceps forearms abs obliques back traps lowerback glutes quads hamstrings calves`.

Each exercise is `[name, equipment, "sets × reps", load, cue]`, where load is `heavy`, `moderate` or `light`.

## Add a program

Programs live in `data/programs.js`. Each one has:

```js
'My program': {
  days: 3, level: 'Beginner', goal: 'Strength', note: 'One or two sentences.',
  src: ['Link text', 'https://source'],   // null for your own template
  plan: { Mon: [P('quads', 'Back squat')], Wed: [...], Fri: [...] }
}
```

`P(muscle, exercise name, optional sets)` picks an exercise that already exists in `data/exercises.js`. A warning shows in the browser console if the name is wrong.

**Only add programs you are allowed to share.** Community programs that are free to use are fine with credit and a link. Do not copy programs from paid books, apps or courses, and do not use a coach's or celebrity's name in a way that suggests they endorse this app.

## Change the muscle drawing

Edit the shapes in `tools/anatomy.py`, run it, and paste the `front`, `back` and `defs` strings from `tools/anatomy.json` into the two `<svg>` elements in `index.html`.

## Before you open a pull request

- Check the page on a phone-sized window (390 px wide) and in dark mode.
- Keep the photos small: about 420 px wide, WebP.
- Add a line to `CHANGELOG.md`.
