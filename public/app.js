(function () {
  const $ = (id) => document.getElementById(id);
  const D = window.PL_DATA, PL = window.ProofLine;
  let facts = {}, lastResult = null, sampleFn = null, dict = null, tts = null;

  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };

  // ---------- safety and privacy helpers ----------
  const CRISIS = /\b(kill myself|suicid|end my life|want to die|don'?t want to live|hurt myself|self[- ]harm)\b/i;
  function crisisCheck(t) { const hit = CRISIS.test(t || ""); $("crisis").classList.toggle("hide", !hit); return hit; }
  function scrub(t) { return String(t).replace(/\b\d{3}[- ]?\d{2}[- ]?\d{4}\b/g, "[removed]").replace(/\b\d{9,}\b/g, "[removed]").slice(0, 6000); }

  // ---------- text size ----------
  let size = store.get("pl-size", 0);
  const sizes = ["Aa Bigger text", "Aa Biggest text", "Aa Normal text"];
  function applySize() { document.documentElement.dataset.size = String(size); $("sz").textContent = sizes[size]; }
  $("sz").addEventListener("click", () => { size = (size + 1) % 3; store.set("pl-size", size); applySize(); });
  applySize();

  // ---------- routing ----------
  const VIEWS = ["home", "check", "letter", "write", "doctor", "help", "about"];
  function route() {
    const h = (location.hash || "#home").slice(1); const v = VIEWS.includes(h) ? h : "home";
    VIEWS.forEach((n) => $("v-" + n).classList.toggle("on", n === v));
    document.querySelectorAll("#nav a").forEach((a) => a.setAttribute("aria-current", a.getAttribute("href") === "#" + ({ write: "letter", about: "home" }[v] || v) ? "page" : "false"));
    window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", route);
  const go = (v) => { location.hash = "#" + v; };

  // ---------- AI transport: Claude in claude.ai, or the site\'s own /api/ai server ----------
  const P = window.ProofLineAI;
  let apiOk = false;
  const aiReady = () => !!sampleFn || apiOk;
  function parseJson(t) { const a = t.indexOf("{"), b = t.lastIndexOf("}"); if (a < 0 || b < a) throw new Error("no json"); return JSON.parse(t.slice(a, b + 1)); }
  async function ai(task, fields) {
    if (sampleFn) { const r = await sampleFn(P.build(task, fields), { modelTier: "default", cache: false }); return (r && r.text ? r.text : "").trim(); }
    if (!apiOk) throw new Error("no ai");
    const res = await fetch("/api/ai", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ task, fields }) });
    if (!res.ok) throw new Error("api " + res.status);
    const j = await res.json(); return String(j.text || "").trim();
  }
  const ask = (task, fields) => ai(task, fields);
  const askJson = async (task, fields) => parseJson(await ai(task, fields));
  const FRIENDLY = "Claude could not answer just now. You can try again, or use the checklist and templates on this page.";

  // ---------- speech ----------
  async function say(text) {
    const t = String(text || "").slice(0, 1900);
    if (tts) { try { await tts.speak(t, { rate: 0.95 }); return; } catch (e) {} }
    try { if (window.speechSynthesis) { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); if (window.PL_I18N) u.lang = PL_I18N.speech(); speechSynthesis.speak(u); } } catch (e) {}
  }
  function attachMic(btn, area) {
    if (!dict) return;
    btn.classList.remove("hide"); let base = "", on = false;
    btn.addEventListener("click", () => {
      if (on) { dict.stop(); return; }
      base = area.value.trim();
      dict.onPartial(({ text }) => { area.value = (base + " " + text).trim(); });
      dict.onFinal(({ text }) => { base = (area.value.trim() + " " + text).trim(); area.value = base; });
      dict.onState(({ state }) => { on = state === "listening"; btn.setAttribute("aria-pressed", String(on)); });
      dict.start().catch(() => {});
    });
  }

  // ======================= CHECK =======================
  const LABEL = {
    age: "Age", medicare: "Has Medicare", pregnantOrPostpartum: "Pregnant or had a baby this year", childUnder14Caretaker: "Cares for a child 13 or younger",
    formerFoster: "Former foster youth under 26", americanIndian: "American Indian or Alaska Native", veteran100: "Veteran, 100% VA rating",
    frail: "Health condition that limits work", snapOrTanf: "Gets SNAP or meets TANF work rules", sudTreatment: "In a treatment program",
    incarcerated3mo: "In jail or prison in past 3 months", educationHalfTime: "In school half-time or more", hoursWork: "Hours of paid work",
    hoursService: "Hours volunteering", hoursProgram: "Hours in a job training program", inpatientDays: "Days in a hospital or care facility"
  };
  const YN = [["Yes", true], ["No", false], ["Not sure", null]];
  const QS = [
    { k: "age", t: "How old are you?", type: "num" },
    { k: "medicare", t: "Do you have Medicare?", h: "Medicare is the health insurance for people 65 and older and some people with disabilities.", type: "yn" },
    { k: "pregnantOrPostpartum", t: "Are you pregnant, or did you have a baby in the past year?", type: "yn" },
    { k: "childUnder14Caretaker", t: "Do you take care of a child who is 13 or younger?", type: "yn" },
    { k: "formerFoster", t: "Were you in foster care when you turned 18, and on Medicaid then?", type: "yn", when: () => facts.age < 26 },
    { k: "americanIndian", t: "Are you American Indian or Alaska Native?", type: "yn" },
    { k: "disabledCaregiver", t: "Do you take care of a family member or another person with a disability?", type: "cg" },
    { k: "veteran100", t: "Are you a veteran with a 100 percent VA disability rating?", type: "yn" },
    { k: "frail", t: "Do you have a health problem, disability, or addiction or mental health condition that makes it hard to work?", type: "frail" },
    { k: "snapOrTanf", t: "Does your household get SNAP (food stamps), or do you get TANF cash help?", type: "yn" },
    { k: "sudTreatment", t: "Are you in a drug or alcohol treatment program?", type: "yn" },
    { k: "incarcerated3mo", t: "Were you in jail or prison at any time in the past 3 months?", type: "yn" },
    { k: "educationHalfTime", t: "Are you in school at least half-time?", type: "yn" },
    { k: "hoursWork", t: "This month, about how many hours did you work for pay?", h: "Add up all your jobs. Enter 0 if none.", type: "num" },
    { k: "hoursService", t: "About how many hours did you volunteer this month?", type: "num" },
    { k: "hoursProgram", t: "About how many hours were you in a job training or work program?", type: "num" },
    { k: "inpatientDays", t: "How many days were you in a hospital or care facility this month?", type: "num" }
  ];
  let qi = 0, history = [], subCg = null;

  function nextIndex(from) { let i = from; while (i < QS.length && QS[i].when && !QS[i].when()) i++; return i; }
  function showQ() {
    $("wiz").classList.remove("hide"); $("result").classList.add("hide"); $("say").classList.add("hide");
    const q = QS[qi]; const total = QS.length;
    $("wiz-n").textContent = "Question " + (qi + 1) + " of about " + total; $("wiz-bar").style.width = Math.round((qi / total) * 100) + "%";
    $("wiz-q").textContent = subCg === "live" ? "Do you live with them, or are they a family member?" : subCg === "hrs" ? "About how many hours a month do you help them?" : q.t;
    $("wiz-h").textContent = subCg ? "" : (q.h || "");
    const box = $("wiz-in"); box.textContent = "";
    const next = (v) => { history.push({ qi, snapshot: JSON.stringify(facts), subCg }); store1(q, v); };
    const mk = (label, v, ghost) => { const b = el("button", label, "btn" + (ghost ? " ghost" : "")); b.addEventListener("click", () => next(v)); box.appendChild(b); };
    const numIn = (onSave) => {
      const i = document.createElement("input"); i.type = "number"; i.min = 0; i.inputMode = "decimal"; i.style.maxWidth = "160px"; i.setAttribute("aria-label", "Your answer");
      const b = el("button", "Next", "btn"); b.addEventListener("click", () => { if (i.value === "") { i.focus(); return; } onSave(Number(i.value)); });
      i.addEventListener("keydown", (e) => { if (e.key === "Enter") b.click(); });
      const s = el("button", "Not sure", "btn ghost"); s.addEventListener("click", () => onSave(null));
      box.append(i, b, s); i.focus();
    };
    if (subCg === "live") { mk("Yes", "yes"); mk("No", "no"); }
    else if (subCg === "hrs") numIn((v) => next(v));
    else if (q.type === "yn") YN.forEach(([l, v], i) => mk(l, v, i === 2));
    else if (q.type === "num") numIn((v) => next(v));
    else if (q.type === "cg") { mk("Yes", true); mk("No", false); mk("Not sure", null, true); }
    else if (q.type === "frail") { mk("No", "none"); mk("Yes, and a doctor has written it down", "documented"); mk("Yes, but nothing is written down yet", "undocumented"); mk("Not sure", null, true); }
    $("wiz-back").classList.toggle("hide", history.length === 0);
  }
  function store1(q, v) {
    if (subCg === "live") { if (v === "yes") { facts.disabledCaregiver = { lives: true, relative: true, hours: null }; subCg = null; return advance(); } subCg = "hrs"; facts.disabledCaregiver = { lives: false, relative: false, hours: null }; return showQ(); }
    if (subCg === "hrs") { facts.disabledCaregiver = { lives: false, relative: false, hours: v }; subCg = null; return advance(); }
    if (q.type === "cg" && v === true) { subCg = "live"; return showQ(); }
    facts[q.k] = v;
    if (q.k === "age" && v !== null && (v < 19 || v > 64)) return finish();
    if (q.k === "medicare" && v === true) return finish();
    advance();
  }
  function advance() { qi = nextIndex(qi + 1); if (qi >= QS.length) finish(); else showQ(); }
  $("wiz-back").addEventListener("click", () => { const h = history.pop(); if (!h) return; facts = JSON.parse(h.snapshot); qi = h.qi; subCg = h.subCg; showQ(); });
  function startWizard() { facts = {}; qi = 0; history = []; subCg = null; $("sign").className = "pagehead"; $("sign-h").textContent = "Keep my coverage"; $("sign-p").textContent = "Answer a few questions. You can say “not sure” to any of them."; showQ(); }
  function finish() { $("wiz").classList.add("hide"); run(); }
  $("modeWiz").addEventListener("click", startWizard);
  $("modeSay").addEventListener("click", () => { $("wiz").classList.add("hide"); $("say").classList.remove("hide"); $("story").focus(); });
  $("redo").addEventListener("click", () => { $("result").classList.add("hide"); startWizard(); });

  const SIGNS = {
    NOT_APPLICABLE: ["", "This rule does not apply to you", "The work requirement is not for you."],
    EXEMPT: ["", "You may be exempt", "Based on what you said. A person still needs to confirm."],
    MEETS: ["", "You meet the requirement", "Keep a record of this month."],
    NOT_MEETING: ["red", "You are short this month", "No exemption was found yet. You have options."],
    ADVOCATE_REVIEW: ["amber", "A person should check this", "You may qualify for something a human has to confirm."],
    NEED_INFO: ["blue", "A few more answers are needed", "ProofLine asks instead of guessing."]
  };
  function show(v) {
    if (v === null || v === undefined) return '<span class="unk">not said</span>';
    if (v === true) return "yes"; if (v === false) return "no";
    if (typeof v === "object") return "caregiver (lives with: " + v.lives + ", family: " + v.relative + ", hours: " + (v.hours == null ? "?" : v.hours) + ")";
    return String(v);
  }
  function run() { renderResult(PL.decide(facts)); }
  function renderResult(r) {
    lastResult = r; $("result").classList.remove("hide");
    const s = SIGNS[r.status]; $("sign").className = "sign " + s[0]; $("sign-h").textContent = s[1]; $("sign-p").textContent = s[2];
    $("why").textContent = window.PL_I18N ? PL_I18N.why(r, facts) : r.why;
    const rb = $("rules"); rb.textContent = "";
    r.rules.forEach((x) => { const d = el("div", null, "rule"); d.append(el("b", x.title), el("span", x.text), el("small", x.cite)); rb.appendChild(d); });
    $("confirm").classList.toggle("hide", !["EXEMPT", "ADVOCATE_REVIEW", "MEETS"].includes(r.status));
    $("short").classList.toggle("hide", r.status !== "NOT_MEETING");
    $("toWrite").classList.toggle("hide", r.status === "NOT_APPLICABLE" || r.status === "NEED_INFO");
    const ul = $("heard"); ul.textContent = "";
    Object.keys(LABEL).forEach((k) => { if (!(k in facts)) return; const li = document.createElement("li"); const b = document.createElement("b"); b.innerHTML = show(facts[k]); li.append(el("span", LABEL[k]), b); ul.appendChild(li); });
    if (facts.disabledCaregiver != null) { const li = document.createElement("li"); const b = document.createElement("b"); b.innerHTML = show(facts.disabledCaregiver); li.append(el("span", "Cares for a person with a disability"), b); ul.appendChild(li); }
    const qc = $("qcard"), qs = $("qs"); qs.textContent = "";
    if (r.status === "NEED_INFO") {
      qc.classList.remove("hide");
      r.missing.forEach((k, i) => {
        const q = el("div", null, "q"); q.appendChild(el("p", r.questions[i])); q.firstChild.style.cssText = "font-weight:700;margin:0 0 8px";
        const row = el("div", null, "row");
        if (k === "hours") { const inp = document.createElement("input"); inp.type = "number"; inp.min = 0; inp.style.maxWidth = "120px"; inp.setAttribute("aria-label", "Hours"); const b = el("button", "Save", "btn small"); b.addEventListener("click", () => { facts.hoursWork = Number(inp.value) || 0; run(); }); row.append(inp, b); }
        else [["Yes", true], ["No", false]].forEach(([t, v]) => { const b = el("button", t, "btn small ghost"); b.addEventListener("click", () => { if (k === "disabledCaregiver") facts[k] = v ? { lives: null, relative: null, hours: null } : false; else if (k === "frail") facts[k] = v ? "undocumented" : "none"; else facts[k] = v; run(); }); row.appendChild(b); });
        q.appendChild(row); qs.appendChild(q);
      });
    } else qc.classList.add("hide");
    $("handtext").classList.add("hide");
    $("sign").scrollIntoView({ block: "start" });
  }
  window.addEventListener("pl-lang", () => { if (lastResult && !$("result").classList.contains("hide")) $("why").textContent = PL_I18N.why(lastResult, facts); });
  $("speak").addEventListener("click", () => lastResult && say($("sign-h").textContent + ". " + $("why").textContent));
  $("handoff").addEventListener("click", async () => {
    if (!lastResult) return;
    const L = ["ProofLine summary (prototype, not a decision)", "Outcome: " + $("sign-h").textContent, "Reason: " + lastResult.why, "Rules used:"].concat(lastResult.rules.map((r) => "- " + r.title + " (" + r.cite + ")")).concat(["Facts as understood:"]).concat(Object.keys(LABEL).filter((k) => facts[k] !== null && facts[k] !== undefined).map((k) => "- " + LABEL[k] + ": " + (typeof facts[k] === "object" ? JSON.stringify(facts[k]) : facts[k]))).concat(["A person needs to confirm before anyone relies on this."]);
    const p = $("handtext"); p.textContent = L.join("\n"); p.classList.remove("hide");
    try { await navigator.clipboard.writeText(L.join("\n")); } catch (e) {}
  });
  $("toWrite").addEventListener("click", () => { const t = { EXEMPT: "exempt", ADVOCATE_REVIEW: "exempt", MEETS: "hours", NOT_MEETING: "appeal" }[lastResult.status] || "exempt"; pickType(t); go("write"); });

  // words -> facts (Claude only extracts)
  $("go").addEventListener("click", async () => {
    const text = $("story").value.trim(); if (!text) return $("story").focus();
    crisisCheck(text); $("go").disabled = true; $("go").textContent = "Reading…";
    try { const f = await askJson("extract", { text }); facts = f && typeof f === "object" ? f : {}; $("say").classList.add("hide"); run(); }
    catch (e) { $("sayNote").textContent = aiReady() ? FRIENDLY : "Typed stories need Claude, which is not available here. Use “Answer questions” instead."; }
    finally { $("go").disabled = false; $("go").textContent = "Check my month"; }
  });

  // hours log
  let hlog = store.get("pl-hours", []);
  function drawHours() {
    const t = hlog.reduce((a, b) => a + b.h, 0);
    $("meterbar").style.width = Math.min(100, (t / 80) * 100) + "%"; $("metertxt").textContent = t + " of 80";
    const tb = $("hlog"); tb.textContent = "";
    hlog.forEach((e, i) => { const tr = document.createElement("tr"); [e.d, { hoursWork: "Paid work", hoursService: "Volunteering", hoursProgram: "Training" }[e.t], e.h + " h"].forEach((x) => tr.appendChild(el("td", x)));
      const td = document.createElement("td"); const b = el("button", "Remove", "btn small ghost"); b.setAttribute("aria-label", "Remove " + e.d); b.addEventListener("click", () => { hlog.splice(i, 1); drawHours(); }); td.appendChild(b); tr.appendChild(td); tb.appendChild(tr); });
    store.set("pl-hours", hlog);
  }
  $("hadd").addEventListener("click", () => { const h = Number($("hhrs").value); if (!(h > 0)) return $("hhrs").focus(); hlog.push({ d: $("hdate").value.trim() || "-", t: $("htype").value, h }); $("hhrs").value = ""; drawHours(); });
  $("hclear").addEventListener("click", () => { hlog = []; drawHours(); });
  $("huse").addEventListener("click", () => { ["hoursWork", "hoursService", "hoursProgram"].forEach((k) => { facts[k] = hlog.filter((e) => e.t === k).reduce((a, b) => a + b.h, 0); }); run(); });
  drawHours();

  // proof files: kept in this browser only (IndexedDB), never uploaded
  const OK_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp", "image/heic"];
  let pdb = null, pmem = [], urls = [];
  const openDb = () => new Promise((res) => {
    try { const r = indexedDB.open("pl-proof", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("files", { keyPath: "id", autoIncrement: true });
      r.onsuccess = () => res(r.result); r.onerror = () => res(null);
    } catch (e) { res(null); }
  });
  const tx = (mode, fn) => new Promise((res, rej) => { const t = pdb.transaction("files", mode); const q = fn(t.objectStore("files")); t.oncomplete = () => res(q.result); t.onerror = t.onabort = () => rej(t.error); });
  async function drawHourFiles() {
    const files = pdb ? await tx("readonly", (s) => s.getAll()) : pmem;
    urls.forEach((u) => URL.revokeObjectURL(u)); urls = [];
    const list = $("plist"); list.textContent = "";
    files.forEach((f) => {
      const li = document.createElement("li"); li.className = "row"; li.style.marginBottom = "6px";
      const a = el("a", "View", "btn small ghost"); const u = URL.createObjectURL(f.blob); urls.push(u); a.href = u; a.target = "_blank"; a.rel = "noopener";
      const b = el("button", "Remove", "btn small ghost"); b.setAttribute("aria-label", "Remove " + f.name);
      b.addEventListener("click", async () => { if (pdb) await tx("readwrite", (s) => s.delete(f.id)); else pmem = pmem.filter((x) => x !== f); $("pmsg").textContent = ""; drawHourFiles(); });
      const n = el("span", f.name, "no-tr"); n.style.overflowWrap = "anywhere";
      li.appendChild(n); li.appendChild(a); li.appendChild(b); list.appendChild(li);
    });
  }
  $("pfile").addEventListener("change", async () => {
    let msg = "Saved on this device.";
    for (const file of Array.from($("pfile").files)) {
      if (OK_TYPES.indexOf(file.type) < 0 || file.size > 10 * 1024 * 1024) { msg = "Please choose a photo or PDF smaller than 10 MB."; continue; }
      const rec = { name: file.name, blob: file };
      try { if (pdb) await tx("readwrite", (s) => s.add(rec)); else pmem.push(rec); }
      catch (e) { msg = "This browser could not save the file."; }
    }
    $("pfile").value = ""; $("pmsg").textContent = msg; drawHourFiles();
  });
  openDb().then((d) => { pdb = d; drawHourFiles(); });

  // ======================= EXPLAIN A LETTER =======================
  const EXAMPLE = "NOTICE OF ACTION. Dear Member: We have not received the information we asked for about your community engagement hours. Your Medicaid coverage will end on February 28, 2027 unless we receive proof of your hours or proof that you qualify for an exemption. Send documents to the address above or call member services. If you disagree with this decision you may ask for a fair hearing within 90 days of the date of this notice.";
  const RECORDED = { kind: "coverage_ending", urgency: "urgent", summary: "Medicaid says it has not received proof of your work hours. Your coverage will end on February 28, 2027 unless you send proof of your hours or proof that you are exempt.", deadline: "February 28, 2027", deadlineQuote: "February 28, 2027", whatToDo: ["Write February 28, 2027 on a calendar now.", "Gather proof of your hours, such as pay stubs or a signed note from a volunteer coordinator. Or gather proof that you are exempt.", "Send the documents to the address on the letter, or call member services and ask how to send them.", "Keep a copy of everything and write down the date you sent it."], whatTheyWant: ["Proof of your community engagement hours", "Or proof that you qualify for an exemption"], canAppeal: true, askTheOffice: ["Will my coverage continue if I ask for a fair hearing?", "Can you confirm in writing that you received my documents?"] };
  $("lex").addEventListener("click", () => { $("ltext").value = EXAMPLE; });
  $("lgo").addEventListener("click", async () => {
    const text = $("ltext").value.trim(); if (!text) return $("ltext").focus();
    crisisCheck(text); const out = $("lout"); out.classList.remove("hide"); out.textContent = "";
    if (!aiReady()) {
      if (norm(text) === norm(EXAMPLE)) { renderLetter(RECORDED, text); out.insertBefore(el("div", "Recorded example. This answer was written ahead of time for the example letter. It shows the kind of answer the live AI explainer gives. For your own letter, use the five-step checklist below.", "notice warn"), out.firstChild); }
      else out.appendChild(el("div", "The live explainer is off on this public site. Use the example letter to see a recorded example, or use the five-step checklist below.", "notice warn"));
      return;
    }
    out.appendChild(el("p", "Reading your letter…", "note"));
    $("lgo").disabled = true;
    try {
      const j = await askJson("letter", { text, lang: window.PL_I18N && PL_I18N.lang !== "en" ? PL_I18N.name() : null }); renderLetter(j, text);
    } catch (e) { out.textContent = ""; out.appendChild(el("div", aiReady() ? FRIENDLY : "The explainer needs Claude, which is not available here. Use the checklist below, or go to Help.", "notice warn")); }
    finally { $("lgo").disabled = false; }
  });
  const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  function renderLetter(j, src) {
    const out = $("lout"); out.textContent = "";
    const U = { urgent: ["red", "Act soon: this letter has a deadline"], soon: ["amber", "This needs an answer"], no_rush: ["", "No deadline found"], unclear: ["blue", "We could not tell how urgent this is"] }[j.urgency] || ["blue", "Read this carefully"];
    const sign = el("div", null, "sign " + U[0]); const si = el("div", null, "sign-in"); si.append(el("h2", U[1]), el("p", j.summary || "")); sign.appendChild(si); out.appendChild(sign);
    const c = el("div", null, "card");
    const verified = j.deadlineQuote && norm(src).includes(norm(j.deadlineQuote));
    c.appendChild(el("h3", "Deadline"));
    if (j.deadline) { c.appendChild(el("p", j.deadline)); c.lastChild.style.margin = "0"; const n = el("p", verified ? "This is in your letter. Write it on a calendar now." : "We could not match this to the words of your letter. Look for the date yourself before you rely on it.", "note"); if (!verified) n.className = "notice warn"; c.appendChild(n); }
    else c.appendChild(el("p", "We did not find a deadline in the letter. Call the number on it and ask if there is one."));
    out.appendChild(c);
    if (Array.isArray(j.whatToDo) && j.whatToDo.length) { const w = el("div", null, "card"); w.appendChild(el("h3", "What to do")); const ol = el("ol", null, "steps"); j.whatToDo.slice(0, 5).forEach((s) => ol.appendChild(el("li", s))); w.appendChild(ol); out.appendChild(w); }
    if (Array.isArray(j.whatTheyWant) && j.whatTheyWant.length) { const w = el("div", null, "card"); w.appendChild(el("h3", "What they are asking for")); const ul = el("ul", null, "steps"); j.whatTheyWant.slice(0, 5).forEach((s) => ul.appendChild(el("li", s))); w.appendChild(ul); out.appendChild(w); }
    const a = el("div", null, "card"); a.appendChild(el("h3", "Can I disagree?"));
    a.appendChild(el("p", j.canAppeal === true ? "The letter says you can ask for a review." : j.canAppeal === false ? "The letter says you cannot ask for a review." : "The letter does not say. Ask the office how to appeal and whether coverage continues while you wait."));
    a.lastChild.style.margin = "0"; out.appendChild(a);
    if (Array.isArray(j.askTheOffice) && j.askTheOffice.length) { const w = el("div", null, "card"); w.appendChild(el("h3", "Ask when you call")); const ul = el("ul", null, "steps"); j.askTheOffice.slice(0, 3).forEach((s) => ul.appendChild(el("li", s))); w.appendChild(ul); out.appendChild(w); }
    const row = el("div", null, "row"); const r1 = el("button", "Write a reply", "btn"); r1.addEventListener("click", () => { pickType(j.kind === "denial" || j.kind === "coverage_ending" ? "appeal" : "exempt"); $("wdet").value = "I got a letter that says: " + (j.summary || "") + (j.deadline ? " The deadline in the letter is " + j.deadline + "." : ""); go("write"); });
    const r2 = el("button", "Read aloud", "btn ghost"); r2.addEventListener("click", () => say((j.summary || "") + " " + (j.deadline ? "Deadline: " + j.deadline + ". " : "") + (j.whatToDo || []).join(". ")));
    row.append(r1, r2); out.appendChild(row);
    out.appendChild(el("p", "Claude can make mistakes. Check the dates and amounts against the letter, and call the office to confirm.", "note"));
  }

  // ======================= WRITE =======================
  const TYPES = {
    exempt: { label: "Tell Medicaid I should be exempt", note: "Says which exemption you think applies and asks for a written answer.", goal: "tell the state Medicaid office that the person believes they qualify for an exemption from the work requirement, say which one using only the rules provided, ask the office to confirm in writing, and ask what proof they need", to: "State Medicaid office" },
    hours: { label: "Report my hours", note: "Lists the hours you worked, volunteered or trained this month.", goal: "report the hours worked, volunteered or spent in a work program this month and ask the office to confirm the hours were recorded", to: "State Medicaid office" },
    appeal: { label: "Ask for a review of a decision", note: "For when coverage was denied or is ending and you disagree.", goal: "ask for a review (appeal or fair hearing) of a decision, say briefly what the person believes is wrong, ask for the reason in writing, and ask whether coverage can continue while the review is pending", to: "State Medicaid office, Appeals" },
    network: { label: "Ask my plan to cover a doctor outside the network", note: "Uses your call log as evidence.", goal: "tell the health plan the person could not get a timely appointment in the plan network, summarize the CALL LOG exactly as given, cite 42 C.F.R. 438.206(b)(4) which says a managed care plan must cover a needed service out of network, adequately and in a timely way, when its network cannot provide it, and ask the plan to authorize care out of network or tell them in writing which in-network provider can see them and when", to: "Health plan, Member Services" },
    doctor: { label: "Ask my doctor for a letter about my health", note: "A short letter from your doctor can help show a health condition limits work.", goal: "ask the person's clinician to write a short letter on their letterhead describing the person's health condition and how it limits their ability to work, so it can be sent with an exemption request", to: "Doctor or clinic" },
    employer: { label: "Ask someone to confirm my hours", note: "For a boss or volunteer coordinator to sign.", goal: "ask a supervisor or volunteer coordinator to sign a short statement of the dates and hours the person worked or volunteered", to: "Supervisor or volunteer coordinator" }
  };
  let wtype = null;
  const wt = $("wtypes");
  Object.entries(TYPES).forEach(([k, t]) => { const b = document.createElement("button"); b.dataset.k = k; b.setAttribute("aria-pressed", "false"); const bb = el("b", t.label), sp = el("span", t.note); b.append(bb, sp); b.addEventListener("click", () => pickType(k)); wt.appendChild(b); });
  function pickType(k) { wtype = k; wt.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.k === k))); ctxNote(); }
  function callSummary() {
    if (!clog.length) return "";
    const c = (r) => clog.filter((e) => e.res === r).length;
    const parts = []; RES.forEach(([v, label]) => { if (c(v)) parts.push(c(v) + " " + label.toLowerCase().replace("medicaid", "Medicaid")); });
    const waits = clog.filter((e) => e.wk).map((e) => e.wk);
    return "I called " + clog.length + " providers from my plan's directory. Results: " + parts.join("; ") + "." + (waits.length ? " Longest wait offered: " + Math.max(...waits) + " weeks." : "");
  }
  function ctxNote() {
    const bits = []; if (lastResult && lastResult.rules.length && (wtype === "exempt" || wtype === "appeal" || wtype === "hours")) bits.push("Your coverage check will be used.");
    if (wtype === "network") bits.push(clog.length ? "Your call log will be used: " + callSummary() : "You have not logged any calls yet. Add them on the Find a doctor page first.");
    $("wctx").textContent = bits.join(" ");
  }
  function ctxFacts() {
    const L = []; if (lastResult) { L.push("Coverage check result: " + lastResult.status + ". " + lastResult.why); L.push("Rules the checker used: " + (lastResult.rules.length ? lastResult.rules.map((r) => r.title + " (" + r.cite + "): " + r.text).join(" | ") : "none")); }
    const h = hlog.reduce((a, b) => a + b.h, 0); if (h) L.push("Hours logged this month: " + h + " (" + ["hoursWork", "hoursService", "hoursProgram"].map((k) => hlog.filter((e) => e.t === k).reduce((a, b) => a + b.h, 0) + " " + k.replace("hours", "").toLowerCase()).join(", ") + ")");
    return L.join("\n");
  }
  function template(k, det) {
    const d = det ? det + "\n\n" : "[Tell them what happened.]\n\n";
    const head = "[Date]\n\n" + TYPES[k].to + "\n[Address]\n\nRe: [your name], member ID [ID]\n\n";
    const tail = "\n\nPlease answer in writing. You can reach me at [phone].\n\nThank you,\n[Your name]";
    const body = {
      exempt: "I am writing to tell you that I believe I qualify for an exemption from the work requirement.\n\n" + d + "Please confirm in writing that I am exempt, and tell me what proof you need from me.",
      hours: "I am writing to report my hours for [month].\n\n" + d + "Please confirm in writing that these hours were recorded.",
      appeal: "I disagree with the decision about my Medicaid coverage dated [date] and I ask for a review.\n\n" + d + "Please send me the reason for the decision in writing, and tell me if my coverage can continue while you review it.",
      network: "I could not get a timely appointment with a provider in your network.\n\n" + (callSummary() || "[List the doctors you called and what happened.]") + "\n\n" + (det ? det + "\n\n" : "") + "Federal rule 42 C.F.R. 438.206(b)(4) says a managed care plan must cover a needed service out of network when its network cannot provide it in a timely way. Please approve care with [provider], or tell me in writing which in-network provider can see me and when.",
      doctor: "I am on Medicaid and I need to show that a health condition limits my ability to work.\n\n" + d + "Could you write a short letter on your letterhead that describes my condition and how it limits my work? I will send it to Medicaid.",
      employer: "I need a short signed note that shows the hours I [worked / volunteered] for you.\n\n" + d + "Could you write the dates and the number of hours, and sign and date it? I will send it to Medicaid."
    }[k];
    return head + body + tail;
  }
  $("wgo").addEventListener("click", async () => {
    if (!wtype) { $("wtypes").querySelector("button").focus(); $("wmsg").textContent = "Pick what to write first."; $("wout").classList.remove("hide"); return; }
    const det = $("wdet").value.trim(); crisisCheck(det);
    $("wout").classList.remove("hide"); $("wesbox").classList.add("hide"); $("wgo").disabled = true; $("wgo").textContent = "Writing…"; $("wmsg").textContent = "";
    try {
      $("letter").value = await ask("write", { goal: TYPES[wtype].goal, to: TYPES[wtype].to, said: det, callLog: wtype === "network" ? callSummary() : "", facts: ctxFacts() });
    } catch (e) { $("letter").value = template(wtype, det); $("wmsg").textContent = aiReady() ? FRIENDLY + " Here is a fill-in template." : "Claude is not available here, so this is a fill-in template."; }
    finally { $("wgo").disabled = false; $("wgo").textContent = "Write my first draft"; $("wout").scrollIntoView({ block: "start" }); }
  });
  async function refine(instr, target, btn) {
    const cur = $("letter").value.trim(); if (!cur) return; btn.disabled = true; $("wmsg").textContent = "Working…";
    try { const r = await ask("refine", { instr, letter: cur }); target.value = r; $("wmsg").textContent = ""; }
    catch (e) { $("wmsg").textContent = aiReady() ? FRIENDLY : "This needs Claude, which is not available here."; }
    finally { btn.disabled = false; }
  }
  $("wshort").addEventListener("click", (e) => refine("Make this letter shorter, about two-thirds as long, without losing any request.", $("letter"), e.target));
  $("wsimple").addEventListener("click", (e) => refine("Rewrite this letter at a 4th to 5th grade reading level with very short sentences.", $("letter"), e.target));
  $("wes").addEventListener("click", (e) => { $("wesbox").classList.remove("hide"); refine("Translate this letter into simple " + (window.PL_I18N && PL_I18N.lang !== "en" ? PL_I18N.name() : "Spanish") + ".", $("letter2"), e.target); });
  $("wsay").addEventListener("click", () => say($("letter").value));
  $("wcopy").addEventListener("click", async () => { try { await navigator.clipboard.writeText($("letter").value); $("wmsg").textContent = "Copied."; } catch (e) { $("letter").select(); $("wmsg").textContent = "Select the text and copy it."; } });

  // ======================= DOCTOR =======================
  const RES = [["disconnected", "Number does not work"], ["nomedicaid", "Not taking Medicaid"], ["noanswer", "No answer after 2 tries"], ["longwait", "Wait of 6 weeks or more"], ["referral", "Needs a referral first"], ["retired", "No longer practicing"], ["open", "Can see me soon"]];
  RES.forEach(([v, l]) => { const o = document.createElement("option"); o.value = v; o.textContent = l; $("cres").appendChild(o); });
  let clog = store.get("pl-calls", []);
  const lab = Object.fromEntries(RES);
  function drawCalls() {
    const tb = $("clog"); tb.textContent = "";
    if (!clog.length) { const tr = document.createElement("tr"); const td = el("td", "No calls yet. Add your first one above."); td.colSpan = 4; tr.appendChild(td); tb.appendChild(tr); }
    clog.forEach((e, i) => { const tr = document.createElement("tr"); [e.d || "-", e.name, lab[e.res] + (e.wk ? " (" + e.wk + " wk)" : "")].forEach((x) => tr.appendChild(el("td", x)));
      const td = document.createElement("td"); const b = el("button", "Remove", "btn small ghost"); b.setAttribute("aria-label", "Remove call to " + e.name); b.addEventListener("click", () => { clog.splice(i, 1); drawCalls(); }); td.appendChild(b); tr.appendChild(td); tb.appendChild(tr); });
    $("csum").textContent = clog.length ? callSummary() : "";
    store.set("pl-calls", clog); ctxNote(); drawProof();
  }
  $("cadd").addEventListener("click", () => { const n = $("cname").value.trim(); if (!n) return $("cname").focus(); clog.push({ name: n.slice(0, 80), res: $("cres").value, wk: Number($("cwk").value) || 0, d: $("cdate").value.trim() }); $("cname").value = ""; $("cwk").value = ""; drawCalls(); });
  $("cletter").addEventListener("click", () => { pickType("network"); go("write"); });
  const SAMPLE_CALLS = [["Dr. A. Rahman, Psychiatry", "disconnected", 0, "Dec 2"], ["Valley Behavioral Health", "nomedicaid", 0, "Dec 2"], ["Dr. L. Ortiz, Psychiatry", "retired", 0, "Dec 3"], ["Ridge Family Counseling", "longwait", 28, "Dec 3"], ["Dr. P. Nguyen, NP", "noanswer", 0, "Dec 4"], ["Hillcrest Clinic", "referral", 0, "Dec 5"], ["Dr. M. Becker, Psychiatry", "nomedicaid", 0, "Dec 8"], ["Riverside Wellness", "longwait", 31, "Dec 8"]];
  $("cexample").addEventListener("click", () => { clog = SAMPLE_CALLS.map(([name, res, wk, d]) => ({ name, res, wk, d })); drawCalls(); });
  $("cclear").addEventListener("click", () => { clog = []; drawCalls(); });
  function drawProof() {
    const box = $("proof"), card = $("proofcard"); box.textContent = ""; card.classList.toggle("hide", !clog.length); if (!clog.length) return;
    const open = clog.filter((c) => c.res === "open").length, waits = clog.filter((c) => c.wk).map((c) => c.wk), bad = clog.length - open;
    const hd = el("div", null, "proofhead");
    [[clog.length, "providers called"], [open, "could see me soon"], [bad, "could not"], [waits.length ? Math.max(...waits) + " wk" : "none", "longest wait offered"]].forEach(([n, t]) => { const s = el("div", null, "stat"); s.append(el("b", String(n)), el("span", t)); hd.appendChild(s); });
    box.appendChild(hd);
    const tw = el("div", null, "tw"), t = document.createElement("table"), th = document.createElement("thead"), hr = document.createElement("tr");
    ["Date", "Provider from the plan list", "Result"].forEach((x) => hr.appendChild(el("th", x))); th.appendChild(hr); t.appendChild(th);
    const tb = document.createElement("tbody"); clog.forEach((e) => { const tr = document.createElement("tr"); [e.d || "-", e.name, lab[e.res] + (e.wk ? " (" + e.wk + " wk)" : "")].forEach((x) => tr.appendChild(el("td", x))); tb.appendChild(tr); });
    t.appendChild(tb); tw.appendChild(t); box.appendChild(tw);
    box.appendChild(el("p", open ? "At least one provider could see you. Try that office before you write a request." : "No provider on the plan list could see you in a timely way. Federal rule 42 C.F.R. 438.206(b)(4) says a Medicaid managed care plan must cover a needed service out of network, adequately and in a timely way, when its network cannot provide it. Your proof file is the evidence for that request.", "prooflaw"));
  }
  $("cprint").addEventListener("click", () => { document.body.classList.add("pp"); window.print(); setTimeout(() => document.body.classList.remove("pp"), 500); });
  drawCalls();

  // simulation (collapsed)
  let called = [];
  function drawSim() {
    const tb = $("simlog"); tb.textContent = "";
    D.providers.forEach((p) => { const tr = document.createElement("tr"); tr.style.cursor = "pointer"; const done = called.includes(p.id);
      const b = document.createElement("td"); if (done) { const s = el("span", p.res, "pill " + p.out); b.appendChild(s); } else b.appendChild(el("span", "waiting", "note"));
      tr.append(el("td", p.name), b); tr.addEventListener("click", () => { if (!done) return; $("simtxt").textContent = p.script; $("simtxt").classList.remove("hide"); }); tb.appendChild(tr); });
  }
  $("runcalls").addEventListener("click", async () => { $("runcalls").disabled = true; for (const p of D.providers) { if (!called.includes(p.id)) { called.push(p.id); drawSim(); await new Promise((r) => setTimeout(r, 350)); } } $("runcalls").disabled = false; });
  $("resetcalls").addEventListener("click", () => { called = []; $("simtxt").classList.add("hide"); drawSim(); });
  drawSim();

  // ======================= ABOUT =======================
  D.counties.forEach(([name, n, ok]) => { const d = el("div", null, "tile"); const b = el("b", name), s = document.createElement("span");
    if (n < D.threshold) { d.classList.add("t-hid"); s.textContent = "Needs " + (D.threshold - n) + " more verified calls"; } else { const pct = Math.round((ok / n) * 100); d.classList.add(pct < 25 ? "t-low" : pct < 50 ? "t-mid" : "t-ok"); s.textContent = pct + "% got an appointment (" + ok + " of " + n + ")"; }
    d.append(b, s); $("tiles").appendChild(d); });
  Object.values(PL.RULES).forEach((r) => { const tr = document.createElement("tr"); [r.title, r.text, r.cite].forEach((x) => tr.appendChild(el("td", x))); $("ruletable").appendChild(tr); });
  $("testline").textContent = "Test: 30 invented cases. The checker matched the answer key on 30 of 30 with hand-written facts, and on 30 of 30 for two separate Claude readings of the stories, with no one wrongly called exempt. The student team wrote the cases, so this is a first test, not proof.";

  // ======================= START =======================
  $("modeSay").classList.add("hide");
  route(); startWizard();
  (async function () {
    if (window.claude && window.claude.use) {
      try { sampleFn = await window.claude.use("sample"); } catch (e) { sampleFn = null; }
      try { dict = await window.claude.use("dictation"); } catch (e) { dict = null; }
      try { tts = await window.claude.use("tts"); } catch (e) { tts = null; }
    }
    if (!sampleFn && /^https?:$/.test(location.protocol)) {
      try { const r = await fetch("/api/ai"); const j = r.ok ? await r.json() : null; apiOk = !!(j && j.ok); } catch (e) { apiOk = false; }
    }
    if (aiReady()) { $("modeSay").classList.remove("hide"); $("modes").classList.remove("hide"); } else { $("lno").classList.remove("hide"); const d = document.querySelector("#v-letter details"); if (d) d.open = true; }
    attachMic($("mic"), $("story")); attachMic($("mic2"), $("ltext")); attachMic($("mic3"), $("wdet"));
  })();
})();
