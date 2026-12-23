// ===== Third Eye Idle — game rules (v3) =====
// Pure game logic. No DOM in here, so it can be ported to GDScript line by line.
// Every tunable number comes from BALANCE (the JSON block above).
//
// Layers and what resets them:
//   life      : Dharma, Prajna, flag upgrades, world, chakra bar      -> reset at reincarnation
//   cycle     : Shakti, Siddhi, wheel + spine upgrades                 -> reset at ascension
//   forever   : Karma, lotus upgrades, which chakras you've ever seen
const Rules = (function () {
  let B = null;
  const STATS = ["passion", "volition", "sensation", "perception", "selflessness"];
  let DEF = {};                                     // id -> node/upgrade definition (with .tree)

  let SIZE = [], MULT = [];
  function init(balance) {
    B = balance; DEF = {};
    SIZE = []; MULT = []; let sz = B.worlds.baseSize, mu = 1;
    for (const r of B.worlds.realms) for (let n = 0; n < r.count; n++) {
      if (SIZE.length) { sz *= r.sizeGrowth; mu *= r.multGrowth; }
      SIZE.push(sz); MULT.push(mu);
    }
    for (const shop of B.shops) for (const u of shop.upgrades) DEF[u.id] = { ...u, tree: "flag", currency: "dharma", shop };
    for (const u of B.shaktiTree) DEF[u.id] = { ...u, tree: "wheel", currency: "shakti" };
    for (const u of B.siddhiTree) DEF[u.id] = { ...u, tree: "spine", currency: "siddhi" };
    B.lotusTree.forEach((u, i) => { DEF[u.id] = { ...u, tree: "lotus", currency: "karma", index: i }; });
  }

  // ---------- state ----------
  function lifeFields() {
    return {
      dharma: 0, prajna: 0, world: 0, explored: 0, chakraFill: 0, laps: 0,
      upgrades: {}, eventTimer: B.events.baseInterval - 5, catchCarry: 0, offlineObsCarry: 0,
      playTime: 0, onlineTime: 0,
      totals: { m2: 0, dharma: 0, prajna: 0, events: 0, missed: 0, karmaGood: 0, karmaBad: 0, squares: 0 },
    };
  }
  function newState() {
    return Object.assign({
      v: 3, phase: "life",
      karma: 0, shakti: 0, siddhi: 0,
      rup: {},                         // wheel + spine levels (this cycle)
      kup: {},                         // lotus levels (forever)
      seen: [false, false, false, false, false, false, false],   // chakras ever filled
      life: 1, cycle: 1, ascensions: 0, lifeKarmaStart: 0,
      lives: [], cycles: [],
      turned: false, earthDone: false,
      seenPrajnaKarma: false, totalTime: 0, cycleTime: 0,
      log: [],
      settings: { speed: 1, autoObserve: false, catchRate: B.events.defaultCatchRate, autoCommit: false, autoBuy: false, lifeOnline: 1, lifeOffline: 23 },
      lastSeen: Date.now(),
    }, lifeFields());
  }
  function addLog(s, text) {
    s.log.unshift({ life: s.life, cycle: s.cycle, t: s.playTime, text });
    if (s.log.length > 300) s.log.length = 300;
  }

  // ---------- worlds ----------
  function realmOf(i) {
    let start = 0;
    for (const r of B.worlds.realms) {
      if (i < start + r.count) return { realm: r, n: i - start + 1, start };
      start += r.count;
    }
    const last = B.worlds.realms[B.worlds.realms.length - 1];
    return { realm: last, n: last.count, start: start - last.count };
  }
  function totalWorlds() { return B.worlds.realms.reduce((a, r) => a + r.count, 0); }
  function worldName(i) { const { realm, n } = realmOf(i); return realm.count === 1 ? realm.name : realm.name + " " + n; }
  function worldSize(i) { return SIZE[Math.min(i, SIZE.length - 1)]; }
  function worldMult(i) { return MULT[Math.min(i, MULT.length - 1)]; }
  function canEnter(s, i) {
    if (i >= totalWorlds()) return false;
    const { realm, start } = realmOf(i);
    if (i === start && realm.requiresKarma !== undefined && s.karma < realm.requiresKarma) return false;
    return true;
  }
  function blocked(s) { return s.explored >= worldSize(s.world) && !canEnter(s, s.world + 1); }

  // ---------- levels, costs, gating ----------
  function def(id) { return DEF[id]; }
  function level(s, id) {
    const u = DEF[id]; if (!u) return 0;
    return (u.tree === "flag" ? s.upgrades[id] : u.tree === "lotus" ? s.kup[id] : s.rup[id]) || 0;
  }
  function setLevel(s, id, v) {
    const u = DEF[id];
    (u.tree === "flag" ? s.upgrades : u.tree === "lotus" ? s.kup : s.rup)[id] = v;
  }
  function cost(s, id, lvl) {
    const u = DEF[id], L = lvl === undefined ? level(s, id) : lvl;
    let c = u.baseCost * Math.pow(u.growth, L);
    if (u.tree === "flag") c *= fx(s).flagCost;
    if (u.tree === "lotus") c *= B.ascension.lotusCostScale;
    return c;
  }
  function maxed(s, id) { const u = DEF[id]; return u.max !== undefined && level(s, id) >= u.max; }
  // Is this node reachable in its tree (ignoring cost and phase)?
  function isOpen(s, id) {
    const u = DEF[id];
    if (u.tree === "flag") return true;
    if (u.tree === "wheel") {
      if (u.pos === "hub" || u.ring === 1) return true;
      const inner = B.shaktiTree.find(x => x.pos === u.pos && x.ring === 1);
      return level(s, inner.id) > 0;
    }
    if (u.tree === "spine") {
      if (!s.seen[u.row]) return false;
      if (u.slot === "c") return true;
      const row = B.siddhiTree.filter(x => x.row === u.row);
      if (u.slot === "lt" || u.slot === "rt") return level(s, row.find(x => x.slot === "c").id) > 0;
      const tan = row.find(x => x.slot === (u.slot === "lb" ? "lt" : "rt"));
      return level(s, tan.id) > 0;
    }
    if (u.tree === "lotus") {
      const i = u.index; if (i < 5) return true;
      const a = B.lotusTree[i - 5], b = i >= 8 ? B.lotusTree[i - 8] : null;
      return level(s, a.id) > 0 || (b && level(s, b.id) > 0);
    }
    return false;
  }
  // When can each currency be spent? Flags during a life; trees only between lives.
  function phaseAllows(s, id) {
    const t = DEF[id].tree;
    if (t === "flag") return s.phase === "life";
    if (t === "lotus") return s.phase === "ascend";
    return s.phase === "rebirth" || s.phase === "ascend";
  }
  function canBuy(s, id) {
    const u = DEF[id];
    return phaseAllows(s, id) && isOpen(s, id) && !maxed(s, id) && s[u.currency] >= cost(s, id);
  }
  function buy(s, id) {
    if (!canBuy(s, id)) return false;
    const u = DEF[id]; s[u.currency] -= cost(s, id);
    setLevel(s, id, level(s, id) + 1); touch(s);
    return true;
  }
  function buyMax(s, id) { let n = 0; while (n < 1000 && buy(s, id)) n++; return n; }
  function affordable(s, shopId) {
    const shop = B.shops.find(x => x.id === shopId);
    return shop.upgrades.some(u => canBuy(s, u.id));
  }

  // ---------- effects ----------
  // All upgrade effects folded into one object, cached until the next purchase or reset.
  const cache = new WeakMap();
  function touch(s) { cache.delete(s); }
  function fx(s) {
    let c = cache.get(s); if (c) return c;
    const mul = {}, add = {};
    const M = (k, v) => { mul[k] = (mul[k] || 1) * v; };
    const A = (k, v) => { add[k] = (add[k] || 0) + v; };
    for (const id in DEF) {
      const u = DEF[id]; if (u.tree === "flag") continue;
      const lv = level(s, id); if (!lv) continue;
      let key = u.kind;
      if (u.kind === "statMult") key = "stat:" + u.stat;
      if (u.kind === "siddhiConv") key = "siddhiConv:" + u.chakra;
      if (u.kind === "flagBoost") key = "flagBoost:" + u.target;
      if (u.mult !== undefined) M(key, Math.pow(u.mult, lv));
      else if (u.value !== undefined) A(key, u.value * Math.pow(u.valueMult, lv - 1));
      else if (u.add !== undefined) A(key, u.add * lv);
    }
    const flagAdd = id => (DEF[id].add + (add["flagBoost:" + id] || 0)) * level(s, id);
    c = { mul, add, stat: {} };
    for (const st of STATS) {
      if (st === "selflessness") {
        c.stat[st] = 1 / (1 + flagAdd("selfless1") + (add.selflessAdd || 0));
      } else {
        c.stat[st] = (1 + flagAdd(st + "1")) * (mul["stat:" + st] || 1);
      }
    }
    c.shaktiConv = (1 + flagAdd("shaktiConv1")) * (mul.shaktiConv || 1);
    c.siddhiConvAll = (1 + flagAdd("siddhiConv1")) * (mul.siddhiConvAll || 1);
    c.offlineRate = Math.min(1, B.exploration.offlineRateBase + (add.offlineRate || 0));
    c.flagCost = mul.flagCost || 1;
    c.chakraCost = mul.chakraCost || 1;
    c.goodKarma = mul.goodKarma || 1;
    c.lapMult = B.bar.lapSiddhiMult + (add.lapSiddhi || 0);
    c.startWorld = Math.min(9, add.startWorld || 0);
    c.keepFlags = Math.min(0.5, add.keepFlags || 0);
    cache.set(s, c);
    return c;
  }
  function stat(s, name) { return fx(s).stat[name]; }
  function stats(s) { return { ...fx(s).stat }; }
  const MUL = (s, k) => fx(s).mul[k] || 1;
  const ADD = (s, k) => fx(s).add[k] || 0;

  // ---------- chakra bar (with laps) ----------
  function squareCost(s, k, lap) { return B.chakras[k].cost * fx(s).chakraCost * Math.pow(B.bar.lapCostMult, lap === undefined ? s.laps : lap); }
  function chakraInfo(s) {
    const list = []; let acc = 0, current = -1;
    B.chakras.forEach((c, k) => {
      const cost = squareCost(s, k);
      const into = Math.min(Math.max(s.chakraFill - acc, 0), cost);
      const frac = into / cost;
      if (frac < 1 && current < 0) current = k;
      list.push({ ...c, k, cost, frac, into, needUnits: cost - into });
      acc += cost;
    });
    const filled = list.filter(c => c.frac >= 1).length;
    const squaresFrac = filled + (current >= 0 ? list[current].frac : 0);
    return { list, current, filled, totalUnits: acc, squaresFrac, laps: s.laps };
  }
  function barFull(s) { return s.laps > 0 || chakraInfo(s).filled === 7; }
  // Filling the bar boosts Dharma and Prajna: ×1.3 per square of this lap, plus +100% per lap already completed.
  function fillBoost(s) { return Math.pow(B.bar.fillBoostPerSquare, chakraInfo(s).squaresFrac) * (1 + B.bar.lapBoost * s.laps); }
  function squaresThisLife(s) { return 7 * s.laps + chakraInfo(s).filled; }
  function commitCost(s, mode) {
    const info = chakraInfo(s); if (info.current < 0) return 0;
    const sens = stat(s, "sensation"), need = info.list[info.current].needUnits / sens;
    if (mode === "all") return s.prajna;
    if (mode === "complete") return s.prajna >= need ? need : 0;
    return Math.min(s.prajna, need);
  }
  function commit(s, mode) {
    let spent = 0;
    for (let n = 0; n < 50; n++) {
      const p = commitCost(s, mode); if (p <= 1e-12) break;
      const before = chakraInfo(s).filled, lapBefore = s.laps;
      s.prajna -= p; spent += p;
      s.chakraFill += p * stat(s, "sensation");
      let info = chakraInfo(s);
      if (info.current >= 0 && info.list[info.current].needUnits < 1e-9 * info.list[info.current].cost) s.chakraFill += 1e-9 * info.list[info.current].cost;
      info = chakraInfo(s);
      const after = info.current < 0 ? 7 : info.filled;
      for (let k = before; k < after; k++) squareFilled(s, k);
      if (info.current < 0) {                       // lap complete: bar empties, next lap costs more
        const lapTotal = info.totalUnits;
        s.laps++; s.chakraFill = Math.max(0, s.chakraFill - lapTotal);
        addLog(s, `Lap ${s.laps} of the chakra bar complete`);
        const again = chakraInfo(s);
        for (let k = 0; k < again.filled; k++) squareFilled(s, k);
      }
      touch(s);
      if (mode === "fill") break;
      if (mode === "all" && s.prajna <= 1e-12) break;
      if (lapBefore === s.laps && after === before && mode !== "all") break;
    }
    return spent;
  }
  function squareFilled(s, k) {
    s.totals.squares++;
    if (!s.seen[k]) { s.seen[k] = true; addLog(s, `${B.chakras[k].name} chakra filled for the first time: a new row of the Siddhi tree opens`); }
    else if (s.laps === 0) addLog(s, B.chakras[k].name + " chakra filled");
    karmaFor(s, "chakra", 1);
  }

  // ---------- rates ----------
  function speed(s) { return B.exploration.baseSpeed * stat(s, "volition"); }
  function worldMultDharma(s, i) { return Math.pow(worldMult(i), 1 + ADD(s, "deepRoots")); }
  function dharmaPerM2(s) { return B.exploration.dharmaPerM2 * stat(s, "perception") * worldMultDharma(s, s.world) * fillBoost(s) * MUL(s, "dharmaAll"); }
  function dharmaMult(s, online) { return online ? MUL(s, "dharmaOnline") : fx(s).offlineRate; }
  function dharmaPerSec(s, online) { return blocked(s) ? 0 : speed(s) * dharmaPerM2(s) * dharmaMult(s, online); }
  function eventInterval(s) { return B.events.baseInterval / Math.pow(stat(s, "volition"), B.exploration.eventSpeedExponent) / MUL(s, "eventRate"); }
  function prajnaPerEvent(s) {
    return B.events.basePrajna * stat(s, "passion") * worldMult(s.world) * fillBoost(s) * MUL(s, "prajnaMult")
      * (1 + ADD(s, "momentum") * squaresThisLife(s));
  }
  function offlineEventRate(s) { return ADD(s, "offlinePrajna") * MUL(s, "offlinePrajnaMult") / eventInterval(s); }
  function lossMult(s) { return stat(s, "selflessness"); }

  // ---------- Karma ----------
  function karmaFor(s, what, units) {
    let good = 0, bad = 0;
    const g = fx(s).goodKarma;
    if (what === "m2") { bad = B.karma.lossPerM2 * lossMult(s) * units; good = ADD(s, "karmaM2") * units; }
    else if (what === "prajna") { bad = B.karma.lossPerPrajna * lossMult(s) * units; good = ADD(s, "karmaPrajna") * units; }
    else if (what === "obs") good = ADD(s, "karmaObs") * units;
    else if (what === "chakra") good = ADD(s, "karmaChakra") * units;
    else if (what === "online") good = ADD(s, "karmaOnline") * units / 60;
    else if (what === "offline") good = ADD(s, "karmaOffline") * units / 60;
    good *= g;
    s.karma += good - bad; s.totals.karmaGood += good; s.totals.karmaBad += bad;
    return good - bad;
  }
  function karmaTerms(s, catchRate) {
    const c = catchRate === undefined ? 1 : catchRate, g = fx(s).goodKarma;
    const v = blocked(s) ? 0 : speed(s), evs = c / eventInterval(s), pps = evs * prajnaPerEvent(s);
    const t = [{ id: "m2bad", label: "Exploring", unit: "per m²", perUnit: -B.karma.lossPerM2 * lossMult(s), rate: -B.karma.lossPerM2 * lossMult(s) * v }];
    if (s.seenPrajnaKarma) t.push({ id: "prbad", label: "Gaining Prajna", unit: "per Prajna", perUnit: -B.karma.lossPerPrajna * lossMult(s), rate: -B.karma.lossPerPrajna * lossMult(s) * pps });
    const add = (kind, label, unit, units) => { const x = ADD(s, kind) * g; if (x) t.push({ id: kind, label, unit, perUnit: x, rate: x * units }); };
    add("karmaM2", "Right Effort", "per m²", v);
    add("karmaPrajna", "Right Mindfulness", "per Prajna", pps);
    add("karmaObs", "Kindness", "per event", evs);
    add("karmaOnline", "Presence", "per minute", 1 / 60);
    add("karmaChakra", "Devotion", "per chakra square", 0);
    add("karmaOffline", "Rest", "per minute away", 0);
    return t;
  }
  function karmaRate(s, catchRate) { return karmaTerms(s, catchRate).reduce((a, x) => a + x.rate, 0); }

  // ---------- events ----------
  function resolveEvent(s, mult, allowTwin) {
    let p = prajnaPerEvent(s) * (mult || 1);
    let twin = false;
    if (allowTwin !== false && Math.random() < ADD(s, "doubleEvent")) { p *= 2; twin = true; }
    s.prajna += p; s.totals.prajna += p; s.totals.events++;
    karmaFor(s, "prajna", p); karmaFor(s, "obs", 1);
    if (!s.seenPrajnaKarma) { s.seenPrajnaKarma = true; addLog(s, "First event observed"); }
    return twin ? { p, twin } : p;
  }

  // ---------- reincarnation & ascension ----------
  function shaktiFor(s, prajna) {
    const R = B.reincarnation;
    return Math.floor(Math.pow(Math.max(0, prajna) / R.shaktiScale, R.shaktiExponent) * fx(s).shaktiConv);
  }
  // Unspent Prajna needed for the next whole Shakti.
  function nextShaktiAt(s) {
    const R = B.reincarnation, n = shaktiFor(s, s.prajna) + 1;
    return R.shaktiScale * Math.pow(n / fx(s).shaktiConv, 1 / R.shaktiExponent);
  }
  function siddhiForSquare(s, k, lap) {
    return B.reincarnation.siddhiPerChakra[k] * MUL(s, "siddhiConv:" + k) * fx(s).siddhiConvAll * Math.pow(fx(s).lapMult, lap);
  }
  function preview(s) {
    const info = chakraInfo(s);
    let siddhi = 0;
    for (let L = 0; L < s.laps; L++) for (let k = 0; k < 7; k++) siddhi += siddhiForSquare(s, k, L);
    for (let k = 0; k < info.filled; k++) siddhi += siddhiForSquare(s, k, s.laps);
    siddhi = Math.floor(siddhi);
    const nextSq = info.current >= 0 ? Math.floor(siddhiForSquare(s, info.current, s.laps)) : 0;
    const nextSqPrajna = info.current >= 0 ? info.list[info.current].needUnits / stat(s, "sensation") : 0;
    return { shakti: shaktiFor(s, s.prajna), nextShaktiAt: nextShaktiAt(s), siddhi, nextSq, nextSqPrajna,
             filled: info.filled, laps: s.laps, karmaDelta: s.karma - s.lifeKarmaStart };
  }
  function recordLife(s, p) {
    s.lives.unshift({ cycle: s.cycle, life: s.life, time: s.playTime, online: s.onlineTime, shakti: p.shakti, siddhi: p.siddhi,
                      chakras: p.filled, laps: s.laps, world: s.world, karmaDelta: p.karmaDelta });
    if (s.lives.length > 300) s.lives.length = 300;
  }
  function resetLife(s) {
    const keep = fx(s).keepFlags, flags = s.upgrades;
    Object.assign(s, lifeFields());
    if (keep > 0) for (const id in flags) s.upgrades[id] = Math.floor(flags[id] * keep);
    touch(s);
  }
  function reincarnate(s) {
    const p = preview(s);
    recordLife(s, p);
    addLog(s, `Reincarnated: +${fmt(p.shakti)} Shakti, +${fmt(p.siddhi)} Siddhi`);
    p.firstTurn = !s.turned && p.karmaDelta > 0;
    if (p.firstTurn) { s.turned = true; addLog(s, "The tide turned: this life repaid more Karma than it took"); }
    s.shakti += p.shakti; s.siddhi += p.siddhi;
    resetLife(s);
    s.phase = "rebirth";
    return p;
  }
  function nextLife(s) {
    if (s.phase === "life") return;
    s.phase = "life";
    s.life++; s.lifeKarmaStart = s.karma;
    s.dharma = ADD(s, "startDharma");
    s.world = fx(s).startWorld;
    touch(s);
  }
  function cheapestLotus(s) {
    let best = Infinity;
    for (const u of B.lotusTree) if (isOpen(s, u.id) && !maxed(s, u.id)) best = Math.min(best, cost(s, u.id));
    return best;
  }
  function ascendCheck(s) {
    const full = barFull(s), pos = s.karma > 0, need = cheapestLotus(s);
    return { ok: s.phase === "life" && full && pos && s.karma >= need, full, positive: pos, need };
  }
  function ascend(s) {
    if (!ascendCheck(s).ok) return null;
    const p = preview(s);
    recordLife(s, p);
    s.cycles.unshift({ cycle: s.cycle, lives: s.life, time: s.cycleTime, karma: s.karma });
    addLog(s, `Ascended after ${s.life} lives with ⌘ ${fmt(s.karma)}`);
    s.ascensions++; s.cycle++; s.cycleTime = 0;
    s.shakti = 0; s.siddhi = 0; s.rup = {}; s.turned = false;
    resetLife(s);
    s.life = 0;                                     // nextLife() makes it life 1 of the new cycle
    s.shakti = ADD(s, "startShakti"); s.siddhi = ADD(s, "startSiddhi");
    s.phase = "ascend";
    return p;
  }

  // ---------- time ----------
  // opts: { online, autoObserve, catchRate, autoCommit ("all"|"complete"|false), autoBuy }
  function advance(s, dt, opts) {
    const r = { m2: 0, dharma: 0, karma: 0, worlds: 0, events: 0, prajna: 0, eventsDue: 0, twins: 0 };
    if (dt <= 0 || s.phase !== "life") return r;      // time is frozen between lives
    const k0 = s.karma;
    const step = Math.max(1, dt / 3000);
    let left = dt;
    while (left > 1e-9) {
      const h = Math.min(step, left); left -= h;
      s.playTime += h; s.totalTime += h; s.cycleTime += h;
      if (opts.online) s.onlineTime += h;
      exploreStep(s, h, opts.online, r);
      karmaFor(s, opts.online ? "online" : "offline", h);
      if (opts.online) {
        s.eventTimer += h;
        const iv = eventInterval(s);
        while (s.eventTimer >= iv) {
          s.eventTimer -= iv;
          if (opts.autoObserve) {
            s.catchCarry += opts.catchRate;
            if (s.catchCarry >= 1) { s.catchCarry -= 1; const x = resolveEvent(s); r.prajna += x.p || x; r.events++; }
            else s.totals.missed++;
          } else r.eventsDue++;
        }
      } else {
        const rate = offlineEventRate(s);
        if (rate > 0) {
          s.offlineObsCarry += h * rate;
          const n = Math.floor(s.offlineObsCarry);
          if (n > 0) { s.offlineObsCarry -= n; const x = resolveEvent(s, n, false); r.prajna += x; r.events += n; }
        }
      }
      if (opts.autoCommit) commit(s, opts.autoCommit);
      if (opts.autoBuy) botBuy(s);
    }
    r.karma = s.karma - k0;
    return r;
  }
  function exploreStep(s, h, online, r) {
    let m2 = speed(s) * h;
    const dm = dharmaMult(s, online);
    for (let guard = 0; guard < 50 && m2 > 0; guard++) {
      const room = worldSize(s.world) - s.explored;
      if (room <= 0) {
        if (!canEnter(s, s.world + 1)) break;
        const gift = ADD(s, "worldGift");
        if (gift > 0) { const x = resolveEvent(s, gift, false); r.prajna += x; }
        if (s.world === 0 && !s.earthDone) { s.earthDone = true; addLog(s, "Earth fully explored for the first time"); }
        s.world++; s.explored = 0; r.worlds++;
        addLog(s, "Reached " + worldName(s.world));
        continue;
      }
      const d = Math.min(room, m2);
      const g = d * dharmaPerM2(s) * dm;
      s.explored += d; s.dharma += g; s.totals.dharma += g; s.totals.m2 += d;
      karmaFor(s, "m2", d);
      r.m2 += d; r.dharma += g;
      m2 -= d;
    }
  }

  // ---------- simulated player (test tools only) ----------
  function cheapestOf(s, ids) {
    let best = null, bc = Infinity;
    for (const id of ids) { if (!canBuy(s, id)) continue; const c = cost(s, id); if (c < bc) { bc = c; best = id; } }
    return best;
  }
  const idsOf = tree => Object.keys(DEF).filter(id => DEF[id].tree === tree);
  function botBuy(s) { const ids = idsOf("flag"); for (let n = 0; n < 300; n++) { const id = cheapestOf(s, ids); if (!id) break; buy(s, id); } }
  function botSpend(s) {
    for (const t of ["lotus", "wheel", "spine"]) {
      const ids = idsOf(t);
      for (let n = 0; n < 2000; n++) { const id = cheapestOf(s, ids); if (!id) break; buy(s, id); }
    }
  }
  // One whole life: play, go away, come back, then ascend if possible, else reincarnate. Spends, then starts the next life.
  function botLife(s, onlineSec, offlineSec, catchRate) {
    if (s.phase !== "life") { botSpend(s); nextLife(s); }
    const o = { online: true, autoObserve: true, catchRate, autoCommit: "complete", autoBuy: true };
    advance(s, onlineSec, o);
    advance(s, offlineSec, { online: false, autoCommit: "complete" });
    advance(s, 60, o);
    let p, ascended = false;
    if (ascendCheck(s).ok) { p = ascend(s); ascended = true; }
    else p = reincarnate(s);
    botSpend(s); nextLife(s);
    p.ascended = ascended;
    return p;
  }

  // ---------- formatting ----------
  const SUF = ["", "K", "M", "B", "T", "Qa", "Qi", "Sx", "Sp", "Oc", "No", "Dc"];
  function fmt(n, digits) {
    if (!isFinite(n)) return n > 0 ? "∞" : "−∞";
    const neg = n < 0; const a = Math.abs(n);
    let out;
    if (a < 1000) out = a < 10 ? (Math.round(a * 100) / 100).toString() : a < 100 ? (Math.round(a * 10) / 10).toString() : Math.round(a).toString();
    else {
      const e = Math.floor(Math.log10(a) / 3);
      if (e < SUF.length) { const v = a / Math.pow(1000, e); out = v.toFixed(v < 10 ? 2 : v < 100 ? 1 : 0) + SUF[e]; }
      else out = a.toExponential(digits === undefined ? 2 : digits).replace("+", "");
    }
    return (neg ? "−" : "") + out;
  }
  function fmtTime(sec) {
    sec = Math.max(0, Math.floor(sec));
    const d = Math.floor(sec / 86400), h = Math.floor(sec % 86400 / 3600), m = Math.floor(sec % 3600 / 60), x = sec % 60;
    if (d) return d + "d " + h + "h";
    if (h) return h + "h " + m + "m";
    if (m) return m + "m " + x + "s";
    return x + "s";
  }

  return { init, newState, touch, addLog, realmOf, worldName, worldSize, worldMult, totalWorlds, canEnter, blocked,
           def, level, cost, maxed, isOpen, phaseAllows, canBuy, buy, buyMax, affordable, fx, stat, stats,
           speed, dharmaPerM2, dharmaMult, dharmaPerSec, eventInterval, prajnaPerEvent, offlineEventRate, lossMult, fillBoost,
           karmaTerms, karmaRate, chakraInfo, barFull, squareCost, commitCost, commit, resolveEvent,
           preview, nextShaktiAt, reincarnate, nextLife, ascendCheck, ascend, cheapestLotus,
           botSpend, botLife, advance, fmt, fmtTime, STATS };
})();
if (typeof module !== "undefined") module.exports = Rules;
