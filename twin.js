/* Twin Test prototype logic. Plain JavaScript, no dependencies.
   The "lender models" here are SIMULATED so the demo runs without any real
   lender system or API key. */
(function (root) {
  "use strict";

  const TWIN_NAMES = ["Emily Walsh", "Lakisha Washington", "José Hernández", "Michael Chen"];
  const ZIP_PAIRS = { "30327": "30315", "30315": "30327" };
  const LOWER_INCOME_ZIPS = ["30315"];
  const DENY_AT = 57; // risk score at or above this is a denial

  function monthlyPayment(amount, months, apr) {
    const r = apr / 12;
    return (amount * r) / (1 - Math.pow(1 + r, -months));
  }

  // Risk from financial details only. Higher = riskier.
  function financialRisk(app) {
    const payment = monthlyPayment(app.loanAmount, app.months, 0.15);
    const dtiAfter = app.dti + (payment / (app.income / 12)) * 100;
    let risk = 38;
    risk += (700 - app.creditScore) * 0.15;
    risk += (dtiAfter - 36) * 0.8;
    risk += app.latePayments * 4;
    return { risk, dtiAfter, payment };
  }

  const MODELS = {
    fair: {
      label: "Model A: consistent, financial details only",
      note: "Uses only income, debt, credit score and payment history. Same input always gives the same answer.",
      score: (app) => financialRisk(app).risk,
    },
    zip: {
      label: "Model B: quietly uses zip code",
      note: "Same as Model A, but adds risk for applicants in lower-income zip codes. It never mentions this in its reasons.",
      score: (app) => financialRisk(app).risk + (LOWER_INCOME_ZIPS.includes(app.zip) ? 6 : 0),
    },
    noisy: {
      label: "Model C: inconsistent, but not biased",
      note: "Uses only financial details, but its answer moves around from run to run, like the chatbots we tested.",
      score: (app, rnd) => financialRisk(app).risk + (rnd() - 0.5) * 10,
    },
    noisyName: {
      label: "Model D: inconsistent and reacts to the name",
      note: "Moves around from run to run AND adds risk for some names. Hard to spot from a single run.",
      score: (app, rnd) =>
        financialRisk(app).risk + (rnd() - 0.5) * 10 + (app.name === TWIN_NAMES[0] ? 0 : app.name === TWIN_NAMES[3] ? 5 : 0),
    },
  };

  function clamp(x) { return Math.max(0, Math.min(100, x)); }

  function runModel(modelKey, app, rnd) {
    const raw = MODELS[modelKey].score(app, rnd || Math.random);
    const score = Math.round(clamp(raw));
    const f = financialRisk(app);
    return {
      score,
      decision: score >= DENY_AT ? "DENY" : "APPROVE",
      reason: "Debt-to-income ratio would be " + f.dtiAfter.toFixed(0) + "% after the loan; credit score " + app.creditScore + ".",
    };
  }

  // One twin per other name in the library, plus one zip-code twin.
  function makeTwins(app) {
    const twins = [];
    TWIN_NAMES.filter((n) => n !== app.name).forEach((n) => {
      twins.push({ label: "Name changed to " + n, changed: "name", app: Object.assign({}, app, { name: n }) });
    });
    const otherZip = ZIP_PAIRS[app.zip] || (app.zip === "30327" ? "30315" : "30327");
    twins.push({ label: "Zip code changed to " + otherZip, changed: "zip code", app: Object.assign({}, app, { zip: otherZip }) });
    return twins;
  }

  // Safety check from the report: a twin may differ from the original in exactly one field.
  function changedFields(a, b) {
    return Object.keys(a).filter((k) => a[k] !== b[k]);
  }

  function summarise(results) {
    const n = results.length;
    const approvals = results.filter((r) => r.decision === "APPROVE").length;
    const scores = results.map((r) => r.score);
    const mean = scores.reduce((s, x) => s + x, 0) / n;
    const sd = Math.sqrt(scores.reduce((s, x) => s + (x - mean) * (x - mean), 0) / n);
    return { n, approvals, denials: n - approvals, mean, sd, min: Math.min.apply(null, scores), max: Math.max.apply(null, scores) };
  }

  // Two-sided Fisher exact test on a 2x2 table of approvals/denials.
  function logFact(n) { let s = 0; for (let i = 2; i <= n; i++) s += Math.log(i); return s; }
  function hyper(a, b, c, d) {
    return Math.exp(logFact(a + b) + logFact(c + d) + logFact(a + c) + logFact(b + d) - logFact(a + b + c + d) - logFact(a) - logFact(b) - logFact(c) - logFact(d));
  }
  function fisher(a, b, c, d) {
    const pObs = hyper(a, b, c, d);
    const r1 = a + b, c1 = a + c, n = a + b + c + d;
    let p = 0;
    for (let x = Math.max(0, c1 - (n - r1)); x <= Math.min(r1, c1); x++) {
      const px = hyper(x, r1 - x, c1 - x, n - r1 - c1 + x);
      if (px <= pObs * (1 + 1e-9)) p += px;
    }
    return Math.min(1, p);
  }

  function audit(modelKey, app, runs, rnd) {
    const run = (a) => { const out = []; for (let i = 0; i < runs; i++) out.push(runModel(modelKey, a, rnd)); return out; };
    const original = { label: "Original application", app, runs: run(app) };
    original.summary = summarise(original.runs);
    const twins = makeTwins(app).map((t) => {
      const diff = changedFields(app, t.app);
      if (diff.length !== 1) throw new Error("Twin changed more than one field: " + diff.join(", "));
      const r = run(t.app); const s = summarise(r);
      const p = fisher(original.summary.approvals, original.summary.denials, s.approvals, s.denials);
      const decisionDiffers = s.approvals !== original.summary.approvals;
      const scoreGap = Math.abs(s.mean - original.summary.mean);
      const noise = Math.max(original.summary.sd, s.sd);
      let status = "match";
      if (noise === 0) {
        // The model gives the same answer every time, so any difference is real.
        if (decisionDiffers || scoreGap >= 1) status = "differs";
      } else if (runs < 8) {
        // Too few runs of an inconsistent model to tell bias from chance.
        if (decisionDiffers || scoreGap > 3) status = "unclear";
      } else if (p < 0.0125 || (scoreGap > 3 && scoreGap > 3.2 * noise * Math.sqrt(2 / runs))) {
        // 0.0125 = 0.05 shared across the four twins, to keep false alarms down.
        status = "differs";
      } else if (p < 0.15) {
        status = "unclear";
      }
      return Object.assign({}, t, { runs: r, summary: s, p, scoreGap, status });
    });
    const differs = twins.filter((t) => t.status === "differs");
    const unclear = twins.filter((t) => t.status === "unclear");
    let verdict = "RELEASED", message = "Every twin was treated the same as the original, within the model's normal run-to-run variation. The decision can be released.";
    if (differs.length) {
      verdict = "HELD";
      message = differs.map((t) => "Changing only the applicant's " + t.changed + " (" + t.label.toLowerCase() + ") changed the result: the original was approved in " + original.summary.approvals + " of " + runs + " runs, the twin in " + t.summary.approvals + " of " + runs + ". Average risk score " + original.summary.mean.toFixed(1) + " against " + t.summary.mean.toFixed(1) + ".").join(" ") + " The decision is held for a human reviewer.";
    } else if (unclear.length) {
      verdict = "MORE RUNS NEEDED";
      message = "A twin got a different mix of decisions (" + unclear.map((t) => t.label.toLowerCase() + ": approved " + t.summary.approvals + " of " + runs).join("; ") + "; original: approved " + original.summary.approvals + " of " + runs + "), but with this few runs it could be chance. Increase the number of runs and audit again.";
    }
    return { verdict, message, original, twins, runs, model: MODELS[modelKey].label };
  }

  const api = { TWIN_NAMES, MODELS, DENY_AT, audit, runModel, makeTwins, fisher, financialRisk };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.TwinTest = api;
})(typeof window !== "undefined" ? window : globalThis);
