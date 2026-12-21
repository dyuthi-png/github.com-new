/* ProofLine language support. English text in the page is the key; rows in translations.js hold the
 * translations. A walker swaps text in place, and a MutationObserver translates what the app draws later.
 * Translations were written with AI and are NOT reviewed by native speakers. The page says so. */
(function () {
  const LANGS = [["en", "English", "English"], ["es", "Español", "Spanish"], ["zh", "中文", "Chinese (Simplified)"], ["vi", "Tiếng Việt", "Vietnamese"], ["tl", "Tagalog", "Tagalog"], ["ko", "한국어", "Korean"], ["ru", "Русский", "Russian"]];
  const COL = { es: 1, zh: 2, vi: 3, tl: 4 };
  const SPEECH = { en: "en-US", es: "es-US", zh: "zh-CN", vi: "vi-VN", tl: "fil-PH", ko: "ko-KR", ru: "ru-RU" };
  const norm = (s) => String(s).replace(/\s+/g, " ").trim();
  const T = window.PL_TRANSLATIONS || { rows: [], why: {}, patterns: [] };
  const maps = {}; Object.keys(COL).forEach((l) => { maps[l] = new Map(); });
  T.rows.forEach((r) => { Object.keys(COL).forEach((l) => { if (r[COL[l]]) maps[l].set(norm(r[0]), r[COL[l]]); }); });

  (T.rows || []).forEach((r, i) => { ["ko", "ru"].forEach((l) => { if (T.extra && T.extra[l] && T.extra[l][i]) { maps[l] = maps[l] || new Map(); maps[l].set(norm(r[0]), T.extra[l][i]); } }); });

  let lang = "en";
  const touched = new Set();           // elements we changed, so English can be put back
  const SKIP = new Set(["SCRIPT", "STYLE", "SVG", "TEXTAREA", "PRE", "CODE", "INPUT"]);
  const INLINE = new Set(["A", "B", "U", "I", "EM", "STRONG", "SMALL", "BR", "SPAN"]);
  const ATTRS = ["placeholder", "aria-label", "title"];
  const skipEl = (e) => SKIP.has(e.tagName.toUpperCase()) || e.closest("#v-about, .no-tr, #hdrlang") || e.id === "crumbs";

  function lookup(key) {
    const m = maps[lang]; if (!m) return null;
    if (m.has(key)) return m.get(key);
    for (const [re, fn] of T.patterns) { const x = key.match(re); if (x) return fn[lang] ? fn[lang](x) : null; }
    return null;
  }
  function save(e, k, v) { if (!e.__en) e.__en = {}; if (!(k in e.__en)) e.__en[k] = v; touched.add(e); }

  function xlEl(e) {
    if (skipEl(e)) return;
    ATTRS.forEach((a) => { if (e.hasAttribute(a)) { const cur = e.getAttribute(a); const k = (e.__en && e.__en[a]) || cur; const t = lookup(norm(k)); if (t) { save(e, a, k); if (cur !== t) e.setAttribute(a, t); } } });
    if (e.children.length === 0) {
      const raw = e.__en && e.__en.text != null ? e.__en.text : e.textContent;
      const key = norm(raw); if (!key) return;
      const t = lookup(key);
      if (t) { save(e, "text", raw); if (e.textContent !== t) e.textContent = t; }
      return;
    }
    const kids = Array.from(e.children);
    const hasText = Array.from(e.childNodes).some((n) => n.nodeType === 3 && n.nodeValue.trim());
    if (hasText && kids.every((c) => INLINE.has(c.tagName.toUpperCase()))) {
      const raw = e.__en && e.__en.html != null ? e.__en.html : e.innerHTML;
      const t = lookup(norm(raw));
      if (t) { save(e, "html", raw); if (e.innerHTML !== t) e.innerHTML = t; return; }
    }
    // mixed content: translate loose text nodes, then children
    Array.from(e.childNodes).forEach((n) => {
      if (n.nodeType === 3 && n.nodeValue.trim()) { const t = lookup(norm(n.nodeValue)); if (t) { if (!n.__en) { n.__en = n.nodeValue; touched.add(n); } n.nodeValue = t; } }
    });
    kids.forEach(xlEl);
  }
  function xl(root) {
    if (lang === "en" || !root) return;
    if (root.nodeType === 3) { if (root.parentElement) xlEl(root.parentElement); return; }
    if (root.nodeType !== 1) return;
    xlEl(root);
    // translate the rest of the subtree that xlEl did not reach (leaf and inline-only matches stop descent)
    root.querySelectorAll("*").forEach((e) => { if (!skipEl(e)) xlEl(e); });
  }
  function restore() {
    touched.forEach((e) => {
      if (e.nodeType === 3) { if (e.__en != null) e.nodeValue = e.__en; delete e.__en; return; }
      if (!e.isConnected) return;
      const o = e.__en || {};
      if (o.html != null) e.innerHTML = o.html; else if (o.text != null) e.textContent = o.text;
      ATTRS.forEach((a) => { if (o[a] != null) e.setAttribute(a, o[a]); });
      delete e.__en;
    });
    touched.clear();
  }

  let obs = null, busy = false;
  function startObs() {
    if (obs) return;
    obs = new MutationObserver((recs) => {
      if (busy || lang === "en") return; busy = true;
      try {
        const seen = new Set();
        recs.forEach((r) => {
          if (r.type === "childList") r.addedNodes.forEach((n) => { if (!seen.has(n)) { seen.add(n); xl(n); } });
          else if (r.type === "characterData") { const p = r.target.parentElement; if (p && !seen.has(p)) { seen.add(p); xlEl(p); } }
        });
      } catch (e) {}
      obs.takeRecords(); busy = false;
    });
    obs.observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  function set(l, remember) {
    if (!maps[l] && l !== "en") l = "en";
    busy = true; restore(); lang = l; busy = false;
    document.documentElement.lang = l;
    const sel = document.getElementById("lang"); if (sel && sel.value !== l) sel.value = l;
    const note = document.getElementById("langnote"); if (note) note.classList.toggle("hide", l === "en");
    if (l !== "en") { busy = true; xl(document.body); obs && obs.takeRecords(); busy = false; }
    if (remember) { try { localStorage.setItem("pl-lang", JSON.stringify(l)); } catch (e) {} }
    window.dispatchEvent(new CustomEvent("pl-lang", { detail: l }));
  }

  function why(res, facts) {
    const W = T.why[lang]; if (lang === "en" || !W) return res.why;
    return W(res, facts || {}) || res.why;
  }
  const info = () => LANGS.find((x) => x[0] === lang) || LANGS[0];

  window.PL_I18N = {
    LANGS, set, why, get lang() { return lang; }, speech: () => SPEECH[lang], name: () => info()[2],
    tr: (s) => (lang === "en" ? s : lookup(norm(s)) || s),
    // for building the list of strings still missing a translation (used by tests)
    missing: () => { const miss = new Set(); document.querySelectorAll("body *").forEach((e) => { if (skipEl(e)) return; if (e.children.length === 0 && norm(e.textContent) && !e.closest("svg")) miss.add(norm(e.textContent)); }); return Array.from(miss); }
  };

  function init() {
    const sel = document.getElementById("lang");
    if (!T.rows.length) { const w = document.getElementById("hdrlang"); if (w) w.style.display = "none"; return; }
    if (sel) { LANGS.forEach(([c, n]) => { const o = document.createElement("option"); o.value = c; o.textContent = n; sel.appendChild(o); }); sel.addEventListener("change", () => set(sel.value, true)); }
    startObs();
    let saved = null; try { saved = JSON.parse(localStorage.getItem("pl-lang")); } catch (e) {}
    const q = (location.search.match(/[?&]lang=([a-z]{2,3})/) || [])[1];
    let pick = q || saved;
    if (!pick) { const n = (navigator.language || "en").slice(0, 2).toLowerCase(); pick = n === "fi" ? "tl" : n; }
    set(maps[pick] ? pick : "en", false);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
