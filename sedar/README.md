# AI Sedar: real or AI?

*Sedar* means “aware” in Malay. AI Sedar is a picture game by [AI Asli](../README.md), beside its classroom game, *Mana Asli?*.

**Swipe right** if you think a picture is a real photo, **left** if you think AI made it (or tap the buttons, or use the arrow keys),
then say **how sure you are**. After ten pictures, AI Sedar shows your **calibration**: how often you were right at each level of
confidence, for example *“When you were very sure, you were right 60% of the time.”* It ends with questions to talk about, for
classrooms. In English and Malay. Live at **aibenar.dev/ai-asli/sedar/**.

## The behavioural science
- **Overconfidence.** People tend to feel surer than their accuracy justifies, and spotting AI pictures is a strong case: today's
  AI pictures can fool most people's instincts. Seeing the gap between confidence and accuracy is the lesson.
- **Calibration.** Asking “how sure are you?” before revealing the answer, then comparing, is how calibration is measured and trained.
- **A boost, not a nudge.** Ralph Hertwig and Till Grüne-Yanoff distinguish nudges (changing the choice environment) from **boosts**
  (building people's own competence). AI Sedar is a boost: it leaves people better at judging, not steered.

## Pictures and credits
`credits.json` is both the **answer key** and the **licence record**. It is built by `scripts/build_credits.py`:
- **Real photos** come from **Wikimedia Commons**. List the files you have chosen in `images/commons-list.txt`, and the script, in a
  Codespace or on any computer with internet, downloads a 1200-pixel copy of each, and records its author, licence, licence link and
  source. It **keeps only public domain, CC0, CC BY and CC BY-SA files**, and **refuses any marked with Commons' “Personality rights”
  warning**. Optional alt text and clues go in `images/real-notes.json`.
- **AI pictures** go in `images/ai/`, each with a `.json` note beside it saying how it was made (`tool`, `made`, `author`, and
  optionally `title`, `alt`, `clue`, `subject`). The first one, a sunset from AI Asli's demo, carries its generator's settings inside
  the file, which AI Asli's Content Credentials check can reveal.
- **Give both kinds the same subjects** (harbours, markets, food, landscapes), so players cannot guess from the topic.
- **Avoid identifiable people, children, logos and recent news photos.**

The game needs at least two of each; until then, it shows these steps. Every picture is listed on the in-game **Image credits**
screen, with its author and licence, as CC BY asks.

```bash
cd sedar
python scripts/build_credits.py            # downloads and checks the Commons photos, adds the AI pictures, writes credits.json
python scripts/build_credits.py --offline  # rebuilds credits.json without downloading
```

## Privacy
Nothing a player does leaves the device: no accounts, no analytics, no tracking. The language choice is kept in the browser. It works
offline once visited, and its offline helper only looks after this folder.

## Language review
The Malay text is new, and should be reviewed by a native speaker before wide use.

## Tests
`pip install pytest playwright pillow && python -m playwright install chromium && pytest -q tests`: the licence rules and refusals,
and the whole game played with test pictures (swiping, keys, calibration, credits, Malay, fitting a phone screen, accessibility in
light and dark).
