/* m10-indicatori.js — indicatori e zone supporto/resistenza.
   Copiati SENZA modifiche dal motore collaudato di aioiii (motore_estratto.js / src/motore.js):
   ema, rsi, atr, analyze, srZones, srBreakProb, srAnalyze. Revisione 1: nessun dato dal futuro (0 differenze su 26.340 confronti). */
(function (BS) {
'use strict';
const mean = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0;
function ema(v, p) { const k = 2 / (p + 1), o = new Array(v.length); let e = v[0]; for (let i = 0; i < v.length; i++) { e = i === 0 ? v[0] : v[i] * k + e * (1 - k); o[i] = e; } return o; }
function rsi(v, p) {
  const o = new Array(v.length).fill(50); if (v.length <= p) return o;
  let g = 0, l = 0; for (let i = 1; i <= p; i++) { const d = v[i] - v[i - 1]; if (d >= 0) g += d; else l -= d; }
  g /= p; l /= p; o[p] = l === 0 ? 100 : 100 - 100 / (1 + g / l);
  for (let i = p + 1; i < v.length; i++) { const d = v[i] - v[i - 1]; g = (g * (p - 1) + (d > 0 ? d : 0)) / p; l = (l * (p - 1) + (d < 0 ? -d : 0)) / p; o[i] = l === 0 ? 100 : 100 - 100 / (1 + g / l); }
  return o;
}
function atr(c, p) {
  const o = new Array(c.length).fill(0); if (c.length <= p) return o;
  const tr = c.map((x, i) => i === 0 ? x.h - x.l : Math.max(x.h - x.l, Math.abs(x.h - c[i - 1].c), Math.abs(x.l - c[i - 1].c)));
  let a = mean(tr.slice(1, p + 1)); o[p] = a;
  for (let i = p + 1; i < c.length; i++) { a = (a * (p - 1) + tr[i]) / p; o[i] = a; }
  return o;
}
function analyze(c) {
  const n = c.length; if (n < 60) return null;
  const cl = c.map(x => x.c), hi = c.map(x => x.h), lo = c.map(x => x.l), op = c.map(x => x.o), vo = c.map(x => x.v);
  const e20 = ema(cl, 20), e50 = ema(cl, 50), r = rsi(cl, 14), a = atr(c, 14), i = n - 1;
  const va = mean(vo.slice(i - 20, i));
  if (!(a[i] > 0)) return null;
  return {i, n, cl, hi, lo, op, vo, e20, e50, r, a, close: cl[i], atr: a[i], volRatio: va > 0 ? vo[i] / va : 0, t: c[i].t};
}
const SR_CACHE = new WeakMap();
function srZones(A, lookback) {
  const e = A.i, n = e + 1, hi = A.hi, lo = A.lo, cl = A.cl, vo = A.vo, atr = A.atr;
  lookback = lookback || 200; if (!(atr > 0) || n < 60) return null;
  let cm = SR_CACHE.get(hi); if (!cm) SR_CACHE.set(hi, cm = new Map()); const ck = e + '|' + lookback; if (cm.has(ck)) return cm.get(ck);
  const from = Math.max(4, n - Math.min(n, lookback)), lb = 4, piv = [];
  for (let i = from; i < n - lb; i++) {
    let isH = true, isL = true;
    for (let j = 1; j <= lb && (isH || isL); j++) {
      if (hi[i] <= hi[i - j] || hi[i] <= hi[i + j]) isH = false;
      if (lo[i] >= lo[i - j] || lo[i] >= lo[i + j]) isL = false;
    }
    if (isH) piv.push({i, p: hi[i]}); if (isL) piv.push({i, p: lo[i]});
  }
  piv.sort((a, b) => a.p - b.p);
  const raw = []; let cur = null;
  for (const x of piv) {
    if (cur && x.p - cur.hi <= 0.5 * atr && x.p - cur.lo <= 1.2 * atr) { cur.pts.push(x); cur.hi = x.p; }
    else { cur = {pts: [x], lo: x.p, hi: x.p}; raw.push(cur); }
  }
  const hasVol = vo.slice(Math.max(0, n - 50), n).some(v => v > 0), span = Math.min(n, lookback);
  const zones = raw.map(z => {
    const c = z.pts.reduce((a, x) => a + x.p, 0) / z.pts.length, w = Math.max(0.3 * atr, (z.hi - z.lo) / 2), zlo = c - w, zhi = c + w, z0 = Math.min(...z.pts.map(x => x.i));
    let held = 0, broken = 0, bounceSum = 0, bounceN = 0, lastHeld = -1, volSum = 0, volN = 0, inEp = false, s0 = 0, touches = 0;
    const closeEp = (s, en, x) => {
      if (s < 1) return;
      const prev = cl[s - 1], side = prev > zhi ? 'sup' : prev < zlo ? 'res' : null; if (!side) return; touches++;
      const ok = side === 'sup' ? cl[x] > zhi : cl[x] < zlo;
      if (ok) { held++; lastHeld = en; let ext = c; for (let k = x; k < Math.min(n, x + 9); k++) ext = side === 'sup' ? Math.max(ext, hi[k]) : Math.min(ext, lo[k]); bounceSum += Math.min(3, Math.abs(ext - c) / atr); bounceN++; }
      else broken++;
      if (hasVol) { let base = 0, bn = 0; for (let k = Math.max(0, s - 20); k < s; k++) { base += vo[k]; bn++; } let ev = 0, en2 = 0; for (let k = s; k <= en; k++) { ev += vo[k]; en2++; } if (bn && base > 0 && en2) { volSum += (ev / en2) / (base / bn); volN++; } }
    };
    for (let i = z0; i < n; i++) { const ov = lo[i] <= zhi && hi[i] >= zlo; if (ov && !inEp) { inEp = true; s0 = i; } else if (!ov && inEp) { closeEp(s0, i - 1, i); inEp = false; } }
    const rel = (held + 1) / (held + broken + 2), avgBounce = bounceN ? bounceSum / bounceN : 0, recency = lastHeld >= 0 ? Math.exp(-(n - 1 - lastHeld) / (0.25 * span)) : 0;
    const volScore = volN ? Math.min(1, Math.max(0, (volSum / volN - 0.8) / 1.2)) * 10 : 5;
    let sol = Math.min(held, 6) / 6 * 30 + rel * 30 + Math.min(avgBounce / 2, 1) * 15 + recency * 15 + volScore;
    sol *= 0.35 + 0.65 * held / Math.max(1, held + broken); if (broken > held) sol *= 0.7;
    return {c, lo: zlo, hi: zhi, touches, held, broken, rel, solidity: Math.max(0, Math.min(100, Math.round(sol)))};
  });
  if (cm.size > 600) cm.clear(); cm.set(ck, zones); return zones;
}
/* probabilità di rottura (%): senza ADX/SuperTrend usa EMA20/EMA50 e pendenza EMA50 (≥0,5 ATR in 5 candele ≈ trend forte) */
function srBreakProb(side, z, A, price) {
  const e = A.i, atr = A.atr; let p = Math.min(0.9, Math.max(0.1, 1 - z.rel)), lg = Math.log(p / (1 - p));
  const up = A.e20[e] > A.e50[e], dn = A.e20[e] < A.e50[e], sl = e >= 5 ? Math.abs(A.e50[e] - A.e50[e - 5]) / atr : 0, toward = side === 'sup' ? dn : up;
  if (toward) lg += sl >= 0.5 ? 0.7 : 0.35; else if (up || dn) lg -= 0.3;
  const dist = Math.abs(price - z.c) / atr; if (dist < 0.5) lg += 0.4; else if (dist > 2) lg -= 0.3;
  const o = A.op[e], c = A.cl[e], push = side === 'sup' ? c < o : c > o; if (push && Math.abs(c - o) > 0.6 * atr) lg += 0.4;
  if (z.touches >= 4) lg += Math.min(0.4, (z.touches - 3) * 0.1);
  return Math.round(Math.min(0.95, Math.max(0.05, 1 / (1 + Math.exp(-lg)))) * 100);
}
function srAnalyze(A, price, lookback, minSolid) {
  const zones = srZones(A, lookback); if (!zones) return null; const atr = A.atr; minSolid = minSolid || 55;
  const pool = zones.filter(z => z.touches >= 2 && z.solidity >= minSolid);
  const below = pool.filter(z => z.c <= price).sort((a, b) => b.c - a.c), above = pool.filter(z => z.c > price).sort((a, b) => a.c - b.c);
  const mk = (z, side) => z && Object.assign({}, z, {side, breakProb: srBreakProb(side, z, A, price), distPct: Math.abs(price - z.c) / price * 100, distAtr: (side === 'sup' ? price - z.c : z.c - price) / atr});
  return {atr, price, zones, support: mk(below[0], 'sup'), resistance: mk(above[0], 'res')};
}
/* filtro unico (live, backtest, palestra). on = {arch, sup, res}. Ritorna null se non ci sono zone, altrimenti {block: motivo|null, note}.
   arch/sup: long vicino al supporto, short vicino alla resistenza (≤ maxDist ATR). res: long non attaccato alla resistenza, short non attaccato al supporto (< maxDist/2 ATR). Nessuna zona solida = non blocca. */
BS.ind = {mean, ema, rsi, atr, analyze, srZones, srBreakProb, srAnalyze};
})(globalThis.BS = globalThis.BS || {});
