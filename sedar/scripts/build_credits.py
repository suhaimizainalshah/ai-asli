"""Builds AI Sedar's image set and its credits.json: the answer key and the licence record in one file.

REAL photos come from Wikimedia Commons. List the files you have chosen in images/commons-list.txt (one per line: "File:Name.jpg",
"Name.jpg" or a Commons link). For each one, this script asks Commons for the licence, the author and a 1200-pixel copy, and:
  - keeps it only if the licence is public domain, CC0, CC BY or CC BY-SA (Commons allows no "non-commercial" licences, and
    GFDL-only files are refused, because they would need the whole licence text in the app);
  - refuses it if Commons marks it with the "Personality rights" warning (an identifiable person who has not agreed to every use);
  - records the author, licence, licence link and source page, and that the copy was resized.
Optional notes for a photo (alt text, a clue, its subject) go in images/real-notes.json, keyed by the Commons file name.

AI pictures go in images/ai/, each with a .json note beside it with the same name, saying how it was made, e.g.
  images/ai/harbour.png  +  images/ai/harbour.json  {"tool": "Stable Diffusion XL", "made": "2026-12-01", "author": "AI Benar Advisory",
                                                     "title": "A harbour at dusk", "alt": "...", "clue": "...", "subject": "harbour"}
Give the AI pictures the SAME KINDS of subjects as the real ones, so players cannot guess from the topic alone.

Run in a Codespace (it needs the internet):   python scripts/build_credits.py
Only rebuild credits, without downloading:     python scripts/build_credits.py --offline
"""
import argparse
import datetime
import html
import json
import re
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent            # the sedar/ folder
API = "https://commons.wikimedia.org/w/api.php"
UA = "AI-Sedar/1.0 (https://aibenar.dev/ai-asli/sedar/; a classroom game about AI images)"   # Wikimedia asks every tool to identify itself
ALLOWED = re.compile(r"^(public domain|pd\b|cc0|cc[ -]by(-sa)?[ -]\d(\.\d)?)", re.I)
IMAGE_TYPES = (".jpg", ".jpeg", ".png", ".webp")


def allowed_licence(short_name):
    """True for public domain, CC0, CC BY and CC BY-SA (any version). False for GFDL-only and anything else."""
    return bool(ALLOWED.match((short_name or "").strip()))


def plain(text):
    """Commons gives the author as HTML (often a link): keep only the words."""
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", "", text or ""))).strip()


def commons_title(line):
    """Accepts "File:Name.jpg", "Name.jpg", or a Commons link; returns "File:Name.jpg"."""
    line = line.strip()
    if "commons.wikimedia.org" in line:
        line = urllib.parse.unquote(line.rsplit("/", 1)[-1])
    line = line.replace("_", " ")
    return line if line.lower().startswith("file:") else "File:" + line


def entry_from_page(page, retrieved, notes=None):
    """Turns one page of Commons' answer into a credits entry, or returns (None, reason) if the file must be refused."""
    if "missing" in page:
        return None, "not found on Commons"
    info = (page.get("imageinfo") or [{}])[0]
    meta = info.get("extmetadata", {})
    short = meta.get("LicenseShortName", {}).get("value", "")
    if not allowed_licence(short):
        return None, f"licence not allowed: {short or 'unknown'}"
    if page.get("templates"):
        return None, "marked with Commons' personality rights warning"
    name = page["title"].split(":", 1)[1]
    ext = Path(name).suffix.lower() if Path(name).suffix.lower() in IMAGE_TYPES else ".jpg"
    safe = re.sub(r"[^a-z0-9]+", "-", Path(name).stem.lower()).strip("-")[:60] + ext
    e = {"file": f"images/real/{safe}", "kind": "real", "title": plain(meta.get("ObjectName", {}).get("value", "")) or Path(name).stem,
         "author": plain(meta.get("Artist", {}).get("value", "")) or "unknown", "licence": short,
         "licence_url": meta.get("LicenseUrl", {}).get("value", ""), "source": info.get("descriptionurl", ""),
         "retrieved": retrieved, "changes": "resized", "_download": info.get("thumburl") or info.get("url")}
    e.update({k: v for k, v in (notes or {}).items() if k in ("alt", "clue", "subject", "title")})
    return e, None


def ask_commons(titles):
    q = {"action": "query", "format": "json", "titles": "|".join(titles), "prop": "imageinfo|templates",
         "iiprop": "url|extmetadata|mime", "iiurlwidth": "1200", "tltemplates": "Template:Personality rights"}
    req = urllib.request.Request(API + "?" + urllib.parse.urlencode(q), headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=30) as r:
        return list(json.load(r)["query"]["pages"].values())


def download(url, path):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=60) as r:
        path.write_bytes(r.read())


def ai_entries():
    out, problems = [], []
    for img in sorted((ROOT / "images" / "ai").glob("*")):
        if img.suffix.lower() not in IMAGE_TYPES:
            continue
        note = img.with_suffix(".json")
        if not note.exists():
            problems.append(f"{img.name}: no .json note saying how it was made")
            continue
        n = json.loads(note.read_text(encoding="utf-8"))
        if not n.get("tool"):
            problems.append(f"{img.name}: its note does not name the AI tool")
            continue
        out.append({"file": f"images/ai/{img.name}", "kind": "ai", "title": n.get("title", img.stem), "tool": n["tool"], "made": n.get("made", ""),
                    "author": n.get("author", ""), **{k: n[k] for k in ("alt", "clue", "subject", "prompt") if k in n}})
    return out, problems


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--offline", action="store_true", help="do not contact Commons; keep the real photos already recorded")
    a = ap.parse_args()
    (ROOT / "images" / "real").mkdir(parents=True, exist_ok=True)
    old = json.loads((ROOT / "credits.json").read_text(encoding="utf-8")) if (ROOT / "credits.json").exists() else {"images": []}
    reals = [i for i in old.get("images", []) if i.get("kind") == "real"]
    if not a.offline:
        lines = [l for l in (ROOT / "images" / "commons-list.txt").read_text(encoding="utf-8").splitlines() if l.strip() and not l.strip().startswith("#")]
        notes = json.loads((ROOT / "images" / "real-notes.json").read_text(encoding="utf-8")) if (ROOT / "images" / "real-notes.json").exists() else {}
        today, reals = datetime.date.today().isoformat(), []
        titles = [commons_title(l) for l in lines]
        for start in range(0, len(titles), 20):                      # Commons answers up to 50 titles at once; 20 is gentle
            for page in ask_commons(titles[start:start + 20]):
                e, why = entry_from_page(page, today, notes.get(page.get("title", "").split(":", 1)[-1]))
                if not e:
                    print(f"  refused {page.get('title')}: {why}")
                    continue
                download(e.pop("_download"), ROOT / e["file"])
                print(f"  kept {e['file']} ({e['licence']}, {e['author']})")
                reals.append(e)
                time.sleep(1)                                        # one request at a time, as Wikimedia asks
    ais, problems = ai_entries()
    for p in problems:
        print("  AI picture skipped:", p)
    images = sorted(reals, key=lambda i: i["file"]) + ais
    (ROOT / "credits.json").write_text(json.dumps({"_about": "Built by scripts/build_credits.py. Real photos: Wikimedia Commons, under the licence shown. "
                                                   "AI pictures: made for AI Sedar, with how each was made.", "images": images}, indent=1, ensure_ascii=False) + "\n",
                                       encoding="utf-8")
    print(f"credits.json: {len(reals)} real photos, {len(ais)} AI pictures")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
