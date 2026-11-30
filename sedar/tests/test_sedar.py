"""AI Sedar's tests. The licence rules are tested with sample answers from Commons; the game is played end to end with test pictures,
generated here, standing in for real photos and AI pictures.
Run:  pip install pytest playwright pillow && python -m playwright install chromium && pytest -q tests"""
import functools, http.server, json, shutil, sys, threading
from pathlib import Path
import pytest
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
import build_credits as bc  # noqa: E402

AXE = next((p for p in (Path("/tmp/axe.js"), ROOT / "node_modules" / "axe-core" / "axe.min.js") if p.exists()), None)


# ---- the licence rules -------------------------------------------------------------------------------------------------
@pytest.mark.parametrize("name,ok", [("CC0", True), ("Public domain", True), ("PD-US", True), ("CC BY 4.0", True), ("CC BY-SA 3.0", True),
                                     ("CC-BY-SA-4.0", True), ("GFDL", False), ("CC BY-NC 4.0", False), ("", False), ("All rights reserved", False)])
def test_only_free_licences_are_allowed(name, ok):
    assert bc.allowed_licence(name) is ok


def test_titles_and_authors_are_cleaned():
    assert bc.commons_title("https://commons.wikimedia.org/wiki/File:Harbour_at_dusk.jpg") == "File:Harbour at dusk.jpg"
    assert bc.commons_title("Market.jpg") == "File:Market.jpg"
    assert bc.plain('<a href="//commons.wikimedia.org/wiki/User:Ann">Ann Lee</a> &amp; friends') == "Ann Lee & friends"


def page(licence="CC BY 4.0", templates=None, missing=False):
    if missing:
        return {"title": "File:Gone.jpg", "missing": ""}
    p = {"title": "File:Harbour at dusk.jpg", "imageinfo": [{"thumburl": "https://upload.example/thumb.jpg", "descriptionurl": "https://commons.wikimedia.org/wiki/File:Harbour_at_dusk.jpg",
         "extmetadata": {"LicenseShortName": {"value": licence}, "LicenseUrl": {"value": "https://creativecommons.org/licenses/by/4.0"},
                         "Artist": {"value": '<a href="x">Ann Lee</a>'}, "ObjectName": {"value": "Harbour at dusk"}}}]}
    if templates:
        p["templates"] = templates
    return p


def test_a_free_photo_is_kept_with_its_credit():
    e, why = bc.entry_from_page(page(), "2026-12-01", {"clue": "Look at the reflections"})
    assert why is None and e["kind"] == "real" and e["author"] == "Ann Lee" and e["licence"] == "CC BY 4.0"
    assert e["file"] == "images/real/harbour-at-dusk.jpg" and e["changes"] == "resized" and e["clue"] == "Look at the reflections"


@pytest.mark.parametrize("p,reason", [(page(licence="GFDL"), "licence not allowed"), (page(templates=[{"title": "Template:Personality rights"}]), "personality rights"),
                                      (page(missing=True), "not found")])
def test_unsuitable_photos_are_refused(p, reason):
    e, why = bc.entry_from_page(p, "2026-12-01")
    assert e is None and reason in why


def test_ai_pictures_need_a_note_saying_how_they_were_made(tmp_path, monkeypatch):
    (tmp_path / "images" / "ai").mkdir(parents=True)
    Image.new("RGB", (10, 10)).save(tmp_path / "images" / "ai" / "a.png")
    Image.new("RGB", (10, 10)).save(tmp_path / "images" / "ai" / "b.png")
    (tmp_path / "images" / "ai" / "a.json").write_text(json.dumps({"tool": "Test generator", "made": "2026-12-01"}))
    monkeypatch.setattr(bc, "ROOT", tmp_path)
    ok, problems = bc.ai_entries()
    assert [e["file"] for e in ok] == ["images/ai/a.png"] and "b.png" in problems[0]


# ---- the game, with test pictures --------------------------------------------------------------------------------------
def make_test_set(folder, reals=6, ais=6):
    """Copies the app, and gives it labelled test pictures: blue for "real", orange for "AI", so a test can tell which is which."""
    shutil.copytree(ROOT, folder, ignore=shutil.ignore_patterns("tests", "images", "credits.json", "__pycache__"))
    (folder / "images").mkdir()
    imgs = []
    for kind, n, colour in (("real", reals, (60, 120, 200)), ("ai", ais, (230, 120, 40))):
        for i in range(n):
            f = f"images/{kind}-{i}.png"
            im = Image.new("RGB", (600, 400), colour); ImageDraw.Draw(im).text((20, 20), f"{kind} {i}", fill=(255, 255, 255)); im.save(folder / f)
            imgs.append({"file": f, "kind": kind, "title": f"{kind} {i}", "alt": f"test picture {kind} {i}",
                         **({"author": "Ann Lee", "licence": "CC BY 4.0", "licence_url": "https://creativecommons.org/licenses/by/4.0",
                             "source": "https://commons.wikimedia.org/wiki/File:Test.jpg", "changes": "resized"} if kind == "real" else {"tool": "Test generator", "made": "2026-12-01"})})
    (folder / "credits.json").write_text(json.dumps({"images": imgs}))
    return folder


def serve(folder):
    h = functools.partial(type("Q", (http.server.SimpleHTTPRequestHandler,), {"log_message": lambda *a: None}), directory=str(folder))
    s = http.server.ThreadingHTTPServer(("127.0.0.1", 0), h); threading.Thread(target=s.serve_forever, daemon=True).start()
    return s, f"http://127.0.0.1:{s.server_address[1]}/index.html"


@pytest.fixture(scope="module")
def site(tmp_path_factory):
    s, url = serve(make_test_set(tmp_path_factory.mktemp("sedar") / "sedar"))
    yield url
    s.shutdown()


@pytest.fixture(scope="module")
def pw():
    with sync_playwright() as p:
        b = p.chromium.launch(); yield b; b.close()


def new(pw, w=390, h=700, scheme="light"):
    ctx = pw.new_context(viewport={"width": w, "height": h}, color_scheme=scheme, locale="en-GB")
    return ctx, ctx.new_page()


def axe(p):
    if not AXE:
        return []
    p.add_script_tag(content=AXE.read_text())
    return p.evaluate("axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa']}}).then(r=>r.violations.map(v=>v.id+': '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | ')))")


def kind_on_screen(p):
    return "real" if "real" in p.get_attribute(".card img", "src") else "ai"


def play(p, strategy):
    """Plays a whole game. strategy(kind) returns (answer, confidence)."""
    p.click("#start")
    for _ in range(10):
        p.wait_for_selector("#pickReal")
        said, sure = strategy(kind_on_screen(p))
        p.click("#pickReal" if said == "real" else "#pickAi")
        p.click(f"[data-sure='{sure}']")
        p.click("#next")
    p.wait_for_selector(".score")


def test_without_enough_pictures_it_shows_how_to_add_them(pw):
    s, url = serve(ROOT)                                       # the real folder: no real photos yet
    ctx, p = new(pw); p.goto(url); p.wait_for_selector("h1")
    assert "Add pictures to start" in p.inner_text("h1") and "build_credits.py" in p.inner_text("main")
    ctx.close(); s.shutdown()


def test_a_perfect_player_is_told_they_were_well_calibrated(pw, site):
    ctx, p = new(pw); p.goto(site)
    play(p, lambda kind: (kind, 100))
    assert "10 of 10 right" in p.inner_text(".score") and "matched your accuracy" in p.inner_text("main")
    ctx.close()


def test_an_overconfident_player_sees_the_lesson(pw, site):
    ctx, p = new(pw); p.goto(site)
    flip = {"n": 0}
    def half_wrong(kind):
        flip["n"] += 1
        return (kind if flip["n"] % 2 else ("ai" if kind == "real" else "real")), 90
    play(p, half_wrong)
    text = p.inner_text("main")
    assert "5 of 10 right" in text and "When you were very sure, you were right 50% of the time" in text and "more confident than accurate" in text
    ctx.close()


def test_a_game_is_balanced_between_real_and_ai(pw, site):
    ctx, p = new(pw); p.goto(site); p.wait_for_selector("#start"); p.click("#start")
    kinds = p.evaluate("window.__sedar.game().items.map(i => i.kind)")
    assert len(kinds) == 10 and kinds.count("real") == 5 and kinds.count("ai") == 5
    ctx.close()


def test_swiping_right_means_real_and_left_means_ai(pw, site):
    ctx, p = new(pw); p.goto(site); p.wait_for_selector("#start"); p.click("#start"); p.wait_for_selector("#card")
    box = p.locator("#card").bounding_box(); y = box["y"] + box["height"] / 2
    p.mouse.move(box["x"] + box["width"] / 2, y); p.mouse.down(); p.mouse.move(box["x"] + box["width"] * 0.95, y, steps=8); p.mouse.up()
    p.wait_for_selector("[data-sure]")
    assert "Real" in p.inner_text(".hero p")                    # the screen confirms which way she chose
    ctx.close()
    ctx, p = new(pw); p.goto(site); p.wait_for_selector("#start"); p.click("#start"); p.wait_for_selector("#card")
    p.keyboard.press("ArrowLeft"); p.wait_for_selector("[data-sure]")
    assert p.inner_text(".hero p") == "AI"
    ctx.close()


def test_every_reveal_says_how_the_picture_was_made(pw, site):
    ctx, p = new(pw); p.goto(site); p.wait_for_selector("#start"); p.click("#start"); p.wait_for_selector("#pickReal")
    kind = kind_on_screen(p); p.click("#pickReal"); p.click("[data-sure='70']")
    made = p.inner_text(".made")
    assert ("Ann Lee" in made and "CC BY 4.0" in made and "resized" in made) if kind == "real" else ("Made with Test generator" in made)
    ctx.close()


def test_malay_throughout_and_the_choice_is_remembered(pw, site):
    ctx, p = new(pw); p.goto(site); p.wait_for_selector("#lang"); p.click("#lang")
    assert "Asli atau AI?" in p.inner_text("h1")
    p.close(); p = ctx.new_page(); p.goto(site); p.wait_for_selector("h1")
    assert "Asli atau AI?" in p.inner_text("h1")
    p.click("#start"); p.wait_for_selector("#pickReal")
    assert "Asli →" in p.inner_text("#pickReal")
    ctx.close()


def test_the_credits_screen_lists_every_picture(pw, site):
    ctx, p = new(pw); p.goto(site); p.wait_for_selector("#credits"); p.click("#credits")
    assert p.locator(".credits li").count() == 12 and "Wikimedia Commons" in p.inner_text(".credits")
    ctx.close()


@pytest.mark.parametrize("w,h", [(390, 700), (360, 640)])
def test_the_choices_fit_without_scrolling(pw, site, w, h):
    ctx, p = new(pw, w, h); p.goto(site); p.wait_for_selector("#start")
    assert p.locator("#start").bounding_box()["y"] + p.locator("#start").bounding_box()["height"] <= h
    p.click("#start"); p.wait_for_selector("#pickReal")
    b = p.locator("#pickReal").bounding_box()
    assert b["y"] + b["height"] <= h, "the picture and both choices must fit on one screen"
    ctx.close()


@pytest.mark.parametrize("scheme", ["light", "dark"])
def test_every_screen_is_accessible(pw, site, scheme):
    ctx, p = new(pw, scheme=scheme); p.goto(site); p.wait_for_selector("#start")
    found = {"start": axe(p)}
    p.click("#start"); p.wait_for_selector("#pickReal"); found["round"] = axe(p)
    p.click("#pickReal"); p.wait_for_selector("[data-sure]"); found["how sure"] = axe(p)
    p.click("[data-sure='90']"); p.wait_for_selector("#next"); found["reveal"] = axe(p)
    for _ in range(9):
        p.click("#next"); p.wait_for_selector("#pickAi"); p.click("#pickAi"); p.click("[data-sure='50']")
    p.click("#next"); p.wait_for_selector(".score"); found["results"] = axe(p)
    p.click("#home"); p.click("#credits"); found["credits"] = axe(p)
    assert all(v == [] for v in found.values()), found
    ctx.close()
