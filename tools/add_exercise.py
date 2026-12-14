"""Adds an exercise from Free Exercise DB (public domain) to the app.

    python tools/add_exercise.py "Dumbbell Flyes" chest

It downloads the two photos into img/, then prints the lines to paste into data/exercises.js:
one into EXTRA under the muscle you named, and one into INFO.
Muscle keys: chest shoulders biceps triceps forearms abs obliques back traps lowerback glutes quads hamstrings calves
Search names at https://github.com/yuhonas/free-exercise-db (dist/exercises.json)."""
import io, json, sys, urllib.request, pathlib
from PIL import Image  # pip install pillow

BASE = "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/"
EQUIP = {"barbell": "Barbell", "dumbbell": "Dumbbells", "cable": "Cable", "machine": "Machine", "body only": "Bodyweight",
         "kettlebells": "Kettlebell", "e-z curl bar": "EZ bar", "bands": "Band", None: "Bodyweight"}

def main():
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    name, muscle = sys.argv[1], sys.argv[2]
    data = json.load(urllib.request.urlopen(BASE + "dist/exercises.json"))
    match = next((x for x in data if x["name"].lower() == name.lower()), None)
    if not match:
        close = [x["name"] for x in data if name.lower().split()[0] in x["name"].lower()][:10]
        sys.exit(f"Not found: {name}. Close matches: {close}")
    root = pathlib.Path(__file__).resolve().parent.parent
    files = []
    for k, path in enumerate(match["images"][:2]):
        out = root / "img" / f"{match['id']}_{k}.webp"
        im = Image.open(io.BytesIO(urllib.request.urlopen(BASE + "exercises/" + path).read())).convert("RGB")
        im.thumbnail((420, 420))
        im.save(out, "WEBP", quality=70)
        files.append(f"img/{out.name}")
    compound = (match.get("mechanic") or "compound") == "compound"
    sets, load = ("4 × 6–8", "heavy") if compound and match["equipment"] == "barbell" else \
                 ("3 × 8–12", "moderate") if compound else ("3 × 10–12", "moderate")
    also = ", ".join(match["secondaryMuscles"][:3])
    cue = f"Also works {also}." if also else "Focuses on the target muscle."
    print(f"\nAdd to EXTRA[{json.dumps(muscle)}]:")
    print("    " + json.dumps([match["name"], EQUIP.get(match["equipment"], str(match["equipment"]).title()), sets, load, cue], ensure_ascii=False) + ",")
    print("\nAdd to INFO:")
    print("  " + json.dumps(match["name"]) + ": " + json.dumps({"img": files, "steps": match["instructions"][:4], "src": match["name"]}, ensure_ascii=False) + ",")
    print("\nThen run  python tools/make_sw.py  so the new photos work offline.")

if __name__ == "__main__":
    main()
