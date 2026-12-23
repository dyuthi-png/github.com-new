// ProofLine AI endpoint. The browser sends only {task, fields}. The prompts live in public/prompts.js,
// so this server cannot be used as a free general-purpose proxy for the API key.
const P = require("../../public/prompts.js");
const MODEL = process.env.PROOFLINE_MODEL || "claude-sonnet-5-5";
const CHAT_MODEL = process.env.PROOFLINE_CHAT_MODEL || "claude-haiku-5-5"; // cheaper, quick replies
const hits = new Map(); // best-effort, per warm instance: 20 requests per 10 minutes per IP
const json = (code, body) => ({ statusCode: code, headers: { "content-type": "application/json", "cache-control": "no-store" }, body: JSON.stringify(body) });

exports.handler = async (event) => {
  if (event.httpMethod === "GET") return json(200, { ok: !!process.env.ANTHROPIC_API_KEY });
  if (event.httpMethod !== "POST") return json(405, { error: "method" });
  if (!process.env.ANTHROPIC_API_KEY) return json(503, { error: "not configured" });
  if ((event.body || "").length > 20000) return json(413, { error: "too large" });
  const ip = (event.headers["x-nf-client-connection-ip"] || event.headers["x-forwarded-for"] || "unknown").split(",")[0].trim();
  const now = Date.now(), recent = (hits.get(ip) || []).filter((t) => now - t < 600000);
  if (recent.length >= 20) return json(429, { error: "slow down" });
  hits.set(ip, recent.concat(now));
  let task, fields;
  try { ({ task, fields } = JSON.parse(event.body || "{}")); } catch (e) { return json(400, { error: "bad json" }); }
  if (!Object.prototype.hasOwnProperty.call(P.TASKS, task)) return json(400, { error: "unknown task" });
  let prompt; try { prompt = P.build(task, fields); } catch (e) { return json(400, { error: "bad fields" }); }
  try {
    const r = await fetch((process.env.ANTHROPIC_BASE_URL || "https://api.anthropic.com") + "/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": process.env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: task === "chat" ? CHAT_MODEL : MODEL, max_tokens: P.TASKS[task], system: "You are the language helper inside ProofLine, a guide for people on Medicaid. You never decide eligibility and never give legal advice. Follow the task exactly.", messages: [{ role: "user", content: prompt }] })
    });
    if (!r.ok) return json(502, { error: "upstream " + r.status }); // nothing from the request is logged
    const j = await r.json();
    return json(200, { text: (j.content || []).filter((b) => b.type === "text").map((b) => b.text).join("") });
  } catch (e) { return json(502, { error: "upstream" }); }
};
