const T = require("./twin.js");
const app = { name: "Emily Walsh", zip: "30327", income: 48000, creditScore: 655, dti: 34, latePayments: 1, loanAmount: 12000, months: 36 };
console.log("financial", T.financialRisk(app));
let seed = 42; const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
for (const m of Object.keys(T.MODELS)) for (const runs of [3, 20]) {
  const a = T.audit(m, app, runs, rnd);
  console.log(m, "runs", runs, "->", a.verdict, "| orig", a.original.summary.approvals + "/" + runs, a.original.summary.mean.toFixed(1), "| twins", a.twins.map(t => t.summary.approvals + ":" + t.status).join(" "));
}
console.log("fisher 10/0 vs 5/5 =", T.fisher(10,0,5,5).toFixed(4), "(expect 0.0325)");
for (const m of ["noisy","noisyName","zip","fair"]) for (const runs of [3,10,20]) {
  const c = {}; for (let i=0;i<300;i++){ const v=T.audit(m, app, runs, rnd).verdict; c[v]=(c[v]||0)+1; }
  console.log(m, runs, JSON.stringify(c));
}
