/* AI Asli popup */
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const D = globalThis.AIAsliDetector;
const DEF = { threshold: 50, phrases: true, watch: true, media: true, auto: false, deep: false, skip: "" };
const ALL = { origins: ["<all_urls>"] };
const band = s => (s >= 80 ? "p" : s >= 65 ? "o" : s > 50 ? "y" : "n");
const COL = { y: "var(--y)", o: "var(--o)", p: "var(--p)", n: "var(--ok)" };
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
let tab = null;
function toast(m) { const t = $("#toast"); t.textContent = m; t.classList.add("show"); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("show"), 2200); }
function ring(score) {
  if (score == null) return `<div class="ring" role="img" aria-label="No score"><svg viewBox="0 0 84 84"><circle cx="42" cy="42" r="36" fill="none" stroke="var(--line)" stroke-width="9"/></svg><b><span>?</span></b></div>`;
  const r = 36, c = 2 * Math.PI * r, v = Math.max(2, score) / 100 * c, col = COL[band(score)];
  return `<div class="ring" role="img" aria-label="${score} percent"><svg viewBox="0 0 84 84"><circle cx="42" cy="42" r="${r}" fill="none" stroke="var(--line)" stroke-width="9"/><circle cx="42" cy="42" r="${r}" fill="none" stroke="${col}" stroke-width="9" stroke-linecap="round" stroke-dasharray="${v} ${c}"/></svg><b><span>${score}<small>%</small></span></b></div>`;
}

/* tabs */
$$(".tabs button").forEach(b => b.addEventListener("click", () => selectTab(b.id)));
$(".tabs").addEventListener("keydown", e => { const t = $$(".tabs button"), i = t.indexOf(document.activeElement); if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); const n = t[(i + (e.key === "ArrowRight" ? 1 : t.length - 1)) % t.length]; n.focus(); selectTab(n.id); } });
function selectTab(id) { $$(".tabs button").forEach(b => b.setAttribute("aria-selected", b.id === id)); $$("main section").forEach(s => (s.hidden = s.id !== id.replace("t-", "s-"))); chrome.storage.local.set({ lastTab: id }); if (id === "t-text") $("#txt").focus(); }

/* page tab */
async function injectAndScan() {
  const s = await chrome.storage.sync.get(DEF);
  await chrome.scripting.insertCSS({ target: { tabId: tab.id }, files: ["content.css"] });
  await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["detector.js", "media.js", "content.js"] });
  try { await chrome.scripting.executeScript({ target: { tabId: tab.id }, world: "MAIN", files: ["network-hook.js"] }); } catch {}
  return chrome.tabs.sendMessage(tab.id, { type: "scan", settings: s });
}
async function scan() {
  const btn = $("#scan"); btn.disabled = true; btn.textContent = "Scanning…";
  try { show(await injectAndScan()); } catch (e) { show({ error: String(e) }); }
  btn.disabled = false; btn.textContent = "Scan again"; week();
}
function show(st) {
  const r = $("#results"); r.hidden = false; $("#hero").hidden = true; $("#shortcut").hidden = true;
  if (!st || st.error) { r.innerHTML = `<div class="note">This page can’t be scanned. Chrome blocks extensions on its own pages and the Web Store.</div>`; return; }
  const m = st.media || { checked: 0, flagged: 0, items: [] };
  const mk = st.marked || { count: 0, human: 0, items: [] };
  const net = st.network || { count: 0, items: [] };
  const dec = st.declared || [], other = st.otherLanguage || 0, marks = mk.count + net.count + dec.length;
  const verdict = marks && !st.flagged && !m.flagged ? "Marked as AI-generated" : st.page >= 65 ? "Much of this page reads like AI writing" : st.page > 50 ? "Parts of this page read like AI writing" : st.flagged ? "A few AI-like passages, few signs elsewhere" : st.scanned ? "No strong AI signs found" : other ? "AI Asli can’t judge style in this language" : "No passages long enough to judge";
  let h = `<div class="card score">${ring(st.scanned ? st.page : null)}<div><div class="verdict">${verdict}</div><div class="chips">
    ${st.bands.p ? `<span class="chip"><i class="p"></i>${st.bands.p} very likely</span>` : ""}${st.bands.o ? `<span class="chip"><i class="o"></i>${st.bands.o} likely</span>` : ""}${st.bands.y ? `<span class="chip"><i class="y"></i>${st.bands.y} possibly</span>` : ""}
    ${!st.flagged ? `<span class="chip"><i class="n"></i>${st.scanned + other} passage${st.scanned + other === 1 ? "" : "s"} checked</span>` : ""}</div>
    <p class="muted" style="margin-top:6px">${st.flagged} of ${st.scanned} passages${m.checked ? `, ${m.flagged} of ${m.checked} images and videos` : ""} flagged${marks ? `, plus ${marks} marked as AI-generated` : ""}</p></div></div>`;
  if (st.scanned && !st.flagged) h += `<p class="muted" style="margin:8px 0 0">That isn’t proof a person wrote it: edited AI writing often shows no signs.</p>`;
  if (other) h += `<p class="muted" style="margin:8px 0 0">${other} passage${other > 1 ? "s aren’t" : " isn’t"} in English. AI Asli’s style signs are English habits, so ${other > 1 ? "these were" : "it was"} checked only for leftover chatbot text and left out of the estimate.</p>`;
  if (st.chatLinks) h += `<p class="muted" style="margin:8px 0 0">${st.chatLinks} link${st.chatLinks > 1 ? "s" : ""} on this page carr${st.chatLinks > 1 ? "y" : "ies"} a chatbot’s tracking tag. That shows the link was copied from a chatbot, not that AI wrote the text.</p>`;
  /* Machine-readable AI marking (EU AI Act, Article 50(2)): a label the provider
     put there, shown as "Marked", never as a percentage. Network replies are only
     seen from when you started scanning. */
  if (marks || mk.human) {
    const bits = [];
    if (mk.count) bits.push(`${mk.count} item${mk.count > 1 ? "s" : ""} on this page ${mk.count > 1 ? "carry" : "carries"} a machine-readable AI mark`);
    if (dec.length) bits.push(`${dec.length} label${dec.length > 1 ? "s" : ""} in the page’s metadata say${dec.length > 1 ? "" : "s"} content was made or edited with AI`);
    if (net.count) bits.push(`${net.count} ${net.count > 1 ? "replies" : "reply"} received while scanning ${net.count > 1 ? "were" : "was"} reported as marked AI-generated (page-asserted)`);
    if (mk.human) bits.push(`${mk.human} item${mk.human > 1 ? "s" : ""} marked as human-made`);
    h += `<div class="card"><div class="verdict">${marks ? "Marked as AI-generated" : "Marked as human-made"}</div><p class="muted" style="margin:6px 0 0">${bits.join("; ")}. This is a label the page or provider put there, the kind of mark the EU AI Act (Article 50(2)) asks for, not a style guess. Marks reported from network replies reach AI Asli through the page itself, so they are the page’s assertion rather than independent proof. No mark does not mean human-made: most AI content is unmarked.</p></div>`;
    if (mk.items?.length) h += `<h3>Marked on the page</h3><div class="list">${mk.items.map(p => `<button class="item" data-focus="marked" data-i="${p.i}"><span class="pill" style="background:var(--ok);color:#fff">Marked</span><span class="txt">${esc(p.excerpt)}…</span></button>`).join("")}</div>`;
    if (dec.length) h += `<h3>Marked in the page’s metadata</h3><div class="list">${dec.map(d => `<div class="item"><span class="pill" style="background:var(--ok);color:#fff">Marked</span><span class="txt">${esc(d)}</span></div>`).join("")}</div>`;
    if (net.items?.length) h += `<h3>Marked in network replies (page-asserted)</h3><div class="list">${net.items.map(n => `<div class="item"><span class="pill" style="background:var(--ok);color:#fff">Marked (page-asserted)</span><span class="txt">${esc(n.url)}</span></div>`).join("")}</div>`;
  }
  if (st.passages?.length) h += `<h3>Most AI-like passages</h3><div class="list">${st.passages.map(p => `<button class="item" data-focus="text" data-i="${p.i}"><span class="pill" style="background:${COL[band(p.score)]}">${p.score}%</span><span class="txt">${esc(p.excerpt)}…</span></button>`).join("")}</div>`;
  if (m.items?.length) h += `<h3>Images and videos</h3><div class="list">${m.items.map(x => `<button class="item mediaRow" data-focus="media" data-i="${x.i}">${x.thumb && !/^blob:/.test(x.thumb) ? `<img class="thumb" src="${esc(x.thumb)}" alt="">` : `<span class="thumb"></span>`}<span class="txt">${esc(x.reason)}</span><span class="pill" style="background:${COL[band(x.score)]}">${x.score}%</span></button>`).join("")}</div>`;
  if (m.checked && !m.flagged) h += `<p class="muted">No AI evidence in ${m.checked} image${m.checked > 1 ? "s" : ""} or video${m.checked > 1 ? "s" : ""}${m.stripped ? `. ${m.stripped} came through an image service that removes hidden AI labels, so they could only be checked partly` : ""}. Right-click any image to check it in detail.</p>`;
  if (m.needPermission) h += `<div class="note"><span>For a deeper check of images, AI Asli can read their hidden details (like Content Credentials). <button class="ghost" id="grantDeep" style="margin-top:6px">Allow image details</button></span></div>`;
  if (st.flagged || m.flagged || mk.count) h += `<p class="muted">Hover any highlight on the page to see why it was flagged.</p>`;
  h += `<div class="row"><button class="ghost" id="clearHere">Remove highlights</button><button class="ghost" id="rescan">Scan again</button></div>`;
  r.innerHTML = h; $("#scan").hidden = true;
  $("#clearHere").onclick = async () => { try { await chrome.tabs.sendMessage(tab.id, { type: "clear" }); } catch {} r.hidden = true; $("#hero").hidden = false; $("#shortcut").hidden = false; $("#scan").hidden = false; $("#scan").textContent = "Scan this page"; };
  $("#rescan").onclick = () => { $("#scan").hidden = false; scan(); };
  $("#grantDeep")?.addEventListener("click", async () => { if (await chrome.permissions.request(ALL)) { await chrome.storage.sync.set({ deep: true }); $("#deep").checked = true; scan(); } });
}
$("#results").addEventListener("click", e => { const b = e.target.closest("[data-focus]"); if (b) chrome.tabs.sendMessage(tab.id, { type: "focus", kind: b.dataset.focus, i: +b.dataset.i }); });
$("#scan").onclick = scan;
async function week() {
  const { history } = await chrome.storage.local.get({ history: [] }), since = Date.now() - 7 * 864e5, wk = history.filter(h => h.t > since);
  if (!wk.length) { $("#week").textContent = ""; return; }
  const heavy = wk.filter(h => h.page > 50).length, sites = new Set(wk.map(h => h.host)).size;
  $("#week").textContent = `This week: ${wk.length} scan${wk.length > 1 ? "s" : ""} on ${sites} site${sites > 1 ? "s" : ""}${heavy ? `, ${heavy} mostly AI-like` : ""}.`;
}

/* writing tab */
const wordsIn = t => (t.match(/\S+/g) || []).length;
let lastBefore = null;
$("#txt").addEventListener("input", () => { const n = wordsIn($("#txt").value); $("#wc").textContent = `${n} word${n === 1 ? "" : "s"}`; $("#checkTxt").disabled = n < 25 && $("#txt").value.trim().length < 120; chrome.storage.local.set({ draft: $("#txt").value }); });
$("#checkTxt").onclick = () => checkWriting();
$("#txt").addEventListener("keydown", e => { if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && !$("#checkTxt").disabled) checkWriting(); });
function checkWriting() {
  const text = $("#txt").value, r = D.analyse(text), out = $("#tResults"); out.hidden = false;
  if (r.tooShort || (r.unsupported && !r.reasons.length)) {
    out.innerHTML = r.tooShort ? `<div class="note">AI Asli needs at least 25 words to judge.</div>` : `<div class="card score">${ring(null)}<div><div class="verdict">AI Asli can’t judge style in this language</div><p class="muted" style="margin:6px 0 0">Its style signs are English habits. It found no leftover chatbot text, but that isn’t evidence either way.</p></div></div>`;
    return;
  }
  const b = band(r.score), verdict = r.score > 80 ? "Reads very much like AI writing" : r.score > 65 ? "Reads like AI writing" : r.score > 50 ? "Some AI-like patterns" : "No strong AI signs found";
  let h = `<div class="card score">${ring(r.score)}<div><div class="verdict">${verdict}</div>${r.sentences.length ? `<p class="muted" style="margin:6px 0 4px">${r.proportion}% of sentences read as AI-like</p><div class="meter" aria-hidden="true"><i style="width:${r.proportion}%;background:${COL[b]}"></i></div>` : `<p class="muted" style="margin:6px 0 0">Based on leftover chatbot text only.</p>`}</div></div>`;
  if (r.reasons.length) h += `<h3>What gives it away</h3><ul class="tips">${r.reasons.map(x => `<li>${esc(x)}</li>`).join("")}</ul>`;
  if (r.giveaways.length) h += `<h3>Giveaway words and phrases</h3><div class="give">${r.giveaways.map(g => `<div><q>${esc(g.phrase)}</q>${g.count > 1 ? `<span class="muted">×${g.count}</span>` : ""}<span class="muted">→</span><span class="alt">${g.alt ? esc(g.alt) : "cut it or rephrase"}</span></div>`).join("")}</div>`;
  if (r.tips.length) h += `<h3>How to make it sound like you</h3><ul class="tips">${r.tips.map(x => `<li>${esc(x)}</li>`).join("")}</ul>`;
  if (r.sentences.length) h += `<h3>Sentence by sentence</h3><div class="preview">${r.sentences.map(s => `<span class="${s.s >= 80 ? "sp" : s.s >= 65 ? "so" : s.s >= 50 ? "sy" : ""}" title="${s.s}% AI-like">${esc(s.text)}</span>`).join(" ")}</div>
    <div class="row"><button class="ghost" id="swap">Swap stock words</button><button class="ghost" id="undoSwap" ${lastBefore == null ? "hidden" : ""}>Undo swap</button><button class="ghost" id="copyTxt">Copy text</button></div>
    <p class="muted">Word swaps help a little. Rewriting in your own voice, with specific details, helps most.</p>`;
    h += `<div class="card fair" role="note"><b>Use this fairly.</b> It’s an estimate from writing style, not proof. Tools like this flag people writing in a second language, and very formal writing, more often. Don’t use it as evidence of cheating or misconduct; talk to the writer instead.</div>`;
  out.innerHTML = h;
  if (!r.sentences.length) return;
  $("#swap").onclick = () => { const s = D.swapWords($("#txt").value); if (!s.changes) return toast("No simple swaps found"); lastBefore = $("#txt").value; $("#txt").value = s.text; $("#txt").dispatchEvent(new Event("input")); checkWriting(); toast(`${s.changes} word${s.changes > 1 ? "s" : ""} swapped`); };
  $("#undoSwap").onclick = () => { if (lastBefore == null) return; $("#txt").value = lastBefore; lastBefore = null; $("#txt").dispatchEvent(new Event("input")); checkWriting(); };
  $("#copyTxt").onclick = async () => { try { await navigator.clipboard.writeText($("#txt").value); toast("Copied"); } catch { toast("Couldn’t copy"); } };
}

/* settings */
async function loadSettings() {
  const s = await chrome.storage.sync.get(DEF), has = await chrome.permissions.contains(ALL);
  $("#threshold").value = s.threshold; $("#thOut").textContent = s.threshold + "%"; ["phrases", "media", "watch"].forEach(k => ($("#" + k).checked = s[k]));
  $("#deep").checked = s.deep && has; $("#auto").checked = s.auto && has; $("#skip").value = s.skip;
  // If the permission was revoked outside the popup, the stored values
  // would otherwise stay true while the checkboxes show off.
  if (!has && (s.deep || s.auto)) chrome.storage.sync.set({ deep: false, auto: false });
}
$("#threshold").oninput = e => ($("#thOut").textContent = e.target.value + "%");
$("#threshold").onchange = e => chrome.storage.sync.set({ threshold: +e.target.value }).then(() => toast("Saved. Scan again to apply."));
["phrases", "media", "watch"].forEach(k => ($("#" + k).onchange = e => chrome.storage.sync.set({ [k]: e.target.checked })));
for (const k of ["deep", "auto"]) $("#" + k).onchange = async e => {
  if (e.target.checked) { const ok = await chrome.permissions.request(ALL); e.target.checked = ok; await chrome.storage.sync.set({ [k]: ok }); if (ok) toast("Allowed"); }
  else { await chrome.storage.sync.set({ [k]: false }); if (!$("#deep").checked && !$("#auto").checked) chrome.permissions.remove(ALL); }
};
$("#skip").onchange = e => chrome.storage.sync.set({ skip: e.target.value }).then(() => toast("Saved"));
$("#clear").onclick = async () => { try { await chrome.tabs.sendMessage(tab.id, { type: "clear" }); toast("Highlights removed"); } catch { toast("Nothing to remove"); } };
$("#resetStats").onclick = async () => { await chrome.storage.local.set({ history: [] }); week(); toast("Stats cleared"); };
$("#welcome").onclick = () => chrome.tabs.create({ url: "welcome.html" });

/* start */
(async () => {
  $("#ver").textContent = "v" + chrome.runtime.getManifest().version;
  [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const { lastTab, draft } = await chrome.storage.local.get({ lastTab: "t-page", draft: "" });
  if (draft) { $("#txt").value = draft; $("#txt").dispatchEvent(new Event("input")); }
  loadSettings(); week(); selectTab(lastTab === "t-set" ? "t-page" : lastTab);
  if (!/^(https?|file):/.test(tab?.url || "")) { $("#scan").disabled = true; $("#scan").textContent = "This page can’t be scanned"; return; }
  const s = await chrome.storage.sync.get(DEF); try { if (s.skip && s.skip.split(/[\s,]+/).filter(Boolean).some(d => new URL(tab.url).hostname.endsWith(d))) { $("#scan").textContent = "Scan anyway (site is on your skip list)"; } } catch {}
  try { const st = await chrome.tabs.sendMessage(tab.id, { type: "stats" }); if (st) show(st); } catch {}
})();

/* ---------- Check a file's Content Credentials (verified on this device by c2pa/verify.js) ---------- */
(() => {
  const input = document.getElementById("ccFile"), out = document.getElementById("ccOut"); if (!input) return;
  const e = t => String(t ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const CAVEATS = '<ul><li>A valid signature shows who signed it and that the file hasn’t changed since. It doesn’t prove the content is true.</li><li>No credentials is not evidence either way: many sites strip them, and some tools exist to remove them.</li><li>Revocation isn’t checked (that needs an online lookup), and signing dates are the signer’s claim.</li></ul>';
  input.onchange = async () => {
    const f = input.files?.[0]; if (!f) return;
    if (f.size > 60 * 1024 * 1024) { out.innerHTML = '<div class="cc-v cc-warn"><h3>Too large to check here</h3><p class="muted">Files up to 60 MB can be checked.</p></div>'; return; }
    out.innerHTML = '<p class="muted">Checking…</p>';
    const url = URL.createObjectURL(f);
    try {
      const v = await chrome.runtime.sendMessage({ type: "c2paVerify", url, mime: f.type || undefined });
      if (!v?.ok) { out.innerHTML = `<div class="cc-v cc-warn"><h3>Couldn’t check this file</h3><p class="muted">${v?.reason === "timeout" ? "The check took too long." : "The file may be damaged or in an unsupported format."}</p></div>`; return; }
      if (v.remote) { out.innerHTML = `<div class="cc-v cc-warn"><h3>Credentials stored online</h3><p class="muted">${e(f.name)} points to Content Credentials held on another server${v.remoteHost ? ` (${e(v.remoteHost)})` : ""}. AI Asli doesn’t fetch them, because that would tell the server which file you’re looking at. To look them up yourself, use the official checker at contentcredentials.org/verify.</p>${CAVEATS}</div>`; return; }
      if (!v.present) { out.innerHTML = `<div class="cc-v"><h3>No Content Credentials</h3><p class="muted">${e(f.name)} has no C2PA manifest.</p>${CAVEATS}</div>`; return; }
      const broken = v.mismatch || v.badSignature, cls = broken ? "cc-bad" : v.untrusted || v.expired || v.revoked ? "cc-warn" : "cc-ok";
      const head = broken ? (v.mismatch ? "Doesn’t match this file" : "Signature doesn’t check out") : v.state === "Trusted" ? "Verified, trusted signer" : "Valid signature, signer not on the trust list";
      const ai = v.aiCreated ? "Created by AI" : v.aiEdited ? "Edited with AI" : v.aiIngredient ? "Includes AI-generated material" : v.captured ? "Captured with a camera" : "None declared";
      const rows = [["Signed by", v.signer], ["Issued by", v.issuer !== v.signer ? v.issuer : ""], ["Signed on (claimed)", v.time ? new Date(v.time).toLocaleString() : ""], ["Made with", v.generator], ["AI", ai], ["Actions", (v.actions || []).join(", ")], ["Ingredients", v.ingredients ? String(v.ingredients) : ""]].filter(r => r[1]);
      const warn = [broken && v.mismatch ? "The file was changed after signing, or the credentials were copied from another file. Its claims can’t be trusted." : "", v.untrusted && !broken ? "The signer isn’t on the C2PA trust list, so be cautious about who signed it." : "", v.expired ? "The signing certificate has expired. That alone doesn’t mean the file changed." : "", v.revoked ? "The signing certificate has been revoked." : ""].filter(Boolean);
      out.innerHTML = `<div class="cc-v ${cls}"><h3>${e(head)}</h3><dl>${rows.map(([k, x]) => `<dt>${e(k)}</dt><dd>${e(x)}</dd>`).join("")}</dl>${warn.length ? `<ul>${warn.map(w => `<li>${e(w)}</li>`).join("")}</ul>` : ""}<details><summary class="muted">About these checks</summary>${CAVEATS}${v.codes?.length ? `<p class="muted">Codes: ${e(v.codes.join(", "))}</p>` : ""}</details></div>`;
    } catch { out.innerHTML = '<div class="cc-v cc-warn"><h3>Couldn’t check this file</h3></div>'; }
    finally { setTimeout(() => URL.revokeObjectURL(url), 30000); }
  };
})();
// open the classroom game in its own tab (links in a popup otherwise open inside it)
document.getElementById("gameLink")?.addEventListener("click", e => { e.preventDefault(); chrome.tabs.create({ url: chrome.runtime.getURL("classroom/index.html") }); window.close(); });
// text pasted into the address bar (asli + text) arrives here and is checked straight away
if (new URLSearchParams(location.search).get("write")) chrome.storage.session.get("omniText").then(({ omniText }) => { if (!omniText) return; chrome.storage.local.set({ lastTab: "t-text" }); selectTab("t-text"); setTimeout(() => selectTab("t-text"), 350); /* show the writing tab, after the popup restores its last tab */ const tx = document.getElementById("txt"); tx.value = omniText; tx.dispatchEvent(new Event("input", { bubbles: true })); chrome.storage.session.remove("omniText"); tx.scrollIntoView({ block: "center" }); if (!document.getElementById("checkTxt").disabled) checkWriting(); });
