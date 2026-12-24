<img src="icons/logo.svg" alt="AI Asli logo" width="80" height="80">

# AI Asli: AI Text, Image and Video Checker

*Asli* is Malay for “genuine”. AI Asli is a Chrome extension that spots **AI slop**: it highlights writing, images, GIFs and videos that are likely AI-generated, explains why when you hover, and checks your own writing with tips to make it sound more like you. Everything runs in your browser: no AI Asli servers, no accounts, no tracking.

Made by [AI Benar Advisory](https://suhaimizainalshah.github.io/AI-Benar-Advisory/) — independent AI compliance and governance support for the EU, Vietnam, South Korea and ASEAN.

| Colour | Likelihood |
|---|---|
| Yellow | 51–64% (possibly AI) |
| Translucent orange | 65–79% (likely AI) |
| Pink | 80% and above (very likely AI) |

Only items scoring **above 50%** are highlighted; you can raise the threshold in Settings. Content the page itself labels as AI-generated gets a green edge instead of a colour band: see [Machine-readable AI marking](#machine-readable-ai-marking-eu-ai-act-article-502) below.

## Machine-readable AI marking (EU AI Act, Article 50(2))
From 2 August 2026, providers of AI systems must mark AI-generated output in a machine-readable format, so it can be detected as artificially generated (Article 50(2); the grace period for systems already on the market before 2 August 2026 ended 2 December 2026). AI Asli reads the mark three ways, and shows it as **Marked**, never as a percentage, because a mark is a label the provider put there, not a style guess:
- **On the page:** an element labelled `data-ai-generated="true"` (the way SHEworks marks its answers, for example). AI Asli outlines it in green and says so on hover; items labelled `data-ai-generated="false"` are counted as marked human-made, not flagged.
- **In the page's metadata:** a [`digitalSourceType`](https://schema.org/digitalSourceType) of `trainedAlgorithmicMedia` (made by AI) or `compositeWithTrainedAlgorithmicMedia` (edited with AI) in JSON-LD or microdata, or an `ai-generated` meta tag set to true. These are listed in the popup, because there is often nothing on the page to outline.
- **In network replies:** a reply the page receives while you scan can carry `"ai_generated": true` in its JSON. In Manifest V3 `chrome.webRequest` cannot read a reply body, so AI Asli loads a small hook (`network-hook.js`) into the page itself when you scan, which watches the page's own `fetch` and `XMLHttpRequest` calls and reports only replies carrying the mark. It never changes a request or a reply, reads the reply on your device, and keeps only the address of a reply that was marked.

**Limits:** replies sent before you start scanning are not seen, so content already on the page is covered by the page check instead. And the absence of a mark means nothing: most AI content on the web is unmarked, and a mark is only as honest as the provider that put it there.

## How images were made: context labels
Besides evidence of AI generation, AI Asli reads the standard IPTC “digital source type” labels that explain how an image was made, and shows them as reasons without raising the AI score: **edited by a person**, **algorithmically enhanced** (such as background removal), and **captured with a camera** (which lowers the score). It also recognises images saved with **Little Light Lit**, which writes these labels honestly, lists any AI-assisted steps, and never removes an AI label that came with the original photo.
Also recognised: *composite of real captures*, *composite of elements* and *digital creation*. A picture that contains an AI-generated element is scored on its own label (*edited with AI*), with the AI ingredient listed as a separate reason.

When an image carries a Content Credentials (C2PA) manifest, AI Asli reads the manifest itself — not just the metadata string — and reports who signed it and what digital source type it declares (for example, created by AI, edited with AI, or captured with a camera). That claim is shown as a reason, with the signer named. The signature **is** cryptographically verified on your device (see the next section), and the signer is checked against the bundled C2PA trust list. Even so, a verified manifest is evidence about provenance, not proof that the content is true: the score stays an estimate.


## Content Credentials (C2PA): verified on your device
Content Credentials are signed records, defined by the Coalition for Content Provenance and Authenticity (C2PA), that say how a file was made: by a camera, an editing app or an AI generator. AI Asli now **verifies** them with the official open-source C2PA library (`@contentauth/c2pa-web` 0.16.0, MIT), running in a hidden extension page because content scripts cannot run WebAssembly.

**What it checks**
- **The signature**, and that **the file still matches it**. A mismatch means the file was changed after signing, or the credentials were **copied from another file** (“provenance transference”). AI Asli then says the credentials can’t be trusted.
- **Who signed it**, against a bundled copy of the **C2PA Conformance Program trust list** (`c2pa/trust/`, CC BY 4.0). Files signed by anyone else are shown as “signer not on the trust list”.
- **What the credentials declare:** created by AI, edited with AI, includes AI-generated ingredients, or captured with a camera, plus the tool used and the edit actions. Verified declarations count for more than anything else AI Asli reads.
- **Images and videos** (including MP4), on pages you scan and in **Check a file’s Content Credentials** in the popup, for files people send you.

**Privacy:** everything runs on your device. AI Asli does **not** fetch credentials stored online (a file can point to a server; fetching would tell that server which file you are viewing), and it does **not** make certificate revocation (OCSP) lookups. To verify against the whole file, it reads the complete file, but only after the quick scan has found credentials, and only up to 60 MB (15 MB when read through the page).

**What a result does not mean** (and the extension says so):
- **No credentials is not evidence either way.** Many platforms strip them on upload, screenshots and re-saves remove them, and some tools exist specifically to remove them. Treating absence as suspicious only works where everyone keeps credentials, which is not today’s web.
- **A valid signature is not proof the content is true.** It shows who signed it and that nothing changed since.
- **Revocation is not checked**, and in the current specification the **timestamp is not covered by the signature**, so signing dates are the signer’s claim. Signed files can also **stop verifying when certificates expire**, without the file changing.
- Invisible watermarks and fingerprints (“soft bindings”), which can survive metadata removal, are not checked.

**Research this follows**
- Golaszewski, Krawetz, Sherman, Zieglar and Matukumalli (2026), *Verifying Provenance of Digital Media: Security Analysis of C2PA and its Implementation*, IACR Cryptology ePrint Archive 2026/804 (University of Maryland, Baltimore County; Hacker Factor; National Security Agency), and the companion paper *Why the C2PA Specifications Fall Short*, arXiv:2604.24890: platforms remove credentials; timestamps can be replaced; many validators mishandle revocation; signed media can expire.
- World Privacy Forum (2025), *Privacy, Identity and Trust in C2PA*: metadata stripping as the main obstacle, and privacy trade-offs of remote manifests.
- Reviews of deepfake defences (for example, *A Review of Tools and Technologies to Combat Deepfakes*, Information 17(4):347, 2026) on manifest stripping and transference, and work on watermark robustness (arXiv:2603.12949) on combining signed metadata with in-content signals.

**Maintenance:** on every update, refresh `c2pa/trust/*.pem` from the C2PA Conformance Program and check for a newer `@contentauth/c2pa-web` release at least two weeks old (see `c2pa/README.md`).

## Use it fairly
AI Asli gives an **estimate from patterns, not proof**. Research has found that style-based detectors flag people writing in a second language, and very formal or templated writing, more often than others (Liang et al., 2023, *GPT detectors are biased against non-native English writers*, Patterns 4(7)). So:
- **Never use a score as the sole basis** for academic, employment or disciplinary decisions.
- Treat a high score as a prompt for a conversation, not a verdict.
- Remember that people edit AI drafts and AI edits human drafts: most writing is a mix.
This notice appears with every writing check, in the welcome guide, and in the detector’s code.

## Features
- **This page:** scan with one click or **Alt+Shift+S**. You get an overall score ring, counts by colour, and a list of the most AI-like passages and media; click any item to jump to it on the page.
- **Machine-readable AI marking:** content the page labels as AI-generated under the EU AI Act (Article 50(2)) is shown as **Marked**, in green: read from the page itself (`data-ai-generated="true"`) and from replies the page receives while you scan (`"ai_generated": true` in JSON). See the section above.
- **Leftover chatbot code:** `oaicite`, `turn0search0` and unfilled `INSERT_SOURCE_URL` placeholders show text was pasted from a chatbot, in any language and at any length. A link tagged `utm_source=chatgpt.com` is only noted, because it shows where the link came from, not who wrote the text.
- **Knows when it can't judge:** the writing style signs are English habits. Text in other languages gets no style score and is checked only for leftover chatbot text.
- **Hover explanations:** every highlight shows its likelihood and the top reasons, such as overused chatbot phrases, uniform sentence rhythm, "It's not just X, it's Y" templates, stacked "Moreover/Furthermore" openers, em-dash habits, or leftover chatbot text ("I hope this helps").
- **Giveaway phrases underlined** inside flagged passages.
- **Images, GIFs and videos:** flagged when there is evidence of AI generation: Content Credentials (C2PA) or IPTC "trained algorithmic media" labels, Stable Diffusion or ComfyUI settings, generator names in metadata (Midjourney, DALL·E, Firefly, Imagen, Flux and others), links to AI image services, typical generator image sizes, and "AI-generated" labels nearby. Camera details lower the score. Each flagged item gets a badge and hover reasons.
- **Right-click any image or video** and choose *Check this image or video with AI Asli* for a detailed result, including what was checked when no evidence is found.
- **Image services:** many sites (Substack, WordPress, Next.js sites, Cloudflare, Cloudinary and others) re-compress images, which removes hidden AI labels. Where the service keeps the original file's address, AI Asli checks the original too.
- **Check writing:** paste any text, including your own draft, to see how AI-like it reads, the share of AI-like sentences, a sentence-by-sentence colour view, giveaway words with plain alternatives, and tips to make it sound like you. "Swap stock words" makes safe one-for-one replacements, with undo.
- **Right-click** selected text to check just that passage.
- **Weekly summary** of your scans, stored only on your device.
- **Settings:** threshold, phrase underlining, media checks, keep checking as the page loads more, deeper image metadata checks, automatic scanning, and sites never to scan.
- **Welcome page** with a live demo on first install.
- **Classroom game** (`classroom/index.html`): **Mana Asli?** (Malay for “Which is genuine?” or “Where’s the original?”), a game to spot the AI: students guess which passages and pictures are AI-made, then discuss the clues. Human passages are public-domain classics; the AI ones lean on chatbot habits on purpose. Linked from the welcome page.

## Tests
`node --test 'tests/*.test.js'` (Node 22 or later, nothing to install) checks the writing and image detectors.

## Honest limits
- **Text:** the score is a style estimate, not proof. No detector can reliably prove text is AI-written, and style signals also appear in formal writing and in writing by people using a second language. Don't use it as the sole basis for judging anyone.
- **Other languages:** style is judged in English only. A passage in another language is left out of the page estimate. Very short or mixed-language text can be put in the wrong group.
- **No signs is not proof of a human:** edited AI writing often shows no signs, so AI Asli says "No strong AI signs found", not "human-written".
- **Media:** AI Asli only finds *evidence* AI media carries. Most AI images online have their metadata removed, and invisible watermarks such as SynthID can't be read by an extension, so "no evidence" doesn't mean human-made. A Content Credentials manifest is cryptographically verified on your device (signature, file match and signer trust, as described above), but a valid signature only shows who signed it and that the file has not changed since: it is evidence about provenance, not proof that the content is true, so it is a reason to look closer, not a verdict.
- **Marking:** a machine-readable AI mark is a label the provider put there, and the absence of one means nothing: most AI content on the web is unmarked. Network replies are only seen from when you start scanning.

## Try it locally (2 minutes)
1. Download or clone this repository.
2. Open `chrome://extensions` in Chrome.
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and choose this folder.
5. Pin AI Asli from the puzzle-piece menu and click it on any article.

Works in Chrome, Edge, Brave, Arc and other Chromium browsers.

## AI Sedar: real or AI?
A picture game beside the classroom game, at **aibenar.dev/ai-asli/sedar/**. Swipe right for real, left for AI, then say how sure you
are. At the end, AI Sedar shows how well your confidence matched your accuracy: most people are more confident than accurate, and
seeing that is the lesson. Real photos come from Wikimedia Commons, with their licences checked by `sedar/scripts/build_credits.py`;
AI pictures are made and labelled by the project. It is a web app, not part of the extension, and nothing a player does leaves the
device. Details: [sedar/README.md](sedar/README.md).

## Files
```
manifest.json     extension settings (Manifest V3)
detector.js       text scoring, sentence analysis, giveaway phrases and word swaps
media.js          image, GIF and video evidence checks
content.js        page scanning, highlights, media badges and hover explanations
network-hook.js   watches the page's own fetch and XMLHttpRequest replies for the machine-readable AI mark ("ai_generated": true); runs in the page itself, loaded on scan
content.css       highlight colours, badges and tooltip styles
background.js     badge, right-click menu, shortcut, media metadata, history, auto-scan
popup.html/js     the toolbar panel: This page, Check writing, Settings
welcome.html/js   first-run page with a live demo (demo/ holds its sample images)
privacy.html      privacy policy
c2pa/             Content Credentials verifier: hidden page, official C2PA library, C2PA trust lists
classroom/        Mana Asli?, the classroom game (index.html, game.js and share.js; uses detector.js and media.js)
sedar/            AI Sedar, the real-or-AI picture game: a web app, NOT part of the extension (see sedar/README.md)
icons/            16, 32, 48 and 128 px icons
store/            Web Store screenshots, promo tile and listing text
```

## Publish on the Chrome Web Store
1. **Register as a developer** at the Chrome Web Store Developer Dashboard with your Google account and pay the one-time registration fee.
2. **Zip the extension**: select the extension files (everything except `store/`, `sedar/`, `tests/`, `README.md` and `LICENSE`) and compress them so `manifest.json` sits at the top of the zip. `sedar/` is a separate web app, with its own pictures, and must not go into the extension.
3. In the dashboard, click **New item** and upload the zip.
4. **Store listing**: copy the name, summary, description and permission reasons from `store/STORE_LISTING.md`, and upload the three 1280×800 screenshots and the 440×280 promo tile from `store/`.
5. **Privacy practices**: state the single purpose ("highlights likely AI-generated writing on web pages"), justify each permission (wording is in `privacy.html`), and declare that you collect no user data.
6. **Privacy policy URL**: https://github.com/suhaimizainalshah/ai-asli/blob/main/privacy.html
7. **Submit for review**. Reviews usually take a few days; narrow permissions like these help.
8. To update later, raise `version` in `manifest.json`, zip again and upload.

## Host the code on GitHub
1. Create a public repository called `ai-asli`.
2. Upload every file in this folder (keep the `icons` folder).
3. Optional: Releases → Draft a new release → attach the zip so people can install it with Load unpacked.

## Browsers and sites
- **Browsers:** works in Google Chrome 111 or later and other Chromium browsers. Brave, Opera, Vivaldi and Arc can install it from the Chrome Web Store; Microsoft Edge can too, or you can also publish it on Edge Add-ons. Firefox and Safari need separate versions.
- **Sites:** works on almost every website. Chrome doesn't let any extension run on its own pages (`chrome://`), the Chrome Web Store, other extensions' pages or its built-in PDF viewer. For files on your computer, turn on "Allow access to file URLs" in the extension's details.
- **Embedded content:** AI Asli scans the main page. Content inside embedded frames from other sites, such as some comment boxes and ads, isn't scanned.

## Licence
MIT. Contributions to the phrase list and scoring rules are welcome.

## Address bar
Type `asli` and press Enter to scan the page you’re on, `asli game` to open Mana Asli?, or `asli` followed by pasted text to check that writing straight away.
