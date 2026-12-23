/* "Ask ProofLine": a chat helper that answers in plain words and takes people to the right page.
 * Uses /api/ai when the site has AI turned on; otherwise a small keyword guide, so it always works. */
(function () {
  const LG = ["en", "es", "zh", "vi", "tl", "ko", "ru"];
  // each row follows the order of LG
  const S = {
    open: ["Ask for help", "Pida ayuda", "寻求帮助", "Hỏi trợ giúp", "Humingi ng tulong", "도움 요청", "Помощь"],
    title: ["ProofLine helper", "Asistente de ProofLine", "ProofLine 助手", "Trợ lý ProofLine", "Katulong ng ProofLine", "ProofLine 도우미", "Помощник ProofLine"],
    hello: ["Hi! Tell me what you need help with, or tap a button below.", "¡Hola! Dígame con qué necesita ayuda o toque un botón.", "您好！请告诉我您需要什么帮助，或点下面的按钮。", "Xin chào! Hãy cho tôi biết bạn cần giúp gì, hoặc bấm một nút bên dưới.", "Kumusta! Sabihin kung saan mo kailangan ng tulong, o pindutin ang isang button.", "안녕하세요! 무엇을 도와드릴지 말씀하시거나 아래 버튼을 누르세요.", "Здравствуйте! Напишите, с чем нужна помощь, или нажмите кнопку ниже."],
    ph: ["Type your question", "Escriba su pregunta", "输入您的问题", "Nhập câu hỏi", "I-type ang tanong", "질문을 입력하세요", "Введите вопрос"],
    send: ["Send", "Enviar", "发送", "Gửi", "Ipadala", "보내기", "Отправить"],
    talk: ["Speak", "Hablar", "说话", "Nói", "Magsalita", "말하기", "Говорить"],
    loud: ["Read answers aloud", "Leer respuestas en voz alta", "朗读回答", "Đọc to câu trả lời", "Basahin nang malakas", "답변 소리 내어 읽기", "Читать ответы вслух"],
    priv: ["Do not type your name, ID number or Social Security number. Questions may be sent to an AI service. It can make mistakes and does not decide your coverage.", "No escriba su nombre, número de identificación ni de Seguro Social. Las preguntas pueden enviarse a un servicio de IA. Puede equivocarse y no decide su cobertura.", "请勿输入姓名、证件号或社会安全号码。问题可能会发送给 AI 服务。AI 可能出错，也不决定您的保险资格。", "Đừng nhập tên, số giấy tờ hoặc số An sinh Xã hội. Câu hỏi có thể được gửi đến dịch vụ AI. AI có thể sai và không quyết định bảo hiểm của bạn.", "Huwag i-type ang pangalan, ID number o Social Security number. Maaaring ipadala ang tanong sa isang AI service. Puwede itong magkamali at hindi ito ang nagpapasya sa coverage mo.", "이름, 신분증 번호, 사회보장번호는 입력하지 마세요. 질문은 AI 서비스로 전송될 수 있습니다. AI는 틀릴 수 있으며 보험 자격을 결정하지 않습니다.", "Не указывайте имя, номер документа или номер соцстрахования. Вопросы могут отправляться в службу ИИ. ИИ может ошибаться и не решает вопрос о страховке."],
    go: ["Take me there", "Llévame allí", "带我去", "Đưa tôi đến đó", "Dalhin ako doon", "바로 가기", "Перейти"],
    wait: ["Thinking…", "Pensando…", "思考中…", "Đang trả lời…", "Sandali…", "생각 중…", "Думаю…"],
    check: ["Do I keep my Medicaid?", "¿Conservo mi Medicaid?", "我能保住 Medicaid 吗？", "Tôi có giữ được Medicaid?", "Mananatili ba ang Medicaid ko?", "Medicaid를 유지할 수 있나요?", "Сохраню ли я Medicaid?"],
    hours: ["Track my hours", "Anotar mis horas", "记录我的小时数", "Ghi lại số giờ", "Itala ang oras ko", "시간 기록하기", "Учёт моих часов"],
    letter: ["I got a letter", "Recibí una carta", "我收到了一封信", "Tôi nhận được thư", "May natanggap akong sulat", "편지를 받았어요", "Я получил письмо"],
    doctor: ["I can’t find a doctor", "No encuentro médico", "我找不到医生", "Tôi không tìm được bác sĩ", "Wala akong mahanap na doktor", "의사를 못 찾겠어요", "Не могу найти врача"],
    help: ["Talk to a person", "Hablar con una persona", "找真人帮忙", "Nói chuyện với người thật", "Makausap ang tao", "사람과 상담하기", "Поговорить с человеком"],
    a_check: ["Answer a few short questions and ProofLine shows which rule may apply to you. Your state makes the final decision.", "Conteste unas preguntas cortas y ProofLine le muestra qué regla puede aplicarle. Su estado decide.", "回答几个简短问题，ProofLine 会显示可能适用于您的规定。最终由您所在的州决定。", "Trả lời vài câu hỏi ngắn, ProofLine sẽ cho biết quy định nào có thể áp dụng. Tiểu bang quyết định cuối cùng.", "Sagutin ang ilang maikling tanong at ipapakita ng ProofLine ang patakarang maaaring angkop. Ang estado ang magpapasya.", "짧은 질문에 답하면 해당될 수 있는 규정을 보여 드립니다. 최종 결정은 주에서 합니다.", "Ответьте на несколько вопросов, и ProofLine покажет, какое правило может к вам относиться. Решает ваш штат."],
    a_hours: ["On the Keep my coverage page, open the hours log. Add your hours and a photo or PDF of pay stubs or a signed note.", "En la página de cobertura, abra el registro de horas. Anote sus horas y agregue una foto o PDF de sus talones de pago o una nota firmada.", "在“保住我的保险”页面打开小时记录，填写小时数，并添加工资单或签名证明的照片或 PDF。", "Ở trang giữ bảo hiểm, mở sổ ghi giờ. Thêm số giờ và ảnh hoặc PDF phiếu lương hay giấy xác nhận có chữ ký.", "Sa pahina ng coverage, buksan ang talaan ng oras. Ilagay ang oras at litrato o PDF ng pay stub o pinirmahang sulat.", "보험 유지 페이지에서 시간 기록을 여세요. 시간을 입력하고 급여 명세서나 서명된 확인서의 사진 또는 PDF를 추가하세요.", "На странице о страховке откройте журнал часов. Добавьте часы и фото или PDF расчётных листков или подписанной справки."],
    a_letter: ["Open Letters. Look for the deadline first, then what they want from you.", "Abra Cartas. Busque primero la fecha límite y luego lo que le piden.", "打开“信件”。先找截止日期，再看对方要您做什么。", "Mở mục Thư. Tìm hạn chót trước, rồi xem họ yêu cầu gì.", "Buksan ang Mga sulat. Hanapin muna ang deadline, saka ang hinihingi nila.", "편지 페이지를 여세요. 먼저 마감일을, 그다음 요청 사항을 확인하세요.", "Откройте «Письма». Сначала найдите срок, затем что от вас требуют."],
    a_doctor: ["Open Find a doctor. Write down each call you make, then use that record to ask your health plan for help.", "Abra Buscar un médico. Anote cada llamada y use ese registro para pedir ayuda a su plan de salud.", "打开“找医生”。记录每一次电话，再用这份记录向您的健康计划求助。", "Mở mục Tìm bác sĩ. Ghi lại mỗi cuộc gọi rồi dùng ghi chép đó để nhờ chương trình bảo hiểm giúp.", "Buksan ang Maghanap ng doktor. Isulat ang bawat tawag, saka gamitin ito para humingi ng tulong sa health plan.", "의사 찾기를 여세요. 전화할 때마다 기록한 뒤 그 기록으로 건강 플랜에 도움을 요청하세요.", "Откройте «Найти врача». Записывайте каждый звонок и с этой записью обратитесь в свой план."],
    a_help: ["Call 211, or call the number on your Medicaid card. The Help page has more places.", "Llame al 211 o al número de su tarjeta de Medicaid. La página de Ayuda tiene más opciones.", "请拨打 211，或拨打 Medicaid 卡上的号码。帮助页面还有更多渠道。", "Gọi 211 hoặc số trên thẻ Medicaid. Trang Trợ giúp có thêm nơi liên hệ.", "Tumawag sa 211 o sa numero sa Medicaid card mo. May iba pang mapupuntahan sa pahina ng Tulong.", "211 또는 Medicaid 카드의 번호로 전화하세요. 도움말 페이지에 더 많은 곳이 있습니다.", "Позвоните 211 или по номеру на карте Medicaid. Другие варианты — на странице «Помощь»."],
    crisis: ["You are not alone. Call or text 988 now. It is free, day and night. If you are in danger, call 911.", "No está solo. Llame o envíe un texto al 988 ahora. Es gratis, día y noche. Si está en peligro, llame al 911.", "您并不孤单。请现在拨打或发短信至 988，全天免费。如有危险，请拨打 911。", "Bạn không đơn độc. Hãy gọi hoặc nhắn 988 ngay. Miễn phí, cả ngày lẫn đêm. Nếu đang nguy hiểm, gọi 911.", "Hindi ka nag-iisa. Tumawag o mag-text sa 988 ngayon. Libre ito, araw at gabi. Kung nanganganib ka, tumawag sa 911.", "혼자가 아닙니다. 지금 988에 전화하거나 문자를 보내세요. 24시간 무료입니다. 위험한 상황이면 911에 전화하세요.", "Вы не одни. Позвоните или напишите на 988 прямо сейчас. Это бесплатно, круглосуточно. Если вы в опасности, звоните 911."]
  };
  const CRISIS = /suicid|kill myself|end my life|want to die|hurt myself|self.?harm|quitarme la vida|quiero morir|suicidarme|自杀|不想活|tự tử|muốn chết|magpakamatay|gusto ko nang mamatay|자살|죽고 싶|покончить с собой|хочу умереть|самоубий/i;
  const KEYS = [ // order matters: the more specific topics first
    ["hours", /\bhours?\b|pay ?stub|timesheet|volunteer|horas|小时|工资单|giờ|phiếu lương|\boras\b|시간|급여|час[ыов]/i],
    ["letter", /letter|notice|mail|deadline|appeal|denied|carta|aviso|信|截止|thư|hạn chót|sulat|편지|통지|письм|срок/i],
    ["doctor", /doctor|appointment|therap|psychiatr|clinic|provider|médico|doctora|cita|医生|预约|bác sĩ|lịch hẹn|doktor|의사|진료|врач/i],
    ["help", /person|human|call someone|phone|persona|llamar|人工|真人|người thật|makausap|\btao\b|상담|человек|позвонить/i],
    ["check", /medicaid|cover|qualify|exempt|eligib|work rule|cobertura|califico|保险|资格|豁免|bảo hiểm|miễn|보험|자격|면제|страхов|освобожд/i]
  ];
  const PAGE = { check: "check", hours: "check", letter: "letter", doctor: "doctor", help: "help", write: "write", home: "home" };
  const lang = () => (window.PL_I18N ? PL_I18N.lang : "en");
  const t = (k) => S[k][Math.max(0, LG.indexOf(lang()))];
  const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  const css = document.createElement("style");
  css.textContent = `#plh-open{position:fixed;right:16px;bottom:70px;z-index:2147483000;border-radius:30px;box-shadow:0 6px 20px rgba(30,45,60,.25)}
#plh{position:fixed;right:16px;bottom:64px;z-index:2147483001;width:min(380px,calc(100vw - 24px));height:min(560px,calc(100vh - 76px));display:flex;flex-direction:column;background:#fff;border:2px solid var(--line);border-radius:14px;box-shadow:0 12px 40px rgba(30,45,60,.25);overflow:hidden}
#plh header{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:10px 14px;background:var(--blue);color:#fff;font-weight:600}
#plh header button{background:none;border:0;color:#fff;font-size:1.4rem;cursor:pointer;min-width:44px;min-height:44px}
#plh-log{flex:1;overflow:auto;padding:12px;display:flex;flex-direction:column;gap:8px;font-size:.95rem}
#plh-log .m{padding:9px 12px;border-radius:12px;background:var(--panel);align-self:flex-start;max-width:90%;white-space:pre-wrap}
#plh-log .u{background:var(--info-bg);align-self:flex-end}
#plh-log .red{background:var(--red-bg)}
#plh-log .btn{align-self:flex-start}
#plh-chips{display:flex;flex-wrap:wrap;gap:6px}
#plh form{display:flex;gap:6px;padding:8px 10px;border-top:1px solid var(--line)}
#plh form input{flex:1;min-width:0}
#plh .foot{padding:0 12px 10px;font-size:.72rem;color:var(--soft)}
#plh .foot label{display:flex;gap:6px;align-items:center;font-size:.8rem;margin-bottom:4px}`;
  document.head.appendChild(css);

  const openBtn = mk("button", "btn no-tr"); openBtn.id = "plh-open"; openBtn.type = "button";
  const box = mk("div", "no-tr hide"); box.id = "plh"; box.setAttribute("role", "dialog");
  box.innerHTML = '<header><span id="plh-title"></span><button type="button" id="plh-x" aria-label="Close">×</button></header><div id="plh-log" aria-live="polite"></div><form id="plh-form"><input type="text" id="plh-in" maxlength="400" autocomplete="off"><button type="button" class="btn ghost small hide" id="plh-mic">🎤</button><button class="btn small" id="plh-send"></button></form><div class="foot"><label><input type="checkbox" id="plh-loud"><span id="plh-loudt"></span></label><div id="plh-priv"></div></div>';
  document.body.append(openBtn, box);
  const $ = (id) => document.getElementById(id);
  const log = $("plh-log"), input = $("plh-in");
  let history = [], aiOn = null, busy = false;

  function scroll() { log.scrollTop = log.scrollHeight; }
  function bubble(text, cls) { const m = mk("div", "m" + (cls ? " " + cls : ""), text); log.appendChild(m); scroll(); return m; }
  function speak(text) {
    if (!$("plh-loud").checked || !window.speechSynthesis) return;
    speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = window.PL_I18N ? PL_I18N.speech() : "en-US"; speechSynthesis.speak(u);
  }
  function goTo(key) {
    location.hash = "#" + PAGE[key];
    if (key === "hours") setTimeout(() => { const d = $("hoursbox"); if (d) { d.open = true; d.scrollIntoView({ behavior: "smooth" }); } }, 80);
    close();
  }
  function answer(text, page, cls) {
    bubble(text, cls); speak(text);
    if (page && PAGE[page]) { const b = mk("button", "btn small", t("go") + " →"); b.type = "button"; b.addEventListener("click", () => goTo(page)); log.appendChild(b); scroll(); }
    history.push("Helper: " + text);
  }
  function chips() {
    const c = mk("div"); c.id = "plh-chips";
    ["check", "hours", "letter", "doctor", "help"].forEach((k) => { const b = mk("button", "btn ghost small", t(k)); b.type = "button"; b.addEventListener("click", () => { bubble(t(k), "u"); history.push("Person: " + t(k)); answer(t("a_" + k), k); }); c.appendChild(b); });
    log.appendChild(c);
  }
  function guide(text) { const hit = KEYS.find(([, re]) => re.test(text)); if (hit) answer(t("a_" + hit[0]), hit[0]); else { answer(t("hello")); chips(); scroll(); } }

  async function ready() {
    if (aiOn !== null) return aiOn;
    try { const r = await fetch("/api/ai"); const j = r.ok ? await r.json() : null; aiOn = !!(j && j.ok); } catch (e) { aiOn = false; }
    return aiOn;
  }
  async function send(text) {
    text = text.trim(); if (!text || busy) return;
    busy = true; bubble(text, "u"); input.value = "";
    const before = history.slice(-6).join("\n"); history.push("Person: " + text);
    if (CRISIS.test(text)) { answer(t("crisis"), "help", "red"); busy = false; return; }
    const w = bubble(t("wait"));
    try {
      if (!(await ready())) throw new Error("off");
      const res = await fetch("/api/ai", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ task: "chat", fields: { text, history: before, lang: window.PL_I18N ? PL_I18N.name() : "English" } }) });
      if (!res.ok) throw new Error("api");
      const raw = String((await res.json()).text || "");
      const j = JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1));
      if (!j.reply) throw new Error("empty");
      w.remove(); answer(String(j.reply), j.page);
    } catch (e) { w.remove(); guide(text); }
    busy = false;
  }

  function labels() {
    openBtn.textContent = "💬 " + t("open"); $("plh-title").textContent = t("title"); input.placeholder = t("ph"); input.setAttribute("aria-label", t("ph"));
    $("plh-send").textContent = t("send"); $("plh-loudt").textContent = t("loud"); $("plh-priv").textContent = t("priv"); $("plh-mic").setAttribute("aria-label", t("talk")); box.setAttribute("aria-label", t("title"));
  }
  function reset() { log.textContent = ""; history = []; bubble(t("hello")); chips(); }
  function open() { box.classList.remove("hide"); openBtn.classList.add("hide"); if (!log.children.length) reset(); input.focus(); }
  function close() { box.classList.add("hide"); openBtn.classList.remove("hide"); if (window.speechSynthesis) speechSynthesis.cancel(); }
  openBtn.addEventListener("click", open); $("plh-x").addEventListener("click", close);
  box.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
  $("plh-form").addEventListener("submit", (e) => { e.preventDefault(); send(input.value); });
  window.addEventListener("pl-lang", () => { labels(); if (log.children.length) reset(); });
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (SR) {
    const mic = $("plh-mic"); mic.classList.remove("hide"); let rec = null;
    mic.addEventListener("click", () => {
      if (rec) { rec.stop(); return; }
      rec = new SR(); rec.lang = window.PL_I18N ? PL_I18N.speech() : "en-US";
      rec.onresult = (e) => { $("plh-loud").checked = true; send(e.results[0][0].transcript); };
      rec.onend = () => { rec = null; mic.setAttribute("aria-pressed", "false"); };
      rec.onerror = rec.onend; mic.setAttribute("aria-pressed", "true"); rec.start();
    });
  }
  labels();
})();
