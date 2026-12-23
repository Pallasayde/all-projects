// ===== Third Eye Idle — screen (v3) =====
(function () {
  const B = JSON.parse(document.getElementById("balance").textContent);
  Rules.init(B);
  const R = Rules, F = R.fmt;
  const SAVE_KEY = "thirdEyeIdle.v1";
  const $ = id => document.getElementById(id);

  const CHAKRA_COLORS = ["#b3201f", "#d9781e", "#e4c62b", "#3fae3a", "#2aa6c9", "#4b2ba8", "#a52ab7"];
  const CHAKRA_BIJA = ["लं", "वं", "रं", "यं", "हं", "ॐ", "अः"];
  const FLAG_COLORS = { red: "var(--flag-red)", green: "var(--flag-green)", yellow: "var(--flag-yellow)", blue: "var(--flag-blue)", white: "var(--flag-white)" };
  const REALM = {
    earth:  { sky: "#9fd8d4", sky2: "#cfeee8", ground: "#b9d9b0", ground2: "#a8cc9d", road: "#d9b8a0", blobs: ["#cfc9c0", "#9fb79a", "#d7b9a3"] },
    space:  { sky: "#2b2d3a", sky2: "#4a4b5e", ground: "#4d4f5c", ground2: "#43454f", road: "#e9d76a", blobs: ["#f2e58a", "#6b6d7c", "#c9bd62"] },
    astral: { sky: "#cdbbe8", sky2: "#efe2f7", ground: "#d9c7ef", ground2: "#cbb5e6", road: "#f4a99a", blobs: ["#f7c1b5", "#b9a2dd", "#fbe1d8"] },
    divine: { sky: "#9fe9f0", sky2: "#e6fbfd", ground: "#ffd3e6", ground2: "#ffc2dc", road: "#6fd9e6", blobs: ["#fff1f7", "#9ee6ee", "#ffb1d2"] },
  };
  const STORIES = [
    "A married couple argues over the dishes. Underneath it is an older hurt neither has named.",
    "A candidate waits outside a job interview, rehearsing answers under their breath.",
    "A baby is born at 3 a.m. Her father forgets how to breathe for a moment.",
    "A grandfather teaches a child to tie a fishing knot, slowly, for the fourth time.",
    "Two strangers share an umbrella at a bus stop and say nothing at all.",
    "A teenager writes a letter they will never send.",
    "A nurse finishes a double shift and sits in her car in the dark.",
    "Old friends meet for coffee after ten years of silence.",
    "A farmer stands in the field as the rain finally comes.",
    "A widow sets the table for one, then adds a second cup out of habit.",
    "A busker plays to an empty street. One person stops to listen.",
    "A child loses their first tooth and holds it up to the light.",
    "A man rehearses an apology in the mirror and can't get past the first word.",
    "A daughter reads her mother's old diary and finds herself in it.",
  ];

  // ---------- state ----------
  let freshNote = false;
  let S = load() || R.newState();
  const ui = { sheet: null, tab: "red", flying: [], toastT: 0, lastUI: 0, observing: null, sel: null, lotusSel: null };

  function load() {
    try { const raw = localStorage.getItem(SAVE_KEY); if (!raw) return null; return migrate(JSON.parse(raw)); } catch (e) { return null; }
  }
  function migrate(o) {
    if ((o.v || 1) < 3) { freshNote = true; const s = R.newState(); if (o.settings) Object.assign(s.settings, o.settings); s.settings.autoCommit = !!s.settings.autoCommit; return s; }
    const base = R.newState();
    const s = Object.assign(base, o, { settings: Object.assign(base.settings, o.settings || {}), totals: Object.assign(base.totals, o.totals || {}) });
    R.touch(s); return s;
  }
  function save() {
    S.lastSeen = Date.now();
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) { /* storage blocked: game still runs */ }
  }
  window.claude?.hot?.snapshot?.(() => { S.lastSeen = Date.now(); return { S }; });
  if (window.claude?.hot?.data?.S) S = migrate(window.claude.hot.data.S);

  // ---------- build static UI ----------
  const flagrow = $("flagrow");
  for (const shop of B.shops) {
    const b = document.createElement("button");
    b.className = "flag"; b.type = "button"; b.dataset.shop = shop.id;
    b.setAttribute("aria-label", shop.statName + " shop");
    b.innerHTML = `<span>${shop.syllable}</span><span class="dot"></span><span class="stat num"></span>`;
    b.addEventListener("click", () => openShop(shop.id));
    flagrow.appendChild(b);
  }
  const bar = $("bar");
  B.chakras.forEach((c, k) => {
    const d = document.createElement("div");
    d.className = "sq"; d.style.setProperty("--c", CHAKRA_COLORS[k]);
    d.innerHTML = `<i></i><b>${CHAKRA_BIJA[k]}</b>`;
    bar.appendChild(d);
  });
  const lapTag = document.createElement("span"); lapTag.id = "laps"; lapTag.hidden = true; $("chakras").appendChild(lapTag);
  bar.addEventListener("click", () => {
    if (S.phase !== "life") return;
    const cur = R.chakraInfo(S).current;
    const p = R.commit(S, "fill");
    if (p > 0) flash(`${F(p)} Prajna into the ${B.chakras[cur].name} chakra`);
    else flash("No Prajna yet. Tap events as they fly by.");
    renderUI(true);
  });

  $("t-dharma").onclick = () => openInfo("dharma");
  $("t-karma").onclick = () => openInfo("karma");
  $("t-prajna").onclick = () => openInfo("prajna");
  $("t-shakti").onclick = () => openTree();
  $("t-siddhi").onclick = () => openTree(true);
  $("badge").onclick = () => openInfo("world");
  $("testbtn").onclick = () => openTest();
  $("rebirth").onclick = () => openReincarnate();
  $("sheetx").onclick = closeSheet; $("scrim").onclick = closeSheet;
  document.addEventListener("keydown", e => { if (e.key === "Escape") { if (!$("tree").hidden && S.phase === "life") closeTree(); else if (!$("lotus").hidden && S.phase === "life") closeLotus(); else closeSheet(); } });

  // ---------- toast ----------
  function flash(text, ms) {
    const t = $("toast"); t.textContent = text; t.style.opacity = 1;
    clearTimeout(ui.toastT); ui.toastT = setTimeout(() => (t.style.opacity = 0), ms || 2200);
  }

  // ---------- sheets ----------
  function openSheet(kind, title) {
    ui.sheet = kind; $("sheettitle").textContent = title;
    $("sheet").hidden = false; $("scrim").hidden = false; $("sheettabs").innerHTML = "";
  }
  function closeSheet() {
    if (ui.sheet === "observe" && ui.observing) ui.observing = null;
    ui.sheet = null; $("sheet").hidden = true; $("scrim").hidden = true;
  }

  // ---------- effect text for any upgrade ----------
  const PCT = new Set(["offlineRate", "offlinePrajna", "doubleEvent", "momentum", "deepRoots", "keepFlags"]);
  const UNIT = { karmaM2: "Karma per m²", karmaPrajna: "Karma per Prajna", karmaObs: "Karma per event", karmaChakra: "Karma per square", karmaOnline: "Karma per minute playing",
                 karmaOffline: "Karma per minute away", startDharma: "Dharma", startShakti: "Shakti", startSiddhi: "Siddhi", worldGift: "events' worth" };
  function fx2(n) { return n >= 100 ? F(n) : (Math.round(n * 100) / 100).toString(); }
  function effAt(u, lv) {
    if (u.mult !== undefined) return "×" + fx2(Math.pow(u.mult, lv));
    if (u.value !== undefined) return lv ? "+" + F(u.value * Math.pow(u.valueMult, lv - 1)) : "+0";
    if (u.kind === "startWorld") return "+" + lv + " world" + (lv === 1 ? "" : "s");
    if (u.kind === "lapSiddhi") return "+" + fx2(u.add * lv) + " per lap";
    if (u.kind === "selflessAdd") return "+" + fx2(u.add * lv) + " Selflessness";
    if (u.kind === "flagBoost") return "+" + fx2(u.add * lv * 100) + "% per flag level";
    if (PCT.has(u.kind) || u.add !== undefined) return "+" + fx2(u.add * lv * 100) + "%";
    return "";
  }
  function effLine(u) {
    const lv = R.level(S, u.id), unit = UNIT[u.kind] ? " " + UNIT[u.kind] : "";
    if (R.maxed(S, u.id)) return `${effAt(u, lv)}${unit} (max)`;
    return `${effAt(u, lv)} → ${effAt(u, lv + 1)}${unit}`;
  }

  // ---------- flag shops ----------
  function openShop(id) {
    ui.tab = id; openSheet("shop", "");
    const tabs = document.createElement("div"); tabs.className = "tabs"; tabs.setAttribute("role", "tablist");
    for (const shop of B.shops) {
      const b = document.createElement("button"); b.type = "button"; b.setAttribute("role", "tab");
      b.style.background = FLAG_COLORS[shop.id]; b.textContent = shop.syllable; b.dataset.shop = shop.id;
      b.setAttribute("aria-label", shop.statName);
      b.onclick = () => { ui.tab = shop.id; renderShop(true); };
      tabs.appendChild(b);
    }
    $("sheettabs").appendChild(tabs);
    renderShop(true);
  }
  function flagEff(shop, u) {
    const d = R.def(u.id), lv = R.level(S, u.id);
    const per = d.add + (R.fx(S).add["flagBoost:" + u.id] || 0);
    const label = u.desc || shop.statName;
    if (shop.stat === "selflessness") return `+${fx2(per * 100)}% Selflessness per level · now +${fx2(per * lv * 100)}%`;
    return `${label}: ×${fx2(1 + per * lv)} → ×${fx2(1 + per * (lv + 1))}`;
  }
  function renderShop(rebuild) {
    const shop = B.shops.find(s => s.id === ui.tab);
    $("sheettitle").textContent = shop.statName;
    for (const b of $("sheettabs").querySelectorAll("button")) b.setAttribute("aria-selected", b.dataset.shop === ui.tab);
    const body = $("sheetbody");
    const sv = R.stat(S, shop.stat);
    const statLine = shop.stat === "selflessness" ? `Karma losses ÷${fx2(1 / sv)}` : `${shop.statName} ×${F(sv)} in total`;
    if (rebuild) {
      body.innerHTML = `<p class="lead">${shop.effect}. <b class="num" id="shopstat"></b></p>` +
        shop.upgrades.map(u => `<div class="up" data-id="${u.id}">
          <h3>${u.name}</h3>
          <div class="btns"><button class="buy" type="button" data-buy="${u.id}"></button><button class="buy ghost" type="button" data-max="${u.id}">Buy max</button></div>
          <div class="eff num"></div>
          <div class="lv num"></div></div>`).join("") +
        (shop.stat === "selflessness" ? `<p class="note">Selflessness shrinks your losses toward zero but can never make them positive. Good Karma comes from the Siddhi tree.</p>` : "") +
        `<p class="lead">Flag upgrades reset every life. The big multipliers live in the Shakti wheel.</p>`;
      body.querySelectorAll("[data-buy]").forEach(b => b.onclick = () => { if (R.buy(S, b.dataset.buy)) renderShop(false); });
      body.querySelectorAll("[data-max]").forEach(b => b.onclick = () => { const n = R.buyMax(S, b.dataset.max); if (n) { flash(`Bought ${n} level${n > 1 ? "s" : ""}`); renderShop(false); } });
    }
    $("shopstat").textContent = statLine;
    for (const u of shop.upgrades) {
      const c = R.cost(S, u.id), lv = R.level(S, u.id), ok = R.canBuy(S, u.id);
      const row = body.querySelector(`.up[data-id="${u.id}"]`);
      row.querySelector("[data-buy]").innerHTML = `Buy<small class="num">☸ ${F(c)}</small>`;
      row.querySelector("[data-buy]").disabled = !ok;
      row.querySelector("[data-max]").disabled = !ok;
      row.querySelector(".eff").textContent = flagEff(shop, u);
      row.querySelector(".lv").textContent = "Level " + lv;
    }
  }

  // ---------- info sheets ----------
  function openInfo(kind) {
    const titles = { dharma: "Dharma ☸", karma: "Karma ⌘", prajna: "Prajna", world: "Worlds" };
    openSheet("info:" + kind, titles[kind]); renderInfo();
  }
  function renderInfo() {
    const kind = ui.sheet.split(":")[1], body = $("sheetbody"), st = R.stats(S), fx = R.fx(S);
    if (kind === "dharma") {
      body.innerHTML = `<p class="lead">Earned by exploring, playing or away. Spend it at the prayer flags.</p>
      <table class="kt num"><thead><tr><th>Factor</th><th>Value</th></tr></thead><tbody>
      <tr><td>Exploration speed</td><td>${F(R.speed(S))} m²/s</td></tr>
      <tr><td>Base Dharma per m²</td><td>${B.exploration.dharmaPerM2}</td></tr>
      <tr><td>Perception</td><td>×${F(st.perception)}</td></tr>
      <tr><td>${R.worldName(S.world)}</td><td>×${F(R.worldMult(S.world))}</td></tr>
      <tr><td>Chakra bar fill</td><td>×${fx2(R.fillBoost(S))}</td></tr>
      <tr><td>Away, share of online rate</td><td>${Math.round(fx.offlineRate * 100)}%</td></tr></tbody>
      <tfoot><tr><td>Playing</td><td>${F(R.dharmaPerSec(S, true))}/s</td></tr><tr><td>Away</td><td>${F(R.dharmaPerSec(S, false))}/s</td></tr></tfoot></table>`;
    } else if (kind === "karma") {
      const terms = R.karmaTerms(S, 1), total = terms.reduce((a, t) => a + t.rate, 0), life = S.karma - S.lifeKarmaStart;
      const lives = S.lives.slice(0, 8), chk = R.ascendCheck(S);
      body.innerHTML = `<p class="lead">Exploring and gaining Prajna build karmic debt. Selflessness divides the losses; the Siddhi tree adds good Karma. Rates assume you're playing and catching every event.</p>
      <table class="kt num"><thead><tr><th>Source</th><th>Each</th><th>Per second</th></tr></thead><tbody>
      ${terms.map(t => `<tr><td>${t.label}<br><small style="color:var(--muted)">${t.unit}</small></td><td class="${t.perUnit < 0 ? "bad" : "good"}">${t.perUnit > 0 ? "+" : ""}${F(t.perUnit)}</td><td class="${t.rate < 0 ? "bad" : t.rate > 0 ? "good" : ""}">${t.rate ? (t.rate > 0 ? "+" : "") + F(t.rate) : "—"}</td></tr>`).join("")}
      </tbody><tfoot><tr><td>Net while playing</td><td></td><td class="${total < 0 ? "bad" : "good"}">${total > 0 ? "+" : ""}${F(total)}/s</td></tr></tfoot></table>
      <table class="kt num"><tbody>
        <tr><td>Karma now</td><td class="${S.karma < 0 ? "bad" : "good"}">⌘ ${F(S.karma)}</td></tr>
        <tr><td>This life so far</td><td class="${life < 0 ? "bad" : "good"}">${life > 0 ? "+" : ""}${F(life)}</td></tr>
        <tr><td>Cycle ${S.cycle} · life</td><td>${S.life}</td></tr>
      </tbody></table>
      ${S.turned ? `<p class="note">The tide has turned this cycle. Ascension opens once the bar is full and you hold ⌘ ${F(chk.need)}.</p>` : `<p class="note">The tide turns the first time a whole life repays more Karma than it takes.</p>`}
      ${S.ascensions ? `<button class="chip" type="button" id="viewLotus">View the lotus</button>` : ""}
      ${lives.length ? `<table class="kt num"><thead><tr><th>Life</th><th>Reached</th><th>Karma</th></tr></thead><tbody>${lives.map(l => `<tr><td>${l.cycle > 1 ? "C" + l.cycle + " · " : ""}${l.life}</td><td>${R.worldName(l.world)}</td><td class="${l.karmaDelta < 0 ? "bad" : "good"}">${l.karmaDelta > 0 ? "+" : ""}${F(l.karmaDelta)}</td></tr>`).join("")}</tbody></table>` : ""}`;
      const v = $("viewLotus"); if (v) v.onclick = () => { closeSheet(); openLotus(); };
    } else if (kind === "prajna") {
      const info = R.chakraInfo(S), cur = info.current, pv = R.preview(S);
      body.innerHTML = `<p class="lead">Earned by observing events. Tap the chakra bar to spend it. Unspent Prajna becomes Shakti when you reincarnate.</p>
      <table class="kt num"><tbody>
      <tr><td>Held</td><td>${F(S.prajna)}</td></tr>
      <tr><td>Shakti if you reincarnated now</td><td>♥ ${F(pv.shakti)} (next at ${F(pv.nextShaktiAt)})</td></tr>
      <tr><td>Per event</td><td>${F(R.prajnaPerEvent(S))}</td></tr>
      <tr><td>Passion</td><td>×${F(st.passion)}</td></tr>
      <tr><td>Chakra bar fill</td><td>×${fx2(R.fillBoost(S))}</td></tr>
      <tr><td>An event about every</td><td>${R.eventInterval(S).toFixed(1)}s</td></tr>
      <tr><td>Sensation (fill per Prajna)</td><td>×${F(st.sensation)}</td></tr>
      ${cur >= 0 ? `<tr><td>To finish ${info.list[cur].name}</td><td>${F(info.list[cur].needUnits / st.sensation)} Prajna</td></tr>` : ""}
      </tbody></table>
      <p class="note">Every square of the bar boosts Dharma and Prajna ×${B.bar.fillBoostPerSquare}, even partly filled. When all seven are full the bar empties for another lap at higher cost; each completed lap adds +${Math.round(B.bar.lapBoost * 100)}% and pays more Siddhi.</p>
      <table class="kt num"><thead><tr><th>Chakra (lap ${S.laps + 1})</th><th>Cost (fill)</th><th></th></tr></thead><tbody>
      ${info.list.map((c, k) => `<tr><td><span style="color:${CHAKRA_COLORS[k]}">■</span> ${c.name}</td><td>${F(c.cost)}</td><td>${c.frac >= 1 ? "full" : Math.floor(c.frac * 100) + "%"}</td></tr>`).join("")}
      </tbody></table>`;
    } else if (kind === "world") {
      const rows = [];
      for (let i = Math.max(0, S.world - 1); i <= Math.min(R.totalWorlds() - 1, S.world + 4); i++) {
        rows.push(`<tr${i === S.world ? ' style="font-weight:800"' : ""}><td>${R.worldName(i)}</td><td>${F(R.worldSize(i))} m²</td><td>×${F(R.worldMult(i))}</td></tr>`);
      }
      body.innerHTML = `<p class="lead">Each world is bigger than the last and multiplies Dharma and Prajna. You return to Earth at every reincarnation.</p>
      <table class="kt num"><thead><tr><th>World</th><th>Size</th><th>Gains</th></tr></thead><tbody>${rows.join("")}</tbody></table>
      <p class="lead num">${F(S.explored)} of ${F(R.worldSize(S.world))} m² explored here · ${F(S.totals.m2)} m² this life.</p>`;
    }
  }

  // ---------- reincarnation & ascension ----------
  function openReincarnate() {
    if (S.phase !== "life") { S.phase === "ascend" ? openLotus() : openTree(); return; }
    openSheet("reinc", "End this life");
    renderReinc();
  }
  function renderReinc() {
    const p = R.preview(S), info = R.chakraInfo(S), chk = R.ascendCheck(S);
    const showAsc = S.ascensions > 0 || S.seen[6] || S.turned;
    $("sheetbody").innerHTML = `
      <p class="lead">Cycle ${S.cycle} · life ${S.life} · ${R.fmtTime(S.playTime)} · reached ${R.worldName(S.world)}</p>
      <table class="kt num"><tbody>
        <tr><td>Unspent Prajna ${F(S.prajna)}<br><small style="color:var(--muted)">next ♥ at ${F(p.nextShaktiAt)}</small></td><td>→ <b>♥ ${F(p.shakti)}</b></td></tr>
        <tr><td>Full squares: ${p.filled} of 7${p.laps ? ` + ${p.laps} lap${p.laps > 1 ? "s" : ""}` : ""}<br><small style="color:var(--muted)">${info.current >= 0 ? `next Ψ +${F(p.nextSq)}: ${F(p.nextSqPrajna)} more Prajna into ${info.list[info.current].name}` : ""}</small></td><td>→ <b>Ψ ${F(p.siddhi)}</b></td></tr>
        <tr><td>Karma this life</td><td class="${p.karmaDelta < 0 ? "bad" : "good"}">${p.karmaDelta >= 0 ? "+" : ""}${F(p.karmaDelta)}</td></tr>
      </tbody></table>
      <p class="lead">You'll lose Dharma, Prajna, flag upgrades, the chakra bar and your world. Time stops until you start the next life, so you can spend Shakti and Siddhi at leisure.</p>
      <button class="buy big" type="button" id="reincgo">Reincarnate</button>
      ${showAsc ? `<div class="grp"><h4>Ascension</h4>
        <p class="lead">Resets Shakti, Siddhi and both trees. You keep Karma and spend it on the lotus, whose upgrades last forever.</p>
        <ul class="req num"><li class="${chk.full ? "ok" : ""}">Chakra bar full this life</li><li class="${chk.positive ? "ok" : ""}">Karma above zero</li><li class="${S.karma >= chk.need ? "ok" : ""}">⌘ ${F(chk.need)} for a first lotus upgrade</li></ul>
        <button class="buy big ascend" type="button" id="ascgo" ${chk.ok ? "" : "disabled"}>Ascend</button></div>` : ""}`;
    $("reincgo").onclick = () => {
      const r = R.reincarnate(S); clearFlying(); save(); closeSheet();
      if (r.firstTurn) flash("The tide has turned. This life repaid more Karma than it took.", 6000);
      else flash(`+♥ ${F(r.shakti)}, +Ψ ${F(r.siddhi)}`, 3000);
      openTree(r.siddhi > r.shakti); renderUI(true);
    };
    const a = $("ascgo"); if (a) a.onclick = () => { if (!R.ascendCheck(S).ok) return; const first = S.ascensions === 0; R.ascend(S); clearFlying(); save(); closeSheet(); playAscend(first); renderUI(true); };
  }
  function nextLife() {
    R.nextLife(S); S.lastSeen = Date.now(); last = performance.now(); save();
    $("tree").hidden = true; $("lotus").hidden = true;
    flash(`Life ${S.life} begins${S.world ? " in " + R.worldName(S.world) : " on Earth"}`, 2500);
    renderUI(true);
  }

  // ---------- the Shakti wheel and Siddhi spine ----------
  const HY = 800, RING1 = 104, RING2 = 156;
  const ANG = { n: -90, ne: -45, e: 0, se: 45, s: 90, sw: 135, w: 180, nw: -135 };
  const ROWY = r => HY - 178 - r * 92;
  const SLOTX = { lb: 40, lt: 110, c: 180, rt: 250, rb: 320 };
  const TAN = "#c9ad8a", TEAL = "#8fc0b8";
  function nodePos(u) {
    if (u.tree === "wheel") {
      if (u.pos === "hub") return [180, HY];
      const a = ANG[u.pos] * Math.PI / 180, r = u.ring === 1 ? RING1 : RING2;
      return [180 + Math.cos(a) * r, HY + Math.sin(a) * r];
    }
    return [SLOTX[u.slot], ROWY(u.row)];
  }
  function nodeColor(u) {
    if (u.tree === "wheel") return u.pos === "hub" ? "#ffffff" : u.color;
    if (u.slot === "c") return CHAKRA_COLORS[u.row];
    return u.slot === "lt" || u.slot === "rt" ? TAN : TEAL;
  }
  function openTree(scrollToSpine) {
    closeSheet();
    $("tree").hidden = false; $("lotus").hidden = true;
    if (ui.sel && (!R.def(ui.sel) || R.def(ui.sel).tree === "lotus")) ui.sel = null;
    drawTree(); renderTreeChrome();
    const sc = $("treeScroll");
    requestAnimationFrame(() => { sc.scrollTop = scrollToSpine ? sc.scrollHeight * 0.35 : sc.scrollHeight; });
  }
  function closeTree() { $("tree").hidden = true; }
  $("treeClose").onclick = () => { if (S.phase === "life") closeTree(); };
  $("toLotus").onclick = () => openLotus();
  $("treeNext").onclick = () => nextLife();

  function drawTree() {
    const svg = $("treeSvg");
    const wheel = B.shaktiTree.map(u => R.def(u.id)), spine = B.siddhiTree.map(u => R.def(u.id));
    let g = "";
    g += `<defs><radialGradient id="halo"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>`;
    if (S.ascensions) g += `<circle cx="180" cy="40" r="70" fill="url(#halo)"/>`;
    const L = (a, b, faint) => `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="#1f1a22" stroke-width="${faint ? 3 : 6}" stroke-linecap="round" ${faint ? 'stroke-dasharray="2 8" opacity=".4"' : ""}/>`;
    g += `<circle cx="180" cy="${HY}" r="${RING1}" fill="none" stroke="#1f1a22" stroke-width="6"/>`;
    const hub = nodePos(R.def("w_hub"));
    for (const u of wheel) if (u.pos !== "hub") {
      const p = nodePos(u);
      if (u.ring === 1) g += L(hub, p);
      else { const inner = wheel.find(x => x.pos === u.pos && x.ring === 1); g += L(nodePos(inner), p); }
    }
    g += L(hub, [180, HY - RING1]);
    for (let r = 0; r < 7; r++) {
      const seen = S.seen[r], y = ROWY(r), below = r === 0 ? [180, HY - RING1] : [180, ROWY(r - 1)];
      g += L(below, [180, y], !seen);
      g += L([180, y], [SLOTX.lt, y], !seen) + L([SLOTX.lt, y], [SLOTX.lb, y], !seen);
      g += L([180, y], [SLOTX.rt, y], !seen) + L([SLOTX.rt, y], [SLOTX.rb, y], !seen);
    }
    g += `<text x="${SLOTX.lb + 35}" y="${ROWY(6) - 40}" text-anchor="middle" font-family="Patrick Hand, sans-serif" font-size="16" fill="#6b6270">← away</text>`;
    g += `<text x="${SLOTX.rb - 35}" y="${ROWY(6) - 40}" text-anchor="middle" font-family="Patrick Hand, sans-serif" font-size="16" fill="#6b6270">playing →</text>`;
    for (const u of [...wheel, ...spine]) g += nodeSvg(u);
    svg.innerHTML = g;
    svg.querySelectorAll(".node").forEach(n => {
      const pick = () => { ui.sel = n.dataset.id; drawTree(); renderTreeChrome(); };
      n.addEventListener("click", pick);
      n.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(); } });
    });
  }
  function nodeSvg(u) {
    const [x, y] = nodePos(u), hidden = u.tree === "spine" && !S.seen[u.row];
    const open = R.isOpen(S, u.id), lv = R.level(S, u.id), r = u.pos === "hub" ? 24 : 19;
    const can = R.canBuy(S, u.id), sel = ui.sel === u.id;
    const col = nodeColor(u);
    if (hidden) return `<g class="node" data-id="${u.id}" tabindex="0" role="button" aria-label="Locked: fill the ${B.chakras[u.row].name} chakra"><circle class="body" cx="${x}" cy="${y}" r="${r}" fill="#efe7d6" stroke="#1f1a22" stroke-width="3" stroke-dasharray="4 5" opacity=".55"/><text x="${x}" y="${y + 6}" text-anchor="middle" font-family="Patrick Hand, sans-serif" font-size="17" fill="#8b8090">?</text></g>`;
    let s = `<g class="node" data-id="${u.id}" tabindex="0" role="button" aria-label="${u.name}, level ${lv}">`;
    if (can) s += `<circle cx="${x}" cy="${y}" r="${r + 7}" fill="#f6d77a" opacity=".85"/>`;
    if (sel) s += `<circle cx="${x}" cy="${y}" r="${r + 6}" fill="none" stroke="#1f1a22" stroke-width="3" stroke-dasharray="3 4"/>`;
    s += `<circle class="body" cx="${x}" cy="${y}" r="${r}" fill="${col}" stroke="#1f1a22" stroke-width="5" opacity="${open ? 1 : 0.4}"/>`;
    const dark = u.pos === "hub" || ["#e2dd2b", "#c4c4c4", "#e4c62b", TAN, TEAL].includes(col);
    if (u.slot === "c" && !lv) s += `<text x="${x}" y="${y + 6}" text-anchor="middle" font-family="Tiro Devanagari Sanskrit, serif" font-size="15" fill="#fff" opacity=".9">${CHAKRA_BIJA[u.row]}</text>`;
    if (lv) s += `<text x="${x}" y="${y + 5.5}" text-anchor="middle" font-family="Nunito, sans-serif" font-weight="800" font-size="${lv > 99 ? 11 : 15}" fill="${dark ? "#1f1a22" : "#fff"}">${lv}</text>`;
    if (u.max) {
      for (let i = 0; i < u.max; i++) {
        const a = (-90 + (i - (u.max - 1) / 2) * 19) * Math.PI / 180, pr = r + 9;
        s += `<circle cx="${(x + Math.cos(a) * pr).toFixed(1)}" cy="${(y + Math.sin(a) * pr).toFixed(1)}" r="2.6" fill="${i < lv ? "#1f1a22" : "#fff"}" stroke="#1f1a22" stroke-width="1.2" opacity="${open ? 1 : 0.4}"/>`;
      }
    }
    return s + `</g>`;
  }
  function lockReason(u) {
    if (u.tree === "spine" && !S.seen[u.row]) return `Fill the ${B.chakras[u.row].name} chakra in any life to open this row.`;
    if (!R.isOpen(S, u.id)) {
      if (u.tree === "wheel") return `Buy a level of ${B.shaktiTree.find(x => x.pos === u.pos && x.ring === 1).name} first.`;
      if (u.tree === "spine") {
        const row = B.siddhiTree.filter(x => x.row === u.row);
        const need = u.slot === "lt" || u.slot === "rt" ? row.find(x => x.slot === "c") : row.find(x => x.slot === (u.slot === "lb" ? "lt" : "rt"));
        return `Buy a level of ${need.name} first.`;
      }
      if (u.tree === "lotus") return "Buy a level of a node further in along either spiral.";
    }
    if (R.maxed(S, u.id)) return "";
    if (!R.phaseAllows(S, u.id)) return u.tree === "lotus" ? "Karma is spent only at ascension." : "Shakti and Siddhi are spent only between lives.";
    return "";
  }
  const CUR = { shakti: "♥", siddhi: "Ψ", karma: "⌘" };
  function cardHtml(u) {
    const lv = R.level(S, u.id), mx = R.maxed(S, u.id), c = R.cost(S, u.id), hidden = u.tree === "spine" && !S.seen[u.row];
    const why = lockReason(u), can = R.canBuy(S, u.id);
    if (hidden) return `<h3>Hidden row</h3><span class="k"></span><p class="why">${why}</p>`;
    return `<h3>${u.name}</h3><span class="k num">Level ${lv}${u.max ? " of " + u.max : ""}</span>
      <p class="d">${u.desc}</p><p class="e num">${effLine(u)}</p>
      ${why ? `<p class="why">${why}</p>` : ""}
      <div class="btns"><button class="buy" type="button" data-cbuy ${can ? "" : "disabled"}>${mx ? "Maxed" : `Buy<small class="num">${CUR[u.currency]} ${F(c)}</small>`}</button>
      <button class="buy ghost" type="button" data-cmax ${can ? "" : "disabled"}>Buy max</button></div>`;
  }
  function wireCard(card, u, redraw) {
    const b = card.querySelector("[data-cbuy]"), m = card.querySelector("[data-cmax]");
    if (b) b.onclick = () => { if (R.buy(S, u.id)) { save(); redraw(); } };
    if (m) m.onclick = () => { const n = R.buyMax(S, u.id); if (n) { save(); flash(`Bought ${n} level${n > 1 ? "s" : ""}`); redraw(); } };
  }
  function renderTreeChrome() {
    $("trShakti").textContent = F(S.shakti); $("trSiddhi").textContent = F(S.siddhi);
    $("toLotus").hidden = !S.ascensions;
    const between = S.phase !== "life";
    $("treeClose").hidden = between;
    $("treeNext").hidden = !between;
    const card = $("treeCard");
    if (ui.sel && R.def(ui.sel) && R.def(ui.sel).tree !== "lotus") {
      const u = R.def(ui.sel); card.hidden = false; card.innerHTML = cardHtml(u);
      wireCard(card, u, () => { drawTree(); renderTreeChrome(); });
    } else card.hidden = true;
    $("treeHint").textContent = between ? (ui.sel ? "" : "Tap a circle to see it. The wheel is Shakti, the spine is Siddhi.")
      : "You can look, but Shakti and Siddhi are spent only between lives.";
  }

  // ---------- the Karma lotus ----------
  const GOLD_ANGLE = 137.50776 * Math.PI / 180;
  // Exponential radius makes steps of 5 and 8 read as 5 clockwise and 8 counter-clockwise spirals.
  const LOTUS_R0 = 50, LOTUS_G = Math.pow(184 / 50, 1 / 39);
  function lotusPos(i) { const r = LOTUS_R0 * Math.pow(LOTUS_G, i), a = i * GOLD_ANGLE - Math.PI / 2; return [200 + Math.cos(a) * r, 200 + Math.sin(a) * r]; }
  function openLotus(bloom) {
    closeSheet();
    $("lotus").hidden = false; $("tree").hidden = true;
    drawLotus(bloom); renderLotusChrome();
  }
  function closeLotus() { $("lotus").hidden = true; }
  $("lotusClose").onclick = () => { if (S.phase === "life") closeLotus(); };
  $("toWheel").onclick = () => openTree();
  $("lotusNext").onclick = () => nextLife();
  function drawLotus(bloom) {
    const n = B.lotusTree.length; let g = `<g class="${bloom ? "bloom" : ""}">`;
    for (let i = 0; i < n; i++) for (const d of [5, 8]) {
      const j = i + d; if (j >= n) continue;
      const a = lotusPos(i), b = lotusPos(j), lit = R.level(S, B.lotusTree[i].id) > 0;
      // bow each strand slightly along its spiral: steps of 5 turn one way, steps of 8 the other
      const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, dx = b[0] - a[0], dy = b[1] - a[1], k = d === 5 ? -0.12 : 0.12;
      g += `<path d="M${a[0].toFixed(1)} ${a[1].toFixed(1)} Q${(mx - dy * k).toFixed(1)} ${(my + dx * k).toFixed(1)} ${b[0].toFixed(1)} ${b[1].toFixed(1)}" fill="none" stroke="#d9fbff" stroke-width="${lit ? 3.2 : 2}" stroke-linecap="round" opacity="${lit ? 0.95 : 0.35}"/>`;
    }
    for (let i = 0; i < n; i++) {
      const u = R.def(B.lotusTree[i].id), [x, y] = lotusPos(i), lv = R.level(S, u.id), open = R.isOpen(S, u.id);
      const can = R.canBuy(S, u.id), sel = ui.lotusSel === u.id, r = 8 + Math.min(5, i / 7);
      g += `<g class="node" data-id="${u.id}" tabindex="0" role="button" aria-label="${u.name}, level ${lv}">`;
      if (can) g += `<circle cx="${x}" cy="${y}" r="${r + 6}" fill="#ffd36e" opacity=".55"/>`;
      if (sel) g += `<circle cx="${x}" cy="${y}" r="${r + 5}" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="3 3"/>`;
      g += `<circle class="body" cx="${x}" cy="${y}" r="${r}" fill="${lv ? "#e8457a" : open ? "#7a2a4a" : "#2a2238"}" stroke="${open ? "#ffd0de" : "#5a5070"}" stroke-width="${lv ? 2 : 1.5}"/>`;
      if (lv) g += `<text x="${x}" y="${y + 4}" text-anchor="middle" font-family="Nunito, sans-serif" font-weight="800" font-size="11" fill="#fff">${lv}</text>`;
      g += `</g>`;
    }
    g += `</g>`;
    $("lotusSvg").innerHTML = g;
    $("lotusSvg").querySelectorAll(".node").forEach(nd => {
      const pick = () => { ui.lotusSel = nd.dataset.id; drawLotus(); renderLotusChrome(); };
      nd.addEventListener("click", pick);
      nd.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(); } });
    });
  }
  function renderLotusChrome() {
    $("loKarma").textContent = F(S.karma);
    const between = S.phase === "ascend";
    $("lotusClose").hidden = S.phase !== "life";
    $("lotusNext").hidden = !between;
    const card = $("lotusCard");
    if (ui.lotusSel) { const u = R.def(ui.lotusSel); card.hidden = false; card.innerHTML = cardHtml(u); wireCard(card, u, () => { drawLotus(); renderLotusChrome(); }); }
    else card.hidden = true;
    $("lotusHint").textContent = between ? (ui.lotusSel ? "Your Karma debt begins again in the next life." : "Tap a node. Lotus upgrades are permanent, and each opens the nodes beyond it on both spirals.")
      : "Karma is spent only at ascension.";
  }
  function playAscend(first) {
    // a ball of light leaves the crown of the spine; the lotus blooms above the clouds
    openTree();
    const sc = $("treeScroll"); requestAnimationFrame(() => { sc.scrollTop = 0; });
    const fx = $("ascendFx"); fx.hidden = false;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    setTimeout(() => { fx.hidden = true; openLotus(true); flash(first ? "The lotus opens. Its upgrades last forever." : `Cycle ${S.cycle} begins. Spend your Karma on the lotus.`, 4000); }, reduce ? 50 : 2500);
  }

  // ---------- events ----------
  function eventSVG() {
    return `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M4 20 Q20 6 36 20 Q20 34 4 20 Z" fill="#fff" stroke="#1f1a22" stroke-width="3" stroke-linejoin="round"/><circle cx="20" cy="20" r="6" fill="#1f1a22"/><circle cx="22" cy="18" r="2" fill="#fff"/></svg>`;
  }
  function spawnEvent() {
    const el = document.createElement("button");
    el.type = "button"; el.className = "ev"; el.innerHTML = eventSVG();
    el.setAttribute("aria-label", "Event: tap to observe");
    const ev = { el, x: 0.3 + Math.random() * 0.4, drift: (Math.random() - 0.5) * 0.25, t: 0, story: STORIES[Math.floor(Math.random() * STORIES.length)] };
    el.onclick = () => { removeEvent(ev); observe(ev); };
    $("events").appendChild(el); ui.flying.push(ev);
  }
  function removeEvent(ev) { ev.el.remove(); ui.flying = ui.flying.filter(e => e !== ev); }
  function observe(ev) {
    ui.observing = ev;
    openSheet("observe", "An event");
    const p = R.prajnaPerEvent(S);
    $("sheetbody").innerHTML = `<p class="story">${ev.story}</p>
      <p class="lead">You can only watch. Mini-games for nudging the moment come in a later build.</p>
      <button class="buy big num" type="button" id="obsgo">Observe · +${F(p)} Prajna</button>`;
    $("obsgo").onclick = () => {
      if (S.phase !== "life") { closeSheet(); return; }
      const got = R.resolveEvent(S);
      closeSheet(); flash(got.twin ? `Twin vision! +${F(got.p)} Prajna` : `+${F(got)} Prajna`); renderUI(true);
    };
  }
  function updateEvents(dtReal, h, w) {
    const hy = horizonY(h);
    for (const ev of ui.flying.slice()) {
      ev.t += dtReal / B.events.travelSeconds;
      if (ev.t >= 1) { removeEvent(ev); S.totals.missed++; continue; }
      const z = ev.t * ev.t;
      const y = hy + 10 + z * (h - 130 - hy);
      const x = (ev.x + ev.drift * z) * w;
      const sc = 0.45 + z * 0.8;
      ev.el.style.transform = `translate(${x}px, ${y}px) scale(${sc})`;
    }
  }

  // ---------- test tools ----------
  function openTest() {
    openSheet("test", "Test tools");
    const s = S.settings, life = S.phase === "life";
    const speeds = [1, 10, 100, 1000];
    $("sheetbody").innerHTML = `
      ${life ? "" : `<p class="note">You're between lives, so time is stopped. Start the next life to use the time controls.</p>`}
      <div class="grp"><h4>Game speed</h4><div class="row">${speeds.map(v => `<button class="chip" type="button" data-speed="${v}" aria-pressed="${s.speed === v}">${v}×</button>`).join("")}</div></div>
      <div class="grp"><h4>Skip ahead</h4><div class="row">
        <button class="chip" type="button" data-skip="600">+10 min</button><button class="chip" type="button" data-skip="3600">+1 hour</button>
        <button class="chip" type="button" data-skip="28800">+8 hours</button><button class="chip" type="button" data-skip="86400">+1 day</button>
        <button class="chip" type="button" data-off="28800">Away 8 hours</button></div>
        <p class="lead">Skips play as if you were here, using the simulated player below. "Away" uses offline rules.</p></div>
      <div class="grp"><h4>Simulated player</h4>
        <label class="inl"><input type="checkbox" id="autoobs" ${s.autoObserve ? "checked" : ""}> Auto-observe events</label>
        <label class="inl">Catch rate <input type="range" id="catch" min="0.1" max="1" step="0.05" value="${s.catchRate}"> <b class="num" id="catchv">${Math.round(s.catchRate * 100)}%</b></label>
        <label class="inl"><input type="checkbox" id="autocommit" ${s.autoCommit ? "checked" : ""}> Auto-fill a chakra when Prajna can complete it</label>
        <label class="inl"><input type="checkbox" id="autobuy" ${s.autoBuy ? "checked" : ""}> Auto-buy cheapest flag upgrade</label></div>
      <div class="grp"><h4>Whole lives</h4>
        <label class="inl">Playing <input type="range" id="lon" min="0.25" max="6" step="0.25" value="${s.lifeOnline || 1}"> <b class="num" id="lonv"></b></label>
        <label class="inl">Away <input type="range" id="loff" min="0" max="168" step="1" value="${s.lifeOffline ?? 23}"> <b class="num" id="loffv"></b></label>
        <div class="row"><button class="chip" type="button" data-lives="1">Run 1 life</button><button class="chip" type="button" data-lives="5">Run 5 lives</button>
          <button class="chip" type="button" data-lives="turn">Until the tide turns</button><button class="chip" type="button" data-lives="ascend">Until ascension</button></div>
        <p class="lead">Each simulated life plays, goes away, fills chakras it can complete, buys the cheapest upgrades, then ascends if it can or reincarnates, spends on the cheapest open nodes, and starts the next life.</p></div>
      <div class="grp"><h4>Grant</h4><div class="row">
        <button class="chip" type="button" data-grant="dharma">+1 min of Dharma</button><button class="chip" type="button" data-grant="prajna">+10 events of Prajna</button></div></div>
      <div class="grp"><h4>Milestones · <span class="num" id="lifet"></span></h4><ol class="log" id="log"></ol></div>
      <div class="grp"><h4>Save</h4><div class="row"><button class="chip" type="button" id="exp">Show save code</button><button class="chip" type="button" id="imp">Load save code</button><button class="chip" type="button" id="rst">Start over…</button></div>
        <textarea id="savebox" hidden aria-label="Save code"></textarea><p class="lead" id="savemsg" hidden></p></div>`;
    const body = $("sheetbody");
    body.querySelectorAll("[data-speed]").forEach(b => b.onclick = () => { s.speed = +b.dataset.speed; openTest(); });
    body.querySelectorAll("[data-skip]").forEach(b => b.onclick = () => { const r = R.advance(S, +b.dataset.skip, simOpts(true)); report("Skipped " + R.fmtTime(+b.dataset.skip), r); });
    body.querySelectorAll("[data-off]").forEach(b => b.onclick = () => { const r = R.advance(S, +b.dataset.off, { online: false }); report("Away " + R.fmtTime(+b.dataset.off), r); });
    $("autoobs").onchange = e => s.autoObserve = e.target.checked;
    $("autocommit").onchange = e => s.autoCommit = e.target.checked;
    $("autobuy").onchange = e => s.autoBuy = e.target.checked;
    $("catch").oninput = e => { s.catchRate = +e.target.value; $("catchv").textContent = Math.round(s.catchRate * 100) + "%"; };
    const lv = () => { $("lonv").textContent = (s.lifeOnline || 1) + "h"; $("loffv").textContent = (s.lifeOffline ?? 23) + "h"; }; lv();
    $("lon").oninput = e => { s.lifeOnline = +e.target.value; lv(); };
    $("loff").oninput = e => { s.lifeOffline = +e.target.value; lv(); };
    body.querySelectorAll("[data-lives]").forEach(b => b.onclick = () => {
      const want = b.dataset.lives, n = want === "turn" || want === "ascend" ? 120 : +want, t0 = Date.now();
      let turnedAt = null, ascAt = null, ran = 0;
      for (let i = 0; i < n && Date.now() - t0 < 20000; i++) {
        const life = S.life, cyc = S.cycle;
        const r = R.botLife(S, (s.lifeOnline || 1) * 3600, (s.lifeOffline ?? 23) * 3600, s.catchRate); ran++;
        if (r.firstTurn && turnedAt === null) turnedAt = `life ${life}`;
        if (r.ascended) { ascAt = `cycle ${cyc}, life ${life}`; if (want === "ascend") break; }
        if (want === "turn" && turnedAt) break;
      }
      clearFlying(); save(); $("tree").hidden = true; $("lotus").hidden = true; renderUI(true);
      flash(ascAt && want === "ascend" ? `Ascended at ${ascAt}.` : turnedAt && want === "turn" ? `The tide turned in ${turnedAt}.` : `Ran ${ran} li${ran > 1 ? "ves" : "fe"}. Now on cycle ${S.cycle}, life ${S.life}.`, 4000);
      openTest();
    });
    body.querySelectorAll("[data-grant]").forEach(b => b.onclick = () => {
      if (b.dataset.grant === "dharma") { const g = R.dharmaPerSec(S, true) * 60; S.dharma += g; flash(`+☸ ${F(g)}`); }
      else { const g = R.prajnaPerEvent(S) * 10; S.prajna += g; flash(`+${F(g)} Prajna`); }
      renderUI(true);
    });
    $("exp").onclick = () => { const t = $("savebox"); t.hidden = false; t.value = btoa(unescape(encodeURIComponent(JSON.stringify(S)))); t.select(); try { navigator.clipboard.writeText(t.value).then(() => msg("Copied to the clipboard."), () => msg("Select the code and copy it.")); } catch (e) { msg("Select the code and copy it."); } };
    $("imp").onclick = () => {
      const t = $("savebox");
      if (t.hidden || !t.value.trim()) { t.hidden = false; t.value = ""; t.placeholder = "Paste a save code, then tap Load save code again"; t.focus(); return; }
      try { S = migrate(JSON.parse(decodeURIComponent(escape(atob(t.value.trim()))))); save(); clearFlying(); msg("Save loaded."); renderUI(true); } catch (e) { msg("That code didn't load. Check it was copied in full."); }
    };
    $("rst").onclick = () => {
      const b = $("rst");
      if (b.dataset.arm) { const keep = S.settings; S = R.newState(); S.settings = keep; save(); clearFlying(); closeSheet(); $("tree").hidden = true; $("lotus").hidden = true; flash("Everything erased. Life 1 begins on Earth."); renderUI(true); }
      else { b.dataset.arm = "1"; b.textContent = "Tap again to erase this save"; b.style.background = "#f6d2cf"; }
    };
    renderLog();
  }
  function msg(t) { const m = $("savemsg"); m.hidden = false; m.textContent = t; }
  function renderLog() {
    const l = $("log"); if (!l) return;
    $("lifet").textContent = `cycle ${S.cycle}, life ${S.life}, ${R.fmtTime(S.playTime)}`;
    l.innerHTML = S.log.length ? S.log.slice(0, 120).map(e => `<li><span>${(e.cycle || 1) > 1 ? "C" + e.cycle + " " : ""}L${e.life || 1} · ${R.fmtTime(e.t)}</span>${e.text}</li>`).join("") : `<li>Milestones will appear here.</li>`;
  }
  function report(label, r) {
    flash(`${label}: +☸ ${F(r.dharma)}${r.prajna ? `, +${F(r.prajna)} Prajna` : ""}${r.worlds ? `, ${r.worlds} new world${r.worlds > 1 ? "s" : ""}` : ""}`, 3500);
    renderUI(true); if (ui.sheet === "test") renderLog();
  }
  function simOpts(online) {
    const s = S.settings;
    return { online, autoObserve: s.autoObserve, catchRate: s.catchRate, autoCommit: s.autoCommit ? "complete" : false, autoBuy: s.autoBuy };
  }
  function clearFlying() { for (const ev of ui.flying.slice()) removeEvent(ev); }

  // ---------- HUD ----------
  function renderUI(force) {
    const now = performance.now();
    if (!force && now - ui.lastUI < 100) return;
    ui.lastUI = now;
    const realm = R.realmOf(S.world).realm, pal = REALM[realm.id] || REALM.earth;
    document.documentElement.style.setProperty("--sky", pal.sky);
    for (const b of flagrow.children) {
      const shop = B.shops.find(s => s.id === b.dataset.shop);
      b.classList.toggle("can", R.affordable(S, shop.id));
      const v = R.stat(S, shop.stat);
      b.querySelector(".stat").textContent = shop.stat === "selflessness" ? "÷" + fx2(1 / v) : "×" + F(v);
    }
    const info = R.chakraInfo(S), sq = bar.children, sens = R.stat(S, "sensation");
    info.list.forEach((c, k) => {
      sq[k].querySelector("i").style.height = (c.frac * 100).toFixed(2) + "%";
      sq[k].classList.toggle("full", c.frac >= 1);
      sq[k].classList.toggle("cur", k === info.current);
    });
    if (info.current >= 0) {
      const need = info.list[info.current].needUnits / sens;
      $("barcap").innerHTML = `need<br>${F(need)}`;
      bar.classList.toggle("ready", S.prajna >= need && S.phase === "life");
    }
    $("barboost").textContent = "×" + fx2(R.fillBoost(S));
    lapTag.hidden = !S.laps; lapTag.textContent = "lap " + (S.laps + 1);
    $("t-dharma").querySelector(".val").textContent = F(S.dharma);
    $("t-prajna").querySelector(".val").textContent = F(S.prajna);
    $("t-shakti").querySelector(".val").textContent = F(S.shakti);
    $("t-siddhi").querySelector(".val").textContent = F(S.siddhi);
    const kv = $("t-karma").querySelector(".val");
    kv.textContent = F(S.karma); kv.className = "val num " + (S.karma < 0 ? "bad" : S.karma > 0 ? "good" : "");
    const size = R.worldSize(S.world), frac = Math.min(1, S.explored / size);
    $("wtitle").textContent = R.worldName(S.world);
    $("wrate").textContent = F(R.speed(S)) + " m²/s";
    $("trackfill").style.width = (frac * 100).toFixed(2) + "%";
    $("tracktxt").textContent = frac >= 1 ? "Explored" : (frac * 100).toFixed(frac < 0.1 ? 2 : 1) + "%";
    $("gate").hidden = !R.blocked(S);
    const { n } = R.realmOf(S.world); const bn = $("badgen");
    bn.hidden = realm.count === 1; bn.textContent = n;
    drawBadge(realm.id);
    const pv = R.preview(S), chk = R.ascendCheck(S);
    $("rebirthv").textContent = chk.ok ? "Ascend ✦" : `+${F(pv.shakti)}♥ ${F(pv.siddhi)}Ψ`;
    $("rebirth").style.background = chk.ok ? "#e7d8ff" : "";
    const sp = S.settings.speed; $("speedtag").hidden = sp === 1; $("speedtag").textContent = sp + "× speed";
    if (ui.sheet === "shop") renderShop(false);
    else if (ui.sheet === "reinc" && now - (ui.lastInfo || 0) > 500) { ui.lastInfo = now; renderReinc(); }
    else if (ui.sheet && ui.sheet.startsWith("info:") && now - (ui.lastInfo || 0) > 500) { ui.lastInfo = now; renderInfo(); }
    else if (ui.sheet === "test" && now - (ui.lastInfo || 0) > 1000) { ui.lastInfo = now; renderLog(); }
  }

  // ---------- canvas: flyover ----------
  const cv = $("world"), cx = cv.getContext("2d");
  let W = 0, H = 0, DPR = 1;
  function resize() {
    const r = cv.getBoundingClientRect(); DPR = Math.min(2, window.devicePixelRatio || 1);
    W = r.width; H = r.height; cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  }
  window.addEventListener("resize", resize); resize();
  function horizonY(h) { return Math.round(h * 0.25); }
  const FAR = 40, NEAR = 0.9;
  const props = [];
  function rand(a, b) { return a + Math.random() * (b - a); }
  function makeProp(z) {
    const n = 9, pts = [];
    for (let i = 0; i < n; i++) pts.push(0.75 + Math.random() * 0.5);
    return { x: rand(-2.2, 2.2), z, kind: Math.floor(Math.random() * 3), w: rand(0.25, 0.9), hgt: rand(0.25, 0.7), pts, rot: Math.random() * 6.28 };
  }
  for (let i = 0; i < 70; i++) props.push(makeProp(rand(NEAR, FAR)));
  function drawWorld(dtVis) {
    const realm = R.realmOf(S.world).realm, pal = REALM[realm.id] || REALM.earth;
    cx.setTransform(DPR, 0, 0, DPR, 0, 0);
    const hy = horizonY(H), vx = W / 2;
    let g = cx.createLinearGradient(0, 0, 0, hy + 40);
    g.addColorStop(0, pal.sky); g.addColorStop(1, pal.sky2);
    cx.fillStyle = g; cx.fillRect(0, 0, W, hy + 60);
    if (realm.id === "space") { cx.fillStyle = "#f2e58a"; for (let i = 0; i < 40; i++) { const sx = (i * 97.3) % W, sy = (i * 53.7) % hy; cx.fillRect(sx, sy, 2, 2); } }
    cx.beginPath(); cx.moveTo(-10, hy + 30); cx.quadraticCurveTo(vx, hy - 18, W + 10, hy + 30); cx.lineTo(W + 10, H); cx.lineTo(-10, H); cx.closePath();
    g = cx.createLinearGradient(0, hy, 0, H); g.addColorStop(0, pal.ground2); g.addColorStop(1, pal.ground);
    cx.fillStyle = g; cx.fill();
    cx.save(); cx.clip();
    cx.strokeStyle = pal.road; cx.lineCap = "round";
    for (const off of [-0.55, -0.12, 0.3]) {
      cx.lineWidth = 16; cx.globalAlpha = 0.55;
      cx.beginPath(); cx.moveTo(vx + off * 30, hy); cx.lineTo(vx + off * W * 1.7, H + 20); cx.stroke();
    }
    cx.globalAlpha = 1;
    props.sort((a, b) => b.z - a.z);
    for (const p of props) {
      p.z -= dtVis;
      if (p.z < NEAR) Object.assign(p, makeProp(FAR + rand(0, 4)));
      const s = 1 / p.z, sx = vx + p.x * W * 0.55 * s * 2, sy = hy + (H - hy) * s * 1.2;
      if (sy > H + 80) continue;
      const rw = p.w * W * 0.22 * s * 2, rh = rw * (0.35 + p.hgt * 0.4);
      cx.globalAlpha = Math.min(1, (FAR - p.z) / 8) * 0.9;
      cx.fillStyle = pal.blobs[p.kind];
      cx.beginPath();
      for (let i = 0; i <= p.pts.length; i++) {
        const a = p.rot + i / p.pts.length * Math.PI * 2, r = p.pts[i % p.pts.length];
        const px = sx + Math.cos(a) * rw * r, py = sy + Math.sin(a) * rh * r;
        i ? cx.lineTo(px, py) : cx.moveTo(px, py);
      }
      cx.fill();
    }
    cx.globalAlpha = 1; cx.restore();
    cx.strokeStyle = "rgba(31,26,34,.35)"; cx.lineWidth = 2;
    cx.beginPath(); cx.moveTo(-10, hy + 30); cx.quadraticCurveTo(vx, hy - 18, W + 10, hy + 30); cx.stroke();
  }
  const bcv = $("badgecv"), bx = bcv.getContext("2d"); let badgeFor = "";
  function drawBadge(id) {
    if (badgeFor === id) return; badgeFor = id;
    const c = 76, r = 66; bx.clearRect(0, 0, 152, 152);
    const pal = REALM[id] || REALM.earth;
    bx.fillStyle = id === "earth" ? "#4c95d8" : pal.sky; bx.beginPath(); bx.arc(c, c, r, 0, 7); bx.fill();
    bx.fillStyle = id === "earth" ? "#5fd35a" : pal.road;
    const blobs = id === "earth" ? [[50, 50, 30, 22], [100, 95, 26, 34], [45, 110, 18, 12]] : [[60, 60, 24, 18], [100, 100, 22, 20], [50, 108, 14, 10], [108, 52, 10, 10]];
    for (const [x, y, a, b] of blobs) { bx.beginPath(); bx.ellipse(x, y, a, b, 0.5, 0, 7); bx.fill(); }
  }

  // ---------- main loop ----------
  let last = performance.now(), saveT = 0;
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
  function frame(now) {
    const dtReal = Math.min(1, (now - last) / 1000); last = now;
    const living = S.phase === "life";
    if (living) {
      const r = R.advance(S, dtReal * S.settings.speed, simOpts(true));
      for (let i = 0; i < r.eventsDue; i++) {
        if (ui.flying.length < 3 && ui.sheet !== "observe") spawnEvent(); else S.totals.missed++;
      }
    }
    const vis = living ? Math.min(9, 1.2 + Math.log10(1 + R.speed(S)) * 1.4) * (R.blocked(S) ? 0 : 1) * (reduceMotion.matches ? 0.3 : 1) : 0;
    drawWorld(vis * dtReal);
    updateEvents(living ? dtReal : 0, H, W);
    renderUI(false);
    saveT += dtReal; if (saveT > 5) { saveT = 0; save(); }
    requestAnimationFrame(frame);
  }
  function catchUp() {
    const away = (Date.now() - (S.lastSeen || Date.now())) / 1000;
    if (away > 30 && S.phase === "life") {
      const r = R.advance(S, away, { online: false });
      flash(`Welcome back. While you were away ${R.fmtTime(away)}: +☸ ${F(r.dharma)}${r.prajna ? `, +${F(r.prajna)} Prajna` : ""}${r.worlds ? ` and ${r.worlds} new world${r.worlds > 1 ? "s" : ""}` : ""}`, 4500);
    }
    S.lastSeen = Date.now(); last = performance.now();
  }
  document.addEventListener("visibilitychange", () => { if (document.hidden) save(); else catchUp(); });
  window.addEventListener("pagehide", save);

  catchUp();
  if (S.phase === "rebirth") openTree();
  else if (S.phase === "ascend") openLotus();
  if (freshNote) flash("This version changes the whole economy, so it starts a fresh save.", 5000);
  else if (!S.log.length && S.playTime < 1 && S.phase === "life") flash("Explore to earn Dharma. Tap the eye when an event flies toward you.", 5000);
  renderUI(true);
  requestAnimationFrame(frame);
})();
