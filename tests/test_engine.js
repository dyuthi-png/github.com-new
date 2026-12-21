// 1) engine on hand-coded facts, 2) engine on two saved Claude extraction runs. The key was fixed before either ran.
const { decide } = require("../public/rules.js"); const cases = require("./cases.js"); const fs = require("fs"), path = require("path");
let fail = 0;
const gold = cases.filter((c) => decide(c.facts).status !== c.key); console.log("gold facts:", cases.length - gold.length + "/" + cases.length); fail += gold.length;
for (const run of ["A", "B"]) {
  const ex = JSON.parse(fs.readFileSync(path.join(__dirname, "blind", "extract_" + run + ".json"), "utf8"));
  let ok = 0, falseExempt = 0;
  for (const c of cases) { const r = decide((ex.find((x) => x.id === c.id) || {}).facts || {}); if (r.status === c.key) ok++; else fail++; if (["EXEMPT", "NOT_APPLICABLE"].includes(r.status) && !["EXEMPT", "NOT_APPLICABLE"].includes(c.key)) falseExempt++; }
  console.log("extraction run " + run + ":", ok + "/" + cases.length, "wrongly exempt:", falseExempt);
}
process.exit(fail ? 1 : 0);
