// Tests the AI endpoint without calling Anthropic: validation, task whitelist, key scrubbing, no key leak.
process.env.ANTHROPIC_API_KEY = "test-key-xyz"; let sent = null;
global.fetch = async (url, opt) => { sent = { url, opt }; return { ok: true, json: async () => ({ content: [{ type: "text", text: "ok" }] }) }; };
const { handler } = require("../netlify/functions/ai.js"); const assert = require("assert");
const post = (b) => handler({ httpMethod: "POST", headers: { "x-nf-client-connection-ip": "1.1.1.1" }, body: JSON.stringify(b) });
(async () => {
  assert.strictEqual((await post({ task: "anything", fields: {} })).statusCode, 400);
  assert.strictEqual((await post({ task: "__proto__", fields: {} })).statusCode, 400);
  const r = await post({ task: "write", fields: { goal: "g", to: "t", said: "my ssn is 123-45-6789", facts: "" } });
  assert.strictEqual(r.statusCode, 200); assert(!sent.opt.body.includes("123-45-6789")); assert(!r.body.includes("test-key-xyz"));
  assert.strictEqual(JSON.parse(sent.opt.body).max_tokens, 900);
  assert.strictEqual((await handler({ httpMethod: "POST", headers: {}, body: "x".repeat(21000) })).statusCode, 413);
  assert.strictEqual((await post({ task: "chat", fields: { text: "hi 123-45-6789", history: "", lang: "Spanish" } })).statusCode, 200); assert(!sent.opt.body.includes("123-45-6789"));
  console.log("api tests pass");
})().catch((e) => { console.error(e); process.exit(1); });
