/* AI Asli network hook: runs in the page itself (the MAIN world), so it sees the
   page's own fetch and XMLHttpRequest calls. A content script runs in an isolated
   world and cannot see them, and in Manifest V3 chrome.webRequest cannot read a
   reply body, so patching the page's own fetch and XMLHttpRequest is the way to
   read one. This file only looks for the machine-readable AI-generated mark in
   JSON replies, for example "ai_generated": true, the marking the EU AI Act
   (Article 50(2)) asks providers to put on AI-generated output. It never changes
   a request or a reply, never reads anything but the reply body, and never sends
   anything anywhere: a hit is handed to the content script on the same page,
   which shows it like any other finding. It is only loaded when you scan a page,
   and it patches each page once. Replies sent before you scan are not seen;
   content already on the page is covered by the page-marking check instead. */
(() => {
  if (window.__aiasliNetHook) return;
  window.__aiasliNetHook = true;
  const MAX_BODY = 2 * 1024 * 1024, MAX_DEPTH = 5, MAX_KEYS = 500;

  function report(url, via) {
    const f = { url: String(url || "").slice(0, 500), via, at: Date.now() };
    /* The content script runs in an isolated world and cannot see this world's
       window properties, so the finding travels as a DOM event, which does
       cross between worlds. */
    try { window.dispatchEvent(new CustomEvent("aiasli-network", { detail: f })); } catch {}
  }
  /* Look for "ai_generated": true anywhere in a parsed JSON value. The key is
     distinctive, so a hit is a deliberate mark, not a coincidence. The depth and
     key caps keep a hostile payload from stalling the page. */
  function hasAiMark(value) {
    let seen = 0;
    const walk = (v, depth) => {
      if (depth > MAX_DEPTH || ++seen > MAX_KEYS) return false;
      if (Array.isArray(v)) return v.some(x => walk(x, depth + 1));
      if (v && typeof v === "object") {
        for (const k of Object.keys(v)) {
          if (k === "ai_generated" && v[k] === true) return true;
          if (walk(v[k], depth + 1)) return true;
        }
      }
      return false;
    };
    return walk(value, 0);
  }
  function inspectText(text, url, via) {
    try {
      if (!text || text.length > MAX_BODY) return;
      const t = text.trim();
      if (t[0] !== "{" && t[0] !== "[") return;
      if (hasAiMark(JSON.parse(t))) report(url, via);
    } catch {}
  }
  function urlOf(input) {
    try { return typeof input === "string" ? input : input?.url || ""; } catch { return ""; }
  }

  const origFetch = window.fetch;
  if (typeof origFetch === "function") {
    window.fetch = function (input, init) {
      let res;
      try { res = origFetch.apply(this, arguments); } catch (e) { throw e; }
      try {
        Promise.resolve(res).then(r => {
          try {
            const ct = (r.headers?.get?.("content-type") || "").toLowerCase();
            if (ct && !ct.includes("json")) return;
            r.clone().text().then(t => inspectText(t, urlOf(input), "fetch")).catch(() => {});
          } catch {}
        }).catch(() => {});
      } catch {}
      return res;
    };
  }

  const origOpen = XMLHttpRequest.prototype.open, origSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function (method, url) {
    try { this.__aiasliUrl = String(url || ""); } catch {}
    return origOpen.apply(this, arguments);
  };
  XMLHttpRequest.prototype.send = function (body) {
    try {
      this.addEventListener("load", function () {
        try {
          const ct = (this.getResponseHeader?.("content-type") || "").toLowerCase();
          if (ct && !ct.includes("json")) return;
          if (this.responseType === "json") { if (this.response && hasAiMark(this.response)) report(this.__aiasliUrl, "xhr"); return; }
          if (this.responseType && this.responseType !== "" && this.responseType !== "text") return;
          inspectText(this.responseText || "", this.__aiasliUrl, "xhr");
        } catch {}
      });
    } catch {}
    return origSend.apply(this, arguments);
  };
})();
