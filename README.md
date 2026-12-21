# ProofLine

A plain-language guide for people on Medicaid facing the 2027 work requirements. A student prototype for the Presidential SI Challenge (Jericho Science Research).

It does two things that go wrong for real people: it helps you **keep coverage** (check exemptions, track hours, understand and answer letters) and it helps you **get care** (log calls to doctors who do not answer, then turn the log into a request to your plan).

## What is in the site

| Page | What it does | Uses AI? |
|---|---|---|
| Will I keep Medicaid? | One question at a time, then a result with the rule and page number | Optional: say your month in your own words |
| Explain a letter | Plain summary, deadline (checked against the letter), steps to take | Yes |
| Write a letter | Six kinds of letters, shorter, simpler, Spanish, read aloud | Yes (falls back to fill-in templates) |
| Find a doctor | Personal call log that feeds the out-of-network letter | No |
| Get help, About | 211, 988, what is real and what is simulated | No |

## How it decides (the important part)

The language model **never decides eligibility**. It only turns words into a fixed list of facts. `public/rules.js` holds 17 rule entries paraphrased from the federal rule (91 Fed. Reg., 3 June 2026, pp. 33363-33387) and decides one of six outcomes. Every outcome shows the rules it used. Missing facts produce questions, not guesses. A person confirms before anyone relies on it.

## Tests

```
npm test
```

- 30 invented cases with an answer key fixed before any run. The engine matches 30/30 on hand-coded facts and 30/30 on two separate Claude extraction runs (`tests/blind/`), with no one wrongly called exempt.
- This is a smoke test. The cases were written by the student team and the same model family read them. Next step: have a patient advocate write about 10 independent cases.
- `tests/test_api.js` checks the AI endpoint (task whitelist, scrubbing, no key in responses) without calling Anthropic.

## Run it

Open `public/index.html` in a browser, or `npm run serve`. Without the server below, the AI tools fall back to fill-in templates; everything else works.

## Turn on the AI on a public site

1. Deploy this repo to Netlify (publish `public`, functions `netlify/functions`; `netlify.toml` already says so).
2. In Netlify, add the environment variable `ANTHROPIC_API_KEY` (create the key in the Anthropic Console; never commit it).
3. Optional: `PROOFLINE_MODEL` to change the model.

The browser sends only `{task, fields}` to `/api/ai`. Prompts live in `public/prompts.js`, so the endpoint cannot be used as a general proxy. Inputs are capped, Social Security-style numbers are removed before sending, nothing is logged, and there is a best-effort rate limit. Before real users: add a stronger rate limit, a privacy policy, and a security review.

## What is real and what is not

- Real: the rules checker, wizard, hours log, call log, letter tools.
- Simulated: the calling assistant (no real calls are placed).
- Invented data: the county map in About.
- Not built: phone line, real directory calls, a real public map. Placing real calls to clinics needs legal review first (call-recording consent differs by state).

## Limits

Not a lawyer, a state agency or a health plan. Rules vary by state and the short-term hardship exceptions are state options. The half-time education rule and some page markers are approximate. English-only interface; letters can be translated to Spanish.

License: not chosen yet (all rights reserved until the team decides).
