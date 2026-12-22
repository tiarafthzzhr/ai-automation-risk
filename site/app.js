(function () {
  "use strict";
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fmtK = v => (Math.abs(v) >= 1000 ? (v / 1000).toFixed(1) + "k" : String(v));
  const signed = (v, d = 1) => (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toFixed(d);

  /* =====================================================
     Theme toggle
     ===================================================== */
  const root = document.documentElement;
  function paintThemeBtn() {
    const dark = root.getAttribute("data-theme") === "dark";
    $("#themeIcon").textContent = dark ? "☀" : "☾";
    $("#themeTxt").textContent = dark ? "Light" : "Dark";
  }
  $("#themeBtn").addEventListener("click", () => {
    const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
    root.setAttribute("data-theme", next);
    try { localStorage.setItem("theme", next); } catch (e) {}
    paintThemeBtn();
  });
  paintThemeBtn();

  /* =====================================================
     Navigation: menu, scrollspy, progress, back to top
     ===================================================== */
  const toc = $("#toc"), menuBtn = $("#menuBtn");
  menuBtn.addEventListener("click", () => {
    const open = toc.classList.toggle("open"); menuBtn.setAttribute("aria-expanded", open);
  });
  $$("#toc a").forEach(a => a.addEventListener("click", () => { toc.classList.remove("open"); menuBtn.setAttribute("aria-expanded", false); }));

  const links = $$("#toc ol a");
  const targets = links.map(a => document.getElementById(a.getAttribute("href").slice(1))).filter(Boolean);
  const spy = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      links.forEach(l => {
        const on = l.getAttribute("href") === "#" + e.target.id;
        l.classList.toggle("active", on);
        if (on) $("#currentSec").textContent = l.textContent.replace(/^\d+/, "");
      });
    });
  }, { rootMargin: "-25% 0px -65% 0px" });
  targets.forEach(t => spy.observe(t));

  const progress = $("#progress"), toTop = $("#toTop");
  function onScroll() {
    const h = document.documentElement.scrollHeight - innerHeight;
    progress.style.width = (h > 0 ? (scrollY / h) * 100 : 0) + "%";
    toTop.classList.toggle("show", scrollY > 900);
  }
  addEventListener("scroll", onScroll, { passive: true }); onScroll();
  toTop.addEventListener("click", () => scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" }));

  /* reveal on scroll */
  const rev = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); rev.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px" });
  $$(".reveal").forEach(el => rev.observe(el));

  /* hero count-up */
  $$("[data-count]").forEach(el => {
    const end = parseFloat(el.dataset.count), dec = +el.dataset.dec;
    if (reduceMotion) return;
    const t0 = performance.now(), dur = 1100;
    (function step(t) {
      const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      el.textContent = (end * e).toFixed(dec);
      if (p < 1) requestAnimationFrame(step);
    })(t0);
    setTimeout(() => { el.textContent = end.toFixed(dec); }, dur + 400);   // guarantee the exact final value
  });

  /* =====================================================
     Tooltip
     ===================================================== */
  const tip = $("#tip");
  function bindTip(el, getHtml) {
    el.addEventListener("mousemove", e => {
      tip.innerHTML = getHtml(); tip.classList.add("show");
      const x = Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 8);
      const y = e.clientY + 16 + tip.offsetHeight > innerHeight ? e.clientY - tip.offsetHeight - 10 : e.clientY + 16;
      tip.style.left = x + "px"; tip.style.top = y + "px";
    });
    el.addEventListener("mouseleave", () => tip.classList.remove("show"));
  }

  /* =====================================================
     Segmented controls
     ===================================================== */
  function seg(id, onChange) {
    const box = $("#" + id);
    box.addEventListener("click", e => {
      const b = e.target.closest("button"); if (!b) return;
      $$("button", box).forEach(x => x.setAttribute("aria-pressed", x === b));
      onChange(b.dataset.k);
    });
    return () => $("button[aria-pressed=true]", box).dataset.k;
  }

  /* =====================================================
     Reusable animated bar chart (keyed rows)
     ===================================================== */
  function renderBars(el, ticksEl, rows, o) {
    const span = o.max - o.min, pos = v => ((Math.max(o.min, Math.min(o.max, v)) - o.min) / span) * 100;
    const base = pos(o.base != null ? o.base : Math.max(o.min, Math.min(0, o.max)));
    el._m = el._m || new Map();
    const seen = new Set();
    rows.forEach(r => {
      let n = el._m.get(r.key);
      if (!n) {
        n = { lab: document.createElement("div"), track: document.createElement("div"), bar: document.createElement("div"), ci: document.createElement("div"), val: document.createElement("div") };
        n.lab.className = "lab"; n.track.className = "track"; n.bar.className = "bar"; n.ci.className = "ci"; n.val.className = "val";
        n.bar.style.left = base + "%"; n.bar.style.width = "0%";
        n.track.append(n.bar, n.ci);
        if (o.min < 0) { const z = document.createElement("div"); z.className = "zero"; z.style.left = base + "%"; n.track.appendChild(z); }
        bindTip(n.track, () => o.tip(n.r));
        el._m.set(r.key, n);
      }
      n.r = r;
      n.lab.textContent = r.label; n.lab.title = r.label; n.lab.classList.toggle("sel", !!r.sel);
      const b = pos(r.v);
      requestAnimationFrame(() => {
        n.bar.style.left = Math.min(base, b) + "%";
        n.bar.style.width = Math.max(Math.abs(b - base), 0.5) + "%";
      });
      n.bar.classList.toggle("neg", r.v < (o.base || 0));
      n.bar.style.background = o.color ? o.color(r) : "var(--s1)";
      n.bar.style.opacity = r.dim ? 0.35 : 1;
      if (r.lo != null) { n.ci.style.display = ""; n.ci.style.left = pos(r.lo) + "%"; n.ci.style.width = (pos(r.hi) - pos(r.lo)) + "%"; }
      else n.ci.style.display = "none";
      n.val.textContent = o.fmt(r.v);
      el.append(n.lab, n.track, n.val);
      seen.add(r.key);
    });
    el._m.forEach((n, k) => { if (!seen.has(k)) { n.lab.remove(); n.track.remove(); n.val.remove(); el._m.delete(k); } });
    if (ticksEl) {
      ticksEl.innerHTML = "";
      o.ticks.forEach(t => { const s = document.createElement("span"); s.style.left = pos(t) + "%"; s.textContent = o.tickFmt ? o.tickFmt(t) : o.fmt(t); ticksEl.appendChild(s); });
    }
  }
  function fillTable(table, header, rows) {
    table.innerHTML = "<thead><tr>" + header.map((h, i) => `<th${i ? ' class="n"' : ""}>${h}</th>`).join("") + "</tr></thead><tbody>" +
      rows.map(r => "<tr>" + r.map((c, i) => `<td${i ? ' class="n"' : ""}>${c}</td>`).join("") + "</tr>").join("") + "</tbody>";
  }

  /* =====================================================
     Lightbox with gallery navigation
     ===================================================== */
  const FIGS = [
    ["fig01_numeric_distributions", "Numeric feature distributions, train vs test"], ["fig02_categorical", "Categorical levels and target by category"],
    ["fig03_target", "Target and logit(target) distributions"], ["fig04_correlation", "Spearman correlation matrix"],
    ["fig05_marginal_screening", "Single-feature screening vs permutation null"], ["fig06_signals_f1_f6", "Signals F1–F6"],
    ["fig07_signals_f7_f8_residual", "Signals F7–F8 in residuals"], ["fig08_placebo", "Placebo test per block"],
    ["fig09_seed_structure", "Seed cluster structure"], ["fig10_leakage_proof", "Proof that random K-fold leaks"],
    ["fig11_screening_266", "Screening of 266 extra candidates"], ["fig12_tuning_history", "Optuna tuning history"],
    ["fig13_glm_c_curve", "GLM regularization curve"], ["fig14_training_curves", "Training curves (LGB, XGB, CatBoost, MLP)"],
    ["fig15_ebm_terms", "EBM: most important terms"], ["fig16_holdout_results", "Holdout results for 13 models"],
    ["fig17_residual_correlation", "Residual correlation between models"], ["fig18_final_diagnostics", "Final model diagnostics"],
    ["fig19_segment_errors", "Error by job role and sector"], ["fig20_test_predictions", "Test predictions vs train target"],
    ["fig21_noise_model", "Noise model comparison"], ["fig22_interactions", "Hypothesis-free interaction ranking"],
    ["fig23_simulation", "Simulation study vs oracle"], ["fig24_detection_power", "Detection power of the screen"],
    ["fig25_multiple_testing", "Multiple-testing correction"], ["fig26_conformal_coverage", "Conformal coverage by decile"],
    ["fig27_partial_dependence", "Partial dependence with bootstrap bands"], ["fig28_posterior_scales", "Bayesian posterior scale per column group"],
    ["fig29_whatif", "What-if interventions"],
    ["fig30_risk_ranking", "Risk ranking by occupation and sector"], ["fig31_shapley", "Shapley attributions"],
    ["fig32_recourse", "Minimum-cost recourse from high risk"], ["fig33_budget", "Budget allocation policies"],
    ["fig34_soft_thresholds", "Robustness to soft thresholds"], ["fig35_thresholds", "High-risk threshold and margin"], ["fig36_equity", "Fairness of the allocation"],
    ["fig37_scorecard", "Hand-computable scorecard"]
  ].map(([f, t], i) => ({ src: `assets/figs/${f}.png`, title: `Figure ${i + 1} · ${t}` }));

  const lb = $("#lightbox"), lbImg = $("img", lb), lbCap = $("#lbCap");
  let lbList = FIGS, lbIdx = 0;
  function openLb(list, i) { lbList = list; lbIdx = i; showLb(); lb.classList.add("open"); document.body.style.overflow = "hidden"; }
  function showLb() {
    const it = lbList[lbIdx]; lbImg.src = it.src; lbImg.alt = it.title; lbCap.textContent = it.title;
    $("#lbPrev").style.display = $("#lbNext").style.display = lbList.length > 1 ? "" : "none";
  }
  function closeLb() { lb.classList.remove("open"); document.body.style.overflow = ""; }
  const stepLb = d => { lbIdx = (lbIdx + d + lbList.length) % lbList.length; showLb(); };
  $("#lbPrev").addEventListener("click", e => { e.stopPropagation(); stepLb(-1); });
  $("#lbNext").addEventListener("click", e => { e.stopPropagation(); stepLb(1); });
  $("#lbClose").addEventListener("click", closeLb);
  lb.addEventListener("click", e => { if (e.target === lb) closeLb(); });
  document.addEventListener("keydown", e => {
    if (!lb.classList.contains("open")) return;
    if (e.key === "Escape") closeLb(); if (e.key === "ArrowRight") stepLb(1); if (e.key === "ArrowLeft") stepLb(-1);
  });
  $$(".fig img").forEach(img => img.addEventListener("click", () => {
    const i = FIGS.findIndex(f => img.getAttribute("src") === f.src);
    if (i >= 0) openLb(FIGS, i); else openLb([{ src: img.src, title: img.alt }], 0);
  }));
  const grid = $("#galleryGrid");
  FIGS.forEach((f, i) => {
    const b = document.createElement("button");
    b.innerHTML = `<img src="${f.src}" alt="" loading="lazy"><span><b>${String(i + 1).padStart(2, "0")}</b>${f.title.split(" · ")[1]}</span>`;
    b.setAttribute("aria-label", "Open " + f.title);
    b.addEventListener("click", () => openLb(FIGS, i));
    grid.appendChild(b);
  });

  /* =====================================================
     Signal explorer
     ===================================================== */
  const SIGNALS = [
    { id: "F1", type: "Category", title: "No AI tool means the lowest risk", img: "f1",
      desc: "Profiles whose <code>ai_tool_availability</code> is \"None\" average a predicted risk of 0.388, versus 0.50–0.55 for every AI tool. The level is easy to lose: pandas reads the string \"None\" as a missing value by default.",
      m: [["0.388", "mean risk, no AI tool"], ["0.50–0.55", "mean risk with any tool"], ["4,397", "rows hidden as NaN by default"], ["−5 pts", "weight in the scorecard"]] },
    { id: "F2", type: "Interaction", title: "Task repetition × AI tool maturity", img: "f2",
      desc: "A crossing pattern: repetitive work is risky when AI tools are mature, while non-repetitive work with mature tools is safer. It is the strongest interaction in the data.",
      m: [["0.0589", "RMSE gain when added"], ["0.0973", "RMSE cost when removed"], ["#1 of 190", "hypothesis-free H rank"], ["15/15", "folds won in ablation"]] },
    { id: "F3", type: "Threshold (OR)", title: "Social interaction or communication above 0.75", img: "f3",
      desc: "Risk drops sharply once <em>either</em> <code>social_interaction_level</code> or <code>communication_requirement</code> exceeds 0.75. This single rule is why soft-skill training is the strongest policy lever.",
      m: [["0.0232", "RMSE gain when added"], ["0.748–0.752", "threshold re-found per fold"], ["#2 of 190", "hypothesis-free H rank"], ["−10 pts", "weight in the scorecard"]] },
    { id: "F4", type: "Interaction", title: "Future AI dependency × analytical complexity", img: "f4",
      desc: "Future AI dependency raises risk strongly only when analytical complexity is in the middle range. At the extremes its effect fades.",
      m: [["0.0148", "RMSE gain when added"], ["0.0272", "RMSE cost when removed"], ["#3 of 190", "hypothesis-free H rank"], ["2.29 logit", "largest main-effect range"]] },
    { id: "F5", type: "Threshold", title: "Domain knowledge breaks at 0.70", img: "f5",
      desc: "Mean logit risk falls off a cliff once <code>domain_specific_knowledge_level</code> passes 0.70. Deep specialist knowledge is protective.",
      m: [["0.00153", "RMSE gain when added"], ["0.702", "threshold in every fold"], ["14/15", "folds won in ablation"], ["−5 pts", "weight in the scorecard"]] },
    { id: "F6", type: "Threshold (AND)", title: "Low creativity and high repetition", img: "f6",
      desc: "Risk rises in the corner where <code>creativity_requirement &lt; 0.2</code> <em>and</em> <code>task_repetition_level &gt; 0.6</code>. Neither condition alone has this effect.",
      m: [["0.00472", "RMSE gain when added"], ["0.200 / 0.600", "thresholds re-found per fold"], ["#5 of 190", "hypothesis-free H rank"], ["+5 pts", "weight in the scorecard"]] },
    { id: "F7", type: "Interaction (residual)", title: "AI tool maturity × physical labor", img: "f7",
      desc: "Hidden under the bigger effects, this interaction only appears in out-of-fold residuals of a model without F6–F8. Physical work buffers the effect of mature AI tools.",
      m: [["0.00701", "RMSE gain when added"], ["0.00808", "RMSE cost when removed"], ["#4 of 190", "hypothesis-free H rank"], ["15/15", "folds won in ablation"]] },
    { id: "F8", type: "Interaction (residual)", title: "Ethical risk × regulation strictness", img: "f8",
      desc: "Also visible only in residuals: jobs that are both ethically sensitive and tightly regulated are harder to automate.",
      m: [["0.00448", "RMSE gain when added"], ["≈ 0", "best placebo gain"], ["#6 of 190", "hypothesis-free H rank"], ["−4 pts", "weight in the scorecard"]] }
  ];
  const tabs = $("#sigTabs"), panel = $("#sigPanel");
  function showSignal(i) {
    const s = SIGNALS[i];
    $$("button", tabs).forEach((b, j) => { b.setAttribute("aria-selected", j === i); b.tabIndex = j === i ? 0 : -1; });
    panel.innerHTML = `<div class="fade-in"><span class="type">${s.id} · ${s.type}</span><h4>${s.title}</h4><p>${s.desc}</p>
      <div class="sig-metrics">${s.m.map(([v, l]) => `<div><b>${v}</b><span>${l}</span></div>`).join("")}</div></div>
      <div class="sig-img fade-in" role="button" tabindex="0" aria-label="Enlarge ${s.id} figure"><img src="assets/signals/${s.img}.png" alt="${s.id}: ${s.title}"></div>`;
    const im = $(".sig-img", panel);
    const open = () => openLb(SIGNALS.map(x => ({ src: `assets/signals/${x.img}.png`, title: `${x.id} · ${x.title}` })), i);
    im.addEventListener("click", open); im.addEventListener("keydown", e => { if (e.key === "Enter") open(); });
  }
  SIGNALS.forEach((s, i) => {
    const b = document.createElement("button"); b.textContent = s.id; b.setAttribute("role", "tab"); b.title = s.title;
    b.addEventListener("click", () => showSignal(i));
    b.addEventListener("keydown", e => { if (e.key === "ArrowRight" || e.key === "ArrowLeft") { const j = (i + (e.key === "ArrowRight" ? 1 : -1) + 8) % 8; showSignal(j); $$("button", tabs)[j].focus(); } });
    tabs.appendChild(b);
  });
  showSignal(1);

  /* =====================================================
     Placebo chart (log scale, two marks per block)
     ===================================================== */
  (function () {
    const D = [["F2", .098802, -.000154], ["F3", .027920, .000004], ["F4", .026531, -.000073], ["F7", .007910, -.000088], ["F6", .005828, 0], ["F8", .004286, -.000051], ["F5", .002288, -.000003]];
    const lo = Math.log10(1e-6), hi = Math.log10(0.2), pos = v => ((Math.log10(Math.max(v, 1e-6)) - lo) / (hi - lo)) * 100;
    const el = $("#placeboBars");
    D.forEach(([k, real, plc]) => {
      const lab = document.createElement("div"); lab.className = "lab"; lab.textContent = k;
      const tr = document.createElement("div"); tr.className = "track"; tr.style.height = "24px";
      tr.innerHTML = `<div class="bar" style="top:2px;height:10px;left:0;width:${pos(real)}%;background:var(--s1)"></div>` +
        `<div class="bar" style="top:14px;height:8px;left:0;width:${Math.max(pos(plc), 0.8)}%;background:var(--s2)"></div>`;
      const val = document.createElement("div"); val.className = "val"; val.textContent = real.toFixed(4);
      bindTip(tr, () => `<b>${k}</b><br>Real gain: ${real.toFixed(6)}<br>Best placebo gain: ${plc <= 0 ? "≤ 0 (" + plc.toFixed(6) + ")" : plc.toFixed(6)}`);
      el.append(lab, tr, val);
    });
    const t = $("#placeboTicks");
    [1e-6, 1e-5, 1e-4, 1e-3, 1e-2, 1e-1].forEach(v => { const s = document.createElement("span"); s.style.left = pos(v) + "%"; s.textContent = "1e" + Math.log10(v); t.appendChild(s); });
  })();

  /* =====================================================
     Leakage toggle
     ===================================================== */
  (function () {
    const D = {
      random: [["LightGBM (raw features)", .0801, .1195], ["GLM (final design)", .0750, .0758]],
      group: [["LightGBM (raw features)", .1274, .1195], ["GLM (final design)", .0750, .0758]]
    };
    const box = $("#leakChart"), MAX = .14;
    box.innerHTML = D.random.map((d, i) => `<div class="gbox"><h5>${d[0]}</h5><div class="gplot">
      <div class="gcol"><div class="gv" id="lv${i}a"></div><div class="gb" id="lb${i}a" style="background:var(--s1);height:0"></div></div>
      <div class="gcol"><div class="gv" id="lv${i}b"></div><div class="gb" id="lb${i}b" style="background:var(--s2);height:0"></div></div></div>
      <div class="glab"><span>CV estimate</span><span>Holdout</span></div><div class="gap-badge" id="lg${i}"></div></div>`).join("");
    function draw(k) {
      D[k].forEach(([, cv, ho], i) => {
        $("#lb" + i + "a").style.height = (cv / MAX * 180) + "px"; $("#lb" + i + "b").style.height = (ho / MAX * 180) + "px";
        $("#lv" + i + "a").textContent = cv.toFixed(4); $("#lv" + i + "b").textContent = ho.toFixed(4);
        const g = (ho / cv - 1) * 100, bad = g > 10;
        $("#lg" + i).innerHTML = `Holdout vs estimate: <b class="${bad ? "bad" : "ok"}">${signed(g, 0)}%</b><br><span style="color:var(--ink-3);font-size:12.5px">${bad ? "The CV score was far too optimistic" : "An unbiased estimate"}</span>`;
      });
    }
    seg("leakSeg", draw); requestAnimationFrame(() => draw("random"));
  })();

  /* =====================================================
     Model leaderboard
     ===================================================== */
  (function () {
    const FAM = [["GAM / linear", "var(--s1)"], ["Boosting", "var(--s2)"], ["Neural net", "var(--s3)"], ["EBM (GA²M)", "var(--s4)"], ["Forest", "var(--s5)"]];
    const M = [
      ["glm", 0, .07505, .07578, .07323, .07838, .93360, "reference · policy model"], ["glm2", 0, .07502, .07580, .07323, .07837, .93358, "8/10 folds, t = 1.7 · fail"],
      ["glmlgb", 1, .07510, .07579, .07322, .07836, .93359, "3/10 folds · fail"], ["ridge", 0, .07520, .07597, .07343, .07857, .93327, "0/10 folds · fail"],
      ["bbeta", 0, .07487, .07584, .07329, .07837, .93350, "8/10 folds, t = 4.0 · pass · submission model"], ["huber", 0, .07528, .07602, .07346, .07865, .93318, "1/10 folds · fail"],
      ["mlp", 2, .07573, .07617, .07366, .07869, .93292, "0/10 folds · fail"], ["xgb", 1, .07697, .07717, .07461, .07970, .93116, "0/10 folds · fail"],
      ["lgb", 1, .07695, .07734, .07476, .07995, .93085, "0/10 folds · fail"], ["cat", 1, .08055, .08004, .07728, .08270, .92593, "0/10 folds · fail"],
      ["ebm", 3, .09698, .09553, .09143, .09960, .89449, "fail"], ["et", 4, .15789, .15405, .14606, .16192, .72561, "fail"], ["rf", 4, .16249, .16070, .15221, .16886, .70142, "fail"]
    ].map(([k, f, dev, ho, lo, hi, r2, gate]) => ({ k, f, dev, ho, lo, hi, r2, gate }));
    const on = new Set([0, 1, 2, 3, 4]);
    const famBox = $("#lbFamilies");
    famBox.innerHTML = `<span class="lbl">Family</span>` + FAM.map(([n, c], i) => `<button class="chip" aria-pressed="true" data-f="${i}"><span class="sw" style="background:${c}"></span>${n}</button>`).join("");
    famBox.addEventListener("click", e => { const b = e.target.closest(".chip"); if (!b) return; const f = +b.dataset.f;
      if (on.has(f) && on.size > 1) on.delete(f); else on.add(f); b.setAttribute("aria-pressed", on.has(f)); draw(); });
    const metric = seg("lbMetric", () => draw());
    $("#lbZoom").addEventListener("change", () => draw());
    function draw() {
      const mt = metric(), zoom = $("#lbZoom").checked;
      let rows = M.filter(m => on.has(m.f) && (!zoom || m.ho < 0.085));
      const val = m => (mt === "ho" ? m.ho : mt === "dev" ? m.dev : m.r2);
      rows = rows.slice().sort((a, b) => (mt === "r2" ? val(b) - val(a) : val(a) - val(b)));
      let min, max, ticks;
      if (mt === "r2") { [min, max] = zoom ? [.925, .935] : [.65, .95]; ticks = zoom ? [.925, .9275, .93, .9325, .935] : [.65, .7, .75, .8, .85, .9, .95]; }
      else { [min, max] = zoom ? [.074, .082] : [0, .17]; ticks = zoom ? [.074, .076, .078, .08, .082] : [0, .04, .08, .12, .16]; }
      renderBars($("#lbBars"), $("#lbTicks"), rows.map(m => ({ key: m.k, label: m.k, v: val(m), lo: mt === "ho" ? m.lo : null, hi: m.hi, f: m.f, sel: m.k === "glm" || m.k === "bbeta", m })), {
        min, max, base: min, ticks, fmt: v => v.toFixed(mt === "r2" ? 4 : 5), tickFmt: v => v.toFixed(mt === "r2" ? 3 : 3),
        color: r => FAM[r.f][1],
        tip: r => `<b>${r.m.k}</b> · ${FAM[r.m.f][0]}<br>Holdout RMSE ${r.m.ho.toFixed(5)} (95% CI ${r.m.lo.toFixed(4)}–${r.m.hi.toFixed(4)})<br>DEV RMSE ${r.m.dev.toFixed(5)} · Holdout R² ${r.m.r2.toFixed(4)}<br>Gate vs glm: ${r.m.gate}`
      });
      $("#lbNote").textContent = (zoom ? "Axis does not start at zero, to show small differences. " : "") +
        (mt === "r2" ? "Higher is better." : "Lower is better.") + (mt === "ho" ? " Whiskers: 95% seed-bootstrap intervals; glm, glmlgb, glm2, and bbeta are statistically tied." : "");
    }
    draw();
    fillTable($("#lbTable"), ["Model", "Family", "DEV RMSE", "Holdout RMSE", "95% CI", "Holdout R²", "Gate vs glm"],
      M.map(m => [m.k, FAM[m.f][0], m.dev.toFixed(5), m.ho.toFixed(5), `${m.lo.toFixed(4)}–${m.hi.toFixed(4)}`, m.r2.toFixed(4), m.gate]));
    $$("#lbTable td:nth-child(2)").forEach(td => td.classList.remove("n"));
  })();

  /* =====================================================
     Feature effect sizes
     ===================================================== */
  (function () {
    const G = [["Trainable skill", "var(--s1)"], ["AI technology", "var(--s2)"], ["Job context", "var(--s3)"]];
    const D = [["ai_dependency_future", 1, 2.285, 2.231, 2.317], ["communication_requirement", 0, 1.241, 1.234, 1.287], ["social_interaction_level", 0, 1.142, 1.136, 1.183],
      ["creativity_requirement", 0, .956, .915, .986], ["physical_labor_level", 2, .945, .911, .982], ["task_repetition_level", 0, .907, .863, .961],
      ["experience_required_years", 2, .775, .736, .790], ["ethical_risk_level", 2, .766, .708, .794], ["regulation_strictness_level", 2, .765, .722, .803],
      ["domain_specific_knowledge_level", 0, .704, .694, .738], ["percent_tasks_automatable", 1, .408, .379, .453], ["ai_tool_maturity_score", 1, .246, .214, .290],
      ["analytical_complexity", 2, .107, .094, .136], ["ai_dependency_current", 1, .036, .021, .077], ["skill_complexity_score", 2, .031, .018, .060],
      ["job_demand_index", 2, .024, .019, .057], ["team_collaboration_level", 2, .023, .012, .057], ["training_hours_needed", 2, .022, .009, .055],
      ["job_growth_rate", 2, .021, .023, .060], ["avg_salary_idr", 2, .016, .007, .050]];
    const on = new Set([0, 1, 2]);
    const box = $("#effGroups");
    box.innerHTML = G.map(([n, c], i) => `<button class="chip" aria-pressed="true" data-g="${i}"><span class="sw" style="background:${c}"></span>${n}</button>`).join("");
    box.addEventListener("click", e => { const b = e.target.closest(".chip"); if (!b) return; const g = +b.dataset.g;
      if (on.has(g) && on.size > 1) on.delete(g); else on.add(g); b.setAttribute("aria-pressed", on.has(g)); draw(); });
    function draw() {
      renderBars($("#effBars"), $("#effTicks"), D.filter(d => on.has(d[1])).map(([k, g, v, lo, hi]) => ({ key: k, label: k, v, lo, hi, g })), {
        min: 0, max: 2.4, ticks: [0, .5, 1, 1.5, 2], fmt: v => v.toFixed(2), color: r => G[r.g][1],
        tip: r => `<b>${r.label}</b><br>${G[r.g][0]}<br>Effect range ${r.v.toFixed(3)} logit<br>95% CI ${r.lo.toFixed(3)}–${r.hi.toFixed(3)}`
      });
    }
    draw();
  })();

  /* =====================================================
     What-if (with model switch)
     ===================================================== */
  (function () {
    const LEV = [["Communication ≥ 0.80", [-16.25, -16.35, -16.23, -15.66], -16.41, -15.96], ["Social interaction ≥ 0.80", [-16.39, -16.41, -16.52, -16.54], -16.68, -16.17],
      ["Domain knowledge ≥ 0.80", [-8.07, -8.07, -7.91, -7.55], -8.29, -7.93], ["Creativity +0.2", [-2.86, -2.87, -2.80, -2.33], -2.99, -2.74], ["Task repetition −0.2", [-2.79, -2.77, -2.64, -2.59], -2.91, -2.66]];
    const GLM_ONLY = [["Combined upskilling", -21.40, -21.61, -21.09], ["2030: AI tool maturity +0.2", 0.91, 0.82, 1.05], ["2030: AI dependency +0.2", 7.15, 7.00, 7.25], ["2030: both combined", 7.81, 7.65, 7.93]];
    const names = ["GLM (policy model)", "bbeta (submission model)", "LightGBM (engineered)", "LightGBM (raw)"];
    function draw(k) {
      const m = +k;
      let rows = LEV.map(([n, v, lo, hi]) => ({ key: n, label: n, v: v[m], lo: m === 0 ? lo : null, hi, glm: v[0] }));
      if (m === 0) rows = rows.concat(GLM_ONLY.map(([n, v, lo, hi]) => ({ key: n, label: n, v, lo, hi, glm: v })));
      $("#wiSub").textContent = m === 0 ? "All 40,000 profiles, with 95% bootstrap intervals (all narrower than ±0.3 pp)." :
        `${names[m]} re-scores the five program levers; the 2030 scenarios were evaluated with the GLM only.`;
      renderBars($("#wiBars"), $("#wiTicks"), rows, {
        min: -25, max: 10, ticks: [-25, -20, -15, -10, -5, 0, 5, 10], fmt: v => signed(v), tickFmt: v => signed(v, 0),
        color: r => (r.v > 0 ? "var(--s2)" : "var(--s1)"),
        tip: r => `<b>${r.label}</b><br>${names[m]}: ${signed(r.v, 2)} pp` + (r.lo != null ? `<br>95% CI ${signed(r.lo, 2)} to ${signed(r.hi, 2)}` : "") + (m ? `<br>GLM: ${signed(r.glm, 2)} pp` : "")
      });
    }
    seg("wiModel", draw); draw("0");
  })();

  /* =====================================================
     Risk by occupation
     ===================================================== */
  const ROLES = [
    ["Customer Support", .646, .606, .684, 2246, 1102, .804], ["Accountant", .632, .585, .672, 2041, 1009, .905], ["Lawyer", .593, .541, .645, 1636, 688, .903],
    ["Data Analyst", .566, .520, .611, 2077, 850, .914], ["Doctor", .558, .516, .600, 2194, 780, .928], ["Nurse", .553, .508, .598, 1946, 740, .978],
    ["Civil Engineer", .539, .494, .581, 1973, 671, 1.0], ["Business Analyst", .537, .489, .590, 1965, 731, .927], ["Graphic Designer", .529, .478, .578, 1821, 664, .962],
    ["HR Specialist", .528, .486, .573, 2098, 650, .898], ["Marketing Specialist", .524, .476, .570, 1948, 716, .939], ["Consultant", .493, .448, .538, 2273, 655, .937],
    ["Software Engineer", .471, .429, .519, 2115, 556, .962], ["Sales Manager", .447, .401, .499, 1984, 444, .955], ["Product Manager", .443, .395, .484, 2221, 468, .934],
    ["UX Designer", .428, .387, .473, 1926, 351, 1.0], ["Teacher", .419, .377, .466, 2145, 472, .947], ["Mechanic", .381, .335, .424, 1835, 244, 1.0],
    ["Plumber", .344, .300, .386, 1783, 174, 1.0], ["Electrician", .326, .282, .368, 1773, 177, 1.0]
  ].map(([name, v, lo, hi, n, hr, resc]) => ({ name, v, lo, hi, n, hr, resc }));
  (function () {
    const CFG = {
      risk: { title: "Mean predicted automation risk by occupation", sub: "All 40,000 profiles, with 95% intervals from a seed-cluster bootstrap. Hover a bar for details.",
        val: r => r.v, min: 0, max: .8, ticks: [0, .2, .4, .6, .8], fmt: v => v.toFixed(2) },
      hr: { title: "Number of high-risk profiles (≥ 0.70) by occupation", sub: "12,142 high-risk profiles in total across train and test.",
        val: r => r.hr, min: 0, max: 1200, ticks: [0, 300, 600, 900, 1200], fmt: v => String(Math.round(v)) },
      resc: { title: "Share of high-risk profiles with a training exit", sub: "Share that some combination of the five program levers can bring below 0.686 (the 0.70 threshold minus a 0.014 margin). The rest need other support.",
        val: r => r.resc, min: .7, max: 1, ticks: [.7, .8, .9, 1], fmt: v => Math.round(v * 100) + "%" }
    };
    let metric = "risk", sort = "val";
    function draw() {
      const c = CFG[metric];
      let rows = ROLES.map(r => ({ key: r.name, label: r.name, v: c.val(r), lo: metric === "risk" ? r.lo : null, hi: r.hi, r }));
      rows.sort(sort === "az" ? (a, b) => a.label.localeCompare(b.label) : metric === "resc" ? (a, b) => a.v - b.v : (a, b) => b.v - a.v);
      $("#roleTitle").textContent = c.title; $("#roleSub").textContent = c.sub + (metric === "resc" ? " Axis starts at 70%." : "");
      renderBars($("#roleBars"), $("#roleTicks"), rows, {
        min: c.min, max: c.max, base: c.min, ticks: c.ticks, fmt: c.fmt,
        color: () => "var(--s1)",
        tip: x => `<b>${x.r.name}</b><br>Mean risk ${x.r.v.toFixed(3)} (95% CI ${x.r.lo.toFixed(3)}–${x.r.hi.toFixed(3)})<br>${x.r.n.toLocaleString("en-US")} profiles · ${x.r.hr.toLocaleString("en-US")} high-risk<br>${Math.round(x.r.resc * 100)}% of high-risk profiles have a training exit`
      });
    }
    seg("roleMetric", k => { metric = k; draw(); });
    seg("roleSort", k => { sort = k; draw(); });
    draw();
    fillTable($("#roleTable"), ["Occupation", "Mean risk", "95% CI", "Profiles", "High-risk", "Training exit"],
      ROLES.map(r => [r.name, r.v.toFixed(3), `${r.lo.toFixed(3)}–${r.hi.toFixed(3)}`, r.n.toLocaleString("en-US"), r.hr.toLocaleString("en-US"), Math.round(r.resc * 100) + "%"]));
  })();

  /* =====================================================
     Budget explorer + fixed-cost sensitivity
     ===================================================== */
  (function () {
    const P = [["Random (standard package)", 3042, 91138, 2296, 0], ["Priority occupations", 3069, 81367, 1958, 0], ["Highest risk first", 2971, 64658, 1062, 0],
      ["Highest risk + personalized", 3187, 88036, 1768, 0], ["Optimal: total reduction", 6967, 235597, 6465, 1], ["Optimal: maximize exits", 7310, 209388, 7310, 1]]
      .map(([name, rec, red, exit, opt]) => ({ name, rec, red, exit, opt }));
    const ref = P[2];
    const CFG = { red: { max: 250000, ticks: [0, 50000, 100000, 150000, 200000, 250000], unit: "pp of risk removed" }, exit: { max: 8000, ticks: [0, 2000, 4000, 6000, 8000], unit: "people below 0.70" }, rec: { max: 8000, ticks: [0, 2000, 4000, 6000, 8000], unit: "people receiving a program" } };
    function draw(k) {
      const c = CFG[k];
      renderBars($("#budBars"), $("#budTicks"), P.map(p => ({ key: p.name, label: p.name, v: p[k], p, sel: p.opt })), {
        min: 0, max: c.max, ticks: c.ticks, fmt: v => fmtK(v), tickFmt: v => fmtK(v),
        color: r => (r.p.opt ? "var(--s1)" : "var(--muted-bar)"),
        tip: r => `<b>${r.p.name}</b><br>${r.p[k].toLocaleString("en-US")} ${c.unit}<br>${(r.p[k] / ref[k]).toFixed(2)}× "highest risk first"<br>Recipients ${r.p.rec.toLocaleString("en-US")}`
      });
    }
    seg("budMetric", draw); draw("red");

    const FC = [[0, 7501, 2923, 4.056, 1.440, 7.700, .803], [1, 7165, 2954, 3.794, 1.421, 7.190, .892], [2, 6967, 2971, 3.644, 1.410, 6.883, .933], [4, 6631, 2990, 3.483, 1.398, 6.534, .956]];
    function fc() {
      const [c, ro, rr, rRed, rRand, rExit, share] = FC[+$("#fcRange").value];
      $("#fcOut").textContent = c.toFixed(1);
      $("#fcKpis").innerHTML = [[rRed.toFixed(2) + "×", "risk reduction, optimal vs highest risk first"], [rExit.toFixed(2) + "×", "people leaving high risk, maximize-exits policy vs highest risk first"],
        [ro.toLocaleString("en-US") + " vs " + rr.toLocaleString("en-US"), "recipients: optimal vs highest risk first"], [Math.round(share * 100) + "%", "of optimal programs are a single soft-skill module"]]
        .map(([v, l]) => `<div class="kpi"><div class="v" style="font-size:1.25rem">${v}</div><div class="l">${l}</div></div>`).join("");
    }
    $("#fcRange").addEventListener("input", fc); fc();
  })();

  /* =====================================================
     Scorecard calculator
     ===================================================== */
  (function () {
    const roleSel = $("#role");
    ROLES.map(r => r.name).sort().forEach(n => { const o = document.createElement("option"); o.textContent = n; roleSel.appendChild(o); });
    const SL = [["rep", "Task repetition"], ["mat", "AI tool maturity"], ["cre", "Creativity"], ["aidf", "Future AI dependency"], ["phys", "Physical labor"],
      ["eth", "Ethical risk"], ["reg", "Regulation strictness"], ["dom", "Domain knowledge"], ["soc", "Social interaction"], ["com", "Communication"]];
    const box = $("#sliders");
    SL.forEach(([id, label]) => {
      const d = document.createElement("div"); d.className = "ctl";
      d.innerHTML = `<label for="s_${id}">${label} <output id="o_${id}">0.50</output></label><input type="range" id="s_${id}" min="0" max="1" step="0.01" value="0.5">`;
      box.appendChild(d);
    });
    const PRESETS = {
      "Call-center agent": ["Customer Support", "ChatGPT", { rep: .80, mat: .80, cre: .10, aidf: .75, phys: .20, eth: .30, reg: .30, dom: .30, soc: .50, com: .60 }],
      "Data analyst": ["Data Analyst", "Copilot", { rep: .65, mat: .70, cre: .30, aidf: .70, phys: .10, eth: .30, reg: .40, dom: .65, soc: .30, com: .50 }],
      "Average teacher": ["Teacher", "ChatGPT", { rep: .50, mat: .50, cre: .50, aidf: .50, phys: .50, eth: .50, reg: .50, dom: .50, soc: .50, com: .50 }],
      "Senior nurse": ["Nurse", "Gemini", { rep: .30, mat: .70, cre: .40, aidf: .50, phys: .60, eth: .70, reg: .80, dom: .60, soc: .80, com: .70 }],
      "Electrician": ["Electrician", "None", { rep: .50, mat: .40, cre: .40, aidf: .30, phys: .85, eth: .50, reg: .70, dom: .75, soc: .40, com: .40 }]
    };
    const pbox = $("#presets");
    Object.keys(PRESETS).forEach((n, i) => {
      const b = document.createElement("button"); b.className = "chip"; b.textContent = n; b.setAttribute("aria-pressed", i === 0);
      b.addEventListener("click", () => { $$(".chip", pbox).forEach(x => x.setAttribute("aria-pressed", x === b)); apply(n); });
      pbox.appendChild(b);
    });
    function apply(n) {
      const [role, tool, v] = PRESETS[n]; roleSel.value = role; $("#tool").value = tool;
      Object.entries(v).forEach(([k, x]) => { $("#s_" + k).value = x; }); update();
    }
    const RULES = [
      ["High repetition and high AI tool maturity", 8, f => f.rep > 0.6 && f.mat > 0.6],
      ["Job role is Customer Support", 6, f => f.role === "Customer Support"],
      ["Creativity < 0.2 and repetition > 0.6", 5, f => f.cre < 0.2 && f.rep > 0.6],
      ["High future AI dependency (> 0.684)", 4, f => f.aidf > 0.684],
      ["High physical labor (> 0.682)", -3, f => f.phys > 0.682],
      ["High ethical risk and high regulation", -4, f => f.eth > 0.6 && f.reg > 0.6],
      ["Low future AI dependency (< 0.336)", -5, f => f.aidf < 0.336],
      ["Low repetition and high AI tool maturity", -5, f => f.rep < 0.4 && f.mat > 0.6],
      ["Domain knowledge > 0.70", -5, f => f.dom > 0.70],
      ["No AI tool available", -5, f => f.tool === "None"],
      ["Social > 0.75 or communication > 0.75", -10, f => f.soc > 0.75 || f.com > 0.75]
    ];
    // points → risk: logistic fit to the notebook's conversion table (−32 → 0.030, −2 → 0.681, 16 → 0.964)
    const toRisk = pts => 1 / (1 + Math.exp(-(1.0414 + 0.1410 * pts)));
    let last = null;
    function update() {
      const f = { role: roleSel.value, tool: $("#tool").value };
      SL.forEach(([id]) => { f[id] = parseFloat($("#s_" + id).value); $("#o_" + id).textContent = f[id].toFixed(2); });
      let pts = 0;
      $("#rules").innerHTML = RULES.map(([label, p, test]) => {
        const on = test(f); if (on) pts += p;
        return `<li class="${on ? "on" : ""}"><span>${on ? "✓ " : ""}${label}</span><span class="pts ${p > 0 ? "p" : "m"}">${p > 0 ? "+" : "−"}${Math.abs(p)}</span></li>`;
      }).join("");
      const r = toRisk(pts);
      $("#pts").textContent = (pts > 0 ? "+" : "") + pts + (last != null && Math.abs(r - last) > 0.005 ? `  (${signed((r - last) * 100, 0)} pp)` : "");
      last = r;
      $("#riskNum").textContent = r.toFixed(2);
      const arc = $("#ringArc"), level = r >= 0.70 ? "high" : r >= 0.40 ? "mid" : "low";
      arc.style.strokeDashoffset = (314.16 * (1 - r)).toFixed(1);
      arc.style.stroke = level === "high" ? "var(--bad)" : level === "mid" ? "var(--warn)" : "var(--good)";
      const flag = $("#riskFlag"); flag.className = "risk-flag " + level;
      flag.textContent = level === "high" ? "High risk (≥ 0.70)" : level === "mid" ? "Moderate risk" : "Low risk (< 0.40)";
    }
    $$(".calc input, .calc select").forEach(el => el.addEventListener("input", () => { $$(".chip", pbox).forEach(x => x.setAttribute("aria-pressed", false)); update(); }));
    $$("[data-train]").forEach(b => b.addEventListener("click", () => {
      const k = b.dataset.train, s = $("#s_" + k), v = parseFloat(s.value);
      s.value = k === "rep" ? Math.max(0, v - 0.2).toFixed(2) : Math.max(v, 0.8).toFixed(2);
      update();
    }));
    apply("Call-center agent");
  })();
})();
