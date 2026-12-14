# Notes for Claude

**What it is:** a static web app (no build step). Gym body map, exercise library, week planner and programs. Part of the furkanbayar.com projects.

**Files:**
- `index.html` holds the page and the muscle SVG.
- `js/app.js` holds the logic.
- `data/exercises.js` and `data/programs.js` hold the content.
- `sw.js` is generated: run `python tools/make_sw.py` after adding or removing files, and bump `VERSION` there.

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
