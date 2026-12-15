# Notes for Claude

**What it is:** a static web app (no build step). Gym body map, exercise library, week planner and programs. Part of the furkanbayar.com projects.

**Files:**
- `index.html` holds the page and the muscle SVG.
- `js/app.js` holds the body map page logic; `workout.html` + `js/workout.js` are workout mode and history; `js/common.js` is shared (theme, offline cache).
- Saved data (localStorage): `gym-body-map-v1` plan, `gym-body-map-session` workout in progress, `gym-body-map-history`, `gym-body-map-unit`, `gym-body-map-rest`, `gym-body-map-theme`. Keep these names, or users lose their data.
- `data/exercises.js` and `data/programs.js` hold the content.
- `sw.js` is generated: run `python tools/make_sw.py` after adding or removing files, and bump `VERSION` there. On every release also bump the `?v=` number on the css and js links in both HTML pages.

**Run:** `python -m http.server 8000`.

**Deploy:**
- GitHub Pages via `.github/workflows/pages.yml`
- or Cloudflare Pages with no build command and output `/`

**Rules:**
- Exercise photos and steps come only from Free Exercise DB (public domain).
- Programs: only free community programs with credit, or our own templates. Never paid or celebrity programs.
- Keep it working at 390 px wide and in dark mode.
- Values from data go through `esc()` before they reach HTML.
- New ideas go to `ROADMAP.md`. Every change gets a line in `CHANGELOG.md`.
