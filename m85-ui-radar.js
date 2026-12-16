/* m85-ui-radar.js — ▌RADAR come in aioiii Lite (un solo posto per i grafici):
   GUADAGNO: guadagno nel tempo dei bot in simulazione (chiuso + aperto), confronto «se avessi tenuto BTC», cali dal massimo in rosso,
             eventi, proiezione (non è una previsione), cursore al tocco.
   CRYPTO:   candele + volumi, zone S/R (stesso codice dei bot), livelli VECCHI in grigio con l'età, ENT/SL/TP delle posizioni, limite,
             prezzo con il pallino che pulsa, cursore con apertura/massimo/minimo/chiusura.
   Solo lettura: i campioni del guadagno stanno in una memoria separata dell'interfaccia, il motore non viene toccato. */
(function (BS) {
'use strict';
const u = BS.u, h = u.esc, UI = BS.ui, NS = 'http://www.w3.org/2000/svg', CH = 'botsemplice.radar';
const RG = {'1h': 36e5, '6h': 216e5, '24h': 864e5, '7g': 7 * 864e5};
let PTS = null, ultimoCamp = 0;
const RC = {};   // candele del grafico crypto: chiave sym|tf → {t, k, err}
const el = (tag, at, p) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); if (p) p.appendChild(e); return e; };
const totale = b => b.pnl + BS.motore.nonRealizzato(b);

// ---------- campioni del guadagno (1 al minuto; oltre le 24 h uno ogni 10 minuti; 7 giorni) ----------
function carica() { if (PTS) return PTS; try { const o = JSON.parse(localStorage.getItem(CH) || '{}'); PTS = Array.isArray(o.pts) ? o.pts : []; } catch (e) { PTS = []; } return PTS; }
UI.radarCampiona = async function () {
  const A = BS.app, now = A.ctx.ora(); carica();
  if (now - ultimoCamp < 60e3) return; ultimoCamp = now;
  const sim = A.S.bots.filter(b => b.modo === 'sim'); if (!sim.length) return;
  if (!A.prezzi.BTCUSDT) { try { await A.fonte.prezzi(['BTCUSDT']); } catch (e) {} }
  const per = {}; sim.forEach(b => { per[b.id] = +totale(b).toFixed(4); });
  PTS.push([now, +sim.reduce((a, b) => a + totale(b), 0).toFixed(4), A.prezzi.BTCUSDT || null, per, sim.reduce((a, b) => a + b.soldi.budget, 0)]);
  const t24 = now - 864e5, t7 = now - 7 * 864e5, out = []; let ult10 = 0;
  for (const p of PTS) { if (p[0] < t7) continue; if (p[0] < t24) { if (p[0] - ult10 < 600e3) continue; ult10 = p[0]; p[3] = null; } out.push(p); }
  PTS = out; try { localStorage.setItem(CH, JSON.stringify({v: 1, pts: PTS})); } catch (e) {}
};

// ---------- HTML della sezione ----------
UI.radarSezione = function () {
  const V = UI.V.radar;
  const cont = () => '<div class="bs-cs"><button class="bs-c' + (V.tab === 'g' ? ' on' : '') + '" data-az="rdTab" data-v="g">GUADAGNO</button><button class="bs-c' + (V.tab === 'c' ? ' on' : '') + '" data-az="rdTab" data-v="c">CRYPTO</button></div>' + (V.tab === 'g' ? guadagnoHtml() : cryptoHtml());
  return '<div id="radarpan">' + UI.sez('radar', '▌RADAR', '', cont, false, 'bs-hhsez') + '</div>';
};
UI.dopo.push(() => { if (UI.V.pag !== 'strategie' || !UI.aperta('radar', false)) return; if (UI.V.radar.tab === 'g') disegnaG(); else disegnaC(); });

// ================= GUADAGNO =================
function serie() {
  const V = UI.V.radar, A = BS.app, now = A.ctx.ora(), t0 = now - RG[V.r], P = carica().filter(p => p[0] >= t0);
  return P.map(p => ({t: p[0], v: V.bot ? (p[3] && p[3][V.bot] != null ? p[3][V.bot] : null) : p[1], btc: p[2], cap: p[4]})).filter(p => p.v != null);
}
function guadagnoHtml() {
  const V = UI.V.radar, S = BS.app.S, s = serie(), last = s.length ? s[s.length - 1].v : null;
  let pk = -Infinity, dd = 0; s.forEach(p => { pk = Math.max(pk, p.v); dd = Math.max(dd, pk - p.v); });
  const b0 = s.find(p => p.btc), bl = s.slice().reverse().find(p => p.btc), btc = b0 && bl && !V.bot ? bl.cap * (bl.btc / b0.btc - 1) : null;
  return '<div class="bs-cs">' + Object.keys(RG).map(r => '<button class="bs-c' + (V.r === r ? ' on' : '') + '" data-az="rdR" data-v="' + r + '">' + r + '</button>').join('') + '<span style="flex:1"></span>' + UI.qm('Guadagno nel tempo dei bot in SIMULAZIONE (chiuso + aperto), con il confronto «e se avessi solo tenuto BTC?» con lo stesso capitale (linea gialla). Le zone rosse sono i cali dal massimo; i segni in basso sono eventi: ▲ bot acceso, ■ bot spento, ✕ uscita in perdita, ↻ app riaperta. Tocca o trascina sul grafico per vedere i valori. PROIEZIONE (non è una previsione): estende la linea con un ventaglio calcolato su andamento e variabilità recenti; compare solo con almeno 2 ore di dati. LIMITI: un punto al minuto e solo con l\'app aperta; il dettaglio di un singolo bot vale per le ultime 24 ore.') + '</div>' +
    '<div class="bs-cs"><button class="bs-c' + (!V.bot ? ' on' : '') + '" data-az="rdBot" data-v="">TUTTI</button>' + S.bots.map(b => '<button class="bs-c' + (String(V.bot) === String(b.id) ? ' on' : '') + '" data-az="rdBot" data-v="' + b.id + '">' + h(b.nome) + '</button>').join('') + '</div>' +
    '<div class="bs-kp"><div>GUADAGNO<b class="' + (last < 0 ? 'neg' : '') + '">' + (last == null ? '—' : UI.n(last)) + '</b></div><div>MAX CALO<b class="neg">' + (s.length ? dd.toFixed(2) : '—') + '</b></div>' +
    '<div>BTC (tenuto)<b class="' + (btc == null ? '' : btc < 0 ? 'neg' : 'a') + '">' + (btc == null ? '—' : UI.n(btc)) + '</b></div><div>BOT<b>' + S.bots.filter(b => b.acceso).length + '/' + S.bots.length + '</b></div></div>' +
    (s.length < 2 ? '<div class="bs-vuoto">il grafico si riempie da solo mentre l\'app è aperta (un punto al minuto)</div>' : '<div class="bs-rdw" id="rdgw"><svg id="rdgs" xmlns="' + NS + '" role="img" aria-label="Grafico del guadagno nel tempo"></svg><div class="bs-rdt bs-nascosto" id="rdgt"></div></div>') +
    UI.ck('PROIEZIONE (non è una previsione)', 'v:radar.proj', !!V.proj);
}
let GEOg = null;
function disegnaG() {
  const svg = document.getElementById('rdgs'); if (!svg) return; const s = serie(); if (s.length < 2) return;
  const V = UI.V.radar, A = BS.app, W = document.getElementById('rdgw').clientWidth || 360, H = 220, L = 34, R = 50, T = 10, B = 26, now = A.ctx.ora();
  svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.setAttribute('height', H); svg.innerHTML = '';
  const t0 = s[0].t, b0 = s.find(p => p.btc), proj = V.proj && s[s.length - 1].t - t0 >= 2 * 36e5;
  let t1 = s[s.length - 1].t; const tEnd = proj ? t1 + (t1 - t0) * 0.25 : t1;
  const btcV = p => b0 && p.btc && !V.bot ? p.cap * (p.btc / b0.btc - 1) : null;
  let vals = s.map(p => p.v).concat(s.map(btcV).filter(x => x != null), [0]);
  let pj = null;
  if (proj) {   // regressione sulle ultime 2 ore + deviazione dei residui
    const R2 = s.filter(p => p.t >= t1 - 2 * 36e5), n = R2.length, mx = R2.reduce((a, p) => a + p.t, 0) / n, my = R2.reduce((a, p) => a + p.v, 0) / n;
    const sl = R2.reduce((a, p) => a + (p.t - mx) * (p.v - my), 0) / (R2.reduce((a, p) => a + (p.t - mx) ** 2, 0) || 1), sd = Math.sqrt(R2.reduce((a, p) => a + (p.v - (my + sl * (p.t - mx))) ** 2, 0) / Math.max(1, n - 2));
    const base = s[s.length - 1].v; pj = [0, 0.25, 0.5, 0.75, 1].map(f => { const t = t1 + (tEnd - t1) * f, m = base + sl * (t - t1), w = sd * Math.sqrt(1 + f * 4); return {t, m, a: m + w, b: m - w}; });
    pj.forEach(q => vals.push(q.a, q.b));
  }
  let mn = Math.min(...vals), mx = Math.max(...vals); const pd = (mx - mn || 1) * 0.1; mn -= pd; mx += pd;
  const X = t => L + (t - t0) / (tEnd - t0 || 1) * (W - L - R), Y = v => T + (mx - v) / (mx - mn) * (H - T - B);
  GEOg = {X, Y, s, t0, tEnd, W, L, R};
  for (let i = 0; i <= 4; i++) { const v = mn + (mx - mn) * i / 4; el('line', {x1: L, x2: W - R, y1: Y(v), y2: Y(v), class: 'rdgr'}, svg); el('text', {x: 2, y: Y(v) + 3, class: 'rdl'}, svg).textContent = v.toFixed(Math.abs(mx - mn) < 5 ? 2 : 1); }
  el('line', {x1: L, x2: W - R, y1: Y(0), y2: Y(0), stroke: '#124632', 'stroke-width': 1}, svg);
  const df = el('defs', {}, svg), gr = el('linearGradient', {id: 'rdga', x1: 0, y1: 0, x2: 0, y2: 1}, df);
  el('stop', {offset: '0', 'stop-color': '#19ff8c', 'stop-opacity': '.35'}, gr); el('stop', {offset: '1', 'stop-color': '#19ff8c', 'stop-opacity': '0'}, gr);
  // cali dal massimo (zone rosse)
  let pk = -Infinity; const sup = [], inf = [];
  s.forEach(p => { pk = Math.max(pk, p.v); sup.push(X(p.t) + ',' + Y(pk)); inf.push(X(p.t) + ',' + Y(p.v)); });
  el('polygon', {points: sup.concat(inf.reverse()).join(' '), class: 'rdcalo'}, svg);
  const pts = s.map(p => X(p.t).toFixed(1) + ',' + Y(p.v).toFixed(1));
  el('polygon', {points: pts.join(' ') + ' ' + X(t1).toFixed(1) + ',' + Y(mn) + ' ' + X(t0) + ',' + Y(mn), fill: 'url(#rdga)'}, svg);
  const bt = s.map(p => { const v = btcV(p); return v == null ? null : X(p.t).toFixed(1) + ',' + Y(v).toFixed(1); }).filter(Boolean);
  if (bt.length > 1) el('polyline', {points: bt.join(' '), class: 'rdbtc'}, svg);
  if (pj) el('polygon', {points: pj.map(q => X(q.t) + ',' + Y(q.a)).concat(pj.slice().reverse().map(q => X(q.t) + ',' + Y(q.b))).join(' '), class: 'rdpj'}, svg);
  el('polyline', {points: pts.join(' '), class: 'rdln'}, svg);
  // eventi dal registro
  const EV = [[/▶️ bot acceso|creato e acceso/, '▲'], [/⏸ bot spento/, '■'], [/🔴 venduto/, '✕'], [/⏯️ app riaperta/, '↻']];
  A.S.log.filter(l => l.t >= t0 && l.t <= t1 && (!V.bot || l.bot === +V.bot || /⏯️/.test(l.testo))).forEach(l => {
    const e = EV.find(x => x[0].test(l.testo)); if (!e) return;
    el('line', {x1: X(l.t), x2: X(l.t), y1: T, y2: H - B, class: 'rdev'}, svg);
    el('text', {x: X(l.t) - 3, y: H - B + 9, class: 'rdl', fill: e[1] === '✕' ? '#ff4d5e' : '#ffc531'}, svg).textContent = e[1];
  });
  const lp = s[s.length - 1]; el('circle', {cx: X(lp.t), cy: Y(lp.v), r: 4, class: 'rdpu'}, svg); el('circle', {cx: X(lp.t), cy: Y(lp.v), r: 3, fill: '#eafff2'}, svg);
  el('text', {x: Math.min(W - 48, X(lp.t) + 6), y: Y(lp.v) - 6, fill: lp.v >= 0 ? '#19ff8c' : '#ff4d5e', 'font-size': 10, 'font-weight': 700}, svg).textContent = UI.n(lp.v);
  for (let i = 0; i <= 3; i++) { const t = t0 + (t1 - t0) * i / 3; el('text', {x: Math.max(L, X(t) - 14), y: H - 4, class: 'rdl'}, svg).textContent = RG[V.r] > 864e5 ? u.dataOra(t).slice(0, 5) : u.ora(t); }
  tocco(svg, 'rdgw', 'rdgt', x => {
    const G = GEOg; let best = G.s[0]; G.s.forEach(p => { if (Math.abs(G.X(p.t) - x) < Math.abs(G.X(best.t) - x)) best = p; });
    return {x: G.X(best.t), html: u.dataOra(best.t) + '<br>guadagno <b class="' + (best.v >= 0 ? 'up' : 'dn') + '">' + UI.n(best.v) + '</b>' + (btcV(best) != null ? '<br>BTC tenuto ' + UI.n(btcV(best)) : '')};
  });
}

// ================= CRYPTO =================
function simboli() {
  const S = BS.app.S, m = new Map();
  S.bots.forEach(b => { b.universo.lista.forEach(x => { if (!m.has(x.sym)) m.set(x.sym, {sym: x.sym, nome: x.nome, pos: 0, lim: 0}); }); b.posizioni.forEach(p => { const o = m.get(p.sym) || {sym: p.sym, nome: p.nome, pos: 0, lim: 0}; o.pos++; m.set(p.sym, o); }); b.ordini.forEach(o2 => { const o = m.get(o2.sym) || {sym: o2.sym, nome: o2.nome, pos: 0, lim: 0}; o.lim++; m.set(o2.sym, o); }); });
  if (!m.size) BS.UNIVERSI.eco.lista.forEach(x => m.set(x.sym, {sym: x.sym, nome: x.nome, pos: 0, lim: 0}));
  return Array.from(m.values()).sort((a, b) => (b.pos - a.pos) || (b.lim - a.lim));
}
function dati(sym, tf) {
  const k = sym + '|' + tf, c = RC[k], now = Date.now();
  if (c && (c.k || c.err) && now - c.t < 15e3) return c;
  if (!c || !c.carico) {
    RC[k] = Object.assign(c || {}, {carico: true});
    BS.app.fonte.candele(sym, tf, 620).then(K => { RC[k] = {t: Date.now(), k: K}; }, e => { RC[k] = {t: Date.now(), err: String(e && e.message || e)}; })
      .then(() => { if (UI.V.pag === 'strategie' && UI.V.radar.tab === 'c' && UI.V.radar.sym === sym) UI.aggiorna(); });
  }
  return c && (c.k || c.err) ? c : null;
}
// supporti/resistenze come nell'originale: 3 sotto e 3 sopra (ultime 200 candele) + fino a 2 livelli VECCHI per lato (500 candele, grigi con l'età)
function livelli(K, px) {
  const A = BS.ind.analyze(K); if (!A) return {sr: [], A: null};
  const z = BS.ind.srAnalyze(A, px, 200, 40); if (!z) return {sr: [], A};
  const ok = q => q.touches >= 2 && q.solidity >= 40, pool = z.zones.filter(ok);
  const eta = q => { for (let i = K.length - 1; i >= 0; i--) if (K[i].l <= q.hi && K[i].h >= q.lo) return Date.now() - K[i].ct; return null; };
  const mk = (q, side, vec) => Object.assign({c: q.c, lo: q.lo, hi: q.hi, sol: q.solidity, side}, vec ? {vecchio: true, eta: eta(q)} : {});
  let sr = pool.filter(q => q.c <= px).sort((a, b) => b.c - a.c).slice(0, 3).map(q => mk(q, 'sup')).concat(pool.filter(q => q.c > px).sort((a, b) => a.c - b.c).slice(0, 3).map(q => mk(q, 'res')));
  if (K.length > 210) {
    const lun = BS.ind.srZones(Object.assign({}, A, {i: A.cl.length - 1}), 500) || [];
    const vec = lun.filter(q => ok(q) && !pool.some(r => q.c >= r.lo && q.c <= r.hi) && !sr.some(r => Math.abs(r.c - q.c) <= A.atr * 0.5));
    sr = sr.concat(vec.filter(q => q.c <= px).sort((a, b) => b.c - a.c).slice(0, 2).map(q => mk(q, 'sup', true)), vec.filter(q => q.c > px).sort((a, b) => a.c - b.c).slice(0, 2).map(q => mk(q, 'res', true)));
  }
  return {sr, A};
}
const etaTxt = ms => { if (ms == null) return 'oltre la storia'; const g = ms / 864e5; return g < 2 ? Math.round(g * 24) + ' ore fa' : g < 60 ? Math.round(g) + ' giorni fa' : Math.round(g / 30) + ' mesi fa'; };
function corse(sym) {
  const out = []; BS.app.S.bots.forEach(b => { b.posizioni.filter(p => p.sym === sym).forEach(p => out.push({b, p})); b.ordini.filter(o => o.sym === sym).forEach(o => out.push({b, o})); });
  return out;
}
function cryptoHtml() {
  const V = UI.V.radar, L = simboli(); if (!L.some(x => x.sym === V.sym)) V.sym = L[0].sym;
  const d = dati(V.sym, V.tf), K = d && d.k ? d.k : null, px = BS.app.prezzi[V.sym] || (K && K.length ? K[K.length - 1].c : null);
  let v24 = null; if (K && K.length && px) { const t = K[K.length - 1].ct - 864e5, k0 = K.find(k => k.ct >= t); if (k0 && BS.TF[V.tf] < 864e5) v24 = (px / k0.o - 1) * 100; else if (K.length > 1) v24 = (px / K[K.length - 2].c - 1) * 100; }
  const R = corse(V.sym);
  return '<div class="bs-cs">' + L.map(x => '<button class="bs-c' + (x.sym === V.sym ? ' on' : '') + '" data-az="rdSym" data-v="' + h(x.sym) + '"><i class="bs-cd' + (x.pos ? ' pos' : x.lim ? ' lim' : '') + '"></i>' + (String(x.sym).startsWith('sol:') ? '◎ ' : '') + h(x.nome) + '</button>').join('') + '</div>' +
    '<div class="bs-px"><b>' + h(u.nome(V.sym)) + ' ' + (px ? u.prezzo(px) : '—') + '</b>' + (v24 == null ? '' : '<span class="' + (v24 >= 0 ? 'up' : 'dn') + '">' + u.pct(v24) + ' 24h</span>') + '<span style="flex:1"></span>' + UI.qm('Grafico a candele della crypto scelta. Fasce verdi = supporti, rosse = resistenze, con la solidità (0-100); in grigio i livelli VECCHI trovati più indietro nella storia, con la loro età. Con LIVELLI BOT vedi ingresso (ENT), stop (SL), obiettivo (TP) e ordini limite (LIM) dei tuoi bot. Le zone sono calcolate con lo stesso codice dei bot. Pallino verde = posizione aperta, arancio = ordine limite.') + '</div>' +
    '<div class="bs-cs">' + BS.TF_ELENCO.map(t => '<button class="bs-c' + (V.tf === t ? ' on' : '') + '" data-az="rdTf" data-v="' + t + '">' + t + '</button>').join('') + '</div>' +
    '<div class="bs-cs"><button class="bs-c' + (V.sr ? ' on' : '') + '" data-az="rdTg" data-v="sr">SUPPORTI/RESIST.</button><button class="bs-c' + (V.lv ? ' on' : '') + '" data-az="rdTg" data-v="lv">LIVELLI BOT</button><span style="flex:1"></span>' +
    '<button class="bs-c" data-az="rdZoom" data-v="1">−</button><button class="bs-c" data-az="rdZoom" data-v="-1">＋</button></div>' +
    (!d ? '<div class="bs-vuoto">carico le candele…</div>' : d.err ? '<div class="bs-gialla"><span>Nessun grafico: ' + h(d.err) + '</span></div>' :
      '<div class="bs-rdw" id="rdcw"><svg id="rdcs" xmlns="' + NS + '" role="img" aria-label="Grafico a candele"></svg><div class="bs-rdt bs-nascosto" id="rdct"></div></div>') +
    R.map(({b, p, o}) => p ? '<div class="bs-rcr"><b>' + h(b.nome) + '</b> · LONG · entrata <b>' + u.prezzo(p.entry) + '</b> · SL <span class="dn">' + u.prezzo(p.stop) + ' ' + u.pct((p.stop / p.entry - 1) * 100) + '</span> · TP <span class="up">' + u.prezzo(p.obiettivo) + ' ' + u.pct((p.obiettivo / p.entry - 1) * 100) + '</span> · ora <span class="' + ((p.ultimo || p.entry) >= p.entry ? 'up' : 'dn') + '">' + u.pct(((p.ultimo || p.entry) / p.entry - 1) * 100) + '</span></div>'
      : '<div class="bs-rcr"><b>' + h(b.nome) + '</b> · ordine limite a <b>' + u.prezzo(o.livello) + '</b>' + (o.toccato ? ' · toccato' : '') + ' · scade ' + u.dataOra(o.scade) + '</div>').join('');
}
let GEOc = null;
function disegnaC() {
  const svg = document.getElementById('rdcs'); if (!svg) return;
  const V = UI.V.radar, d = RC[V.sym + '|' + V.tf]; if (!d || !d.k || !d.k.length) return;
  const Kall = d.k, px = BS.app.prezzi[V.sym] || Kall[Kall.length - 1].c, W = document.getElementById('rdcw').clientWidth || 360, H = 300, L = 4, R = 66, T = 8, B = 20, VB = 34;
  const y0 = T, y1 = H - B - VB - 4, v0 = y1 + 4, v1 = H - B; svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.setAttribute('height', H); svg.innerHTML = '';
  const K = Kall.slice(-V.n), N = K.length, x0 = L, x1 = W - R, cw = (x1 - x0) / N, bw = Math.max(1, cw * 0.66);
  const lo = Math.min(...K.map(c => c.l)), hi = Math.max(...K.map(c => c.h)), rg = hi - lo || hi * 0.01;
  const {sr} = V.sr ? livelli(Kall, px) : {sr: []}, Z = sr.filter(q => q.c > lo - rg * 0.6 && q.c < hi + rg * 0.6);
  const R2 = V.lv ? corse(V.sym) : [], ext = [];
  R2.forEach(({p, o}) => { if (p) ext.push(p.entry, p.stop, p.obiettivo); else ext.push(o.livello); });
  const all = [lo, hi, px].concat(ext); Z.forEach(q => all.push(q.lo, q.hi));
  let mn = Math.min(...all), mx = Math.max(...all); const pd = (mx - mn || 1) * 0.06; mn -= pd; mx += pd;
  const Y = v => y1 - (v - mn) / (mx - mn) * (y1 - y0), X = i => x0 + i * cw + cw / 2;
  GEOc = {X, Y, cw, x0, N, K};
  for (let i = 0; i <= 4; i++) { const v = mn + (mx - mn) * i / 4, y = Y(v); el('line', {x1: x0, x2: W - R + 4, y1: y, y2: y, class: 'rdgr'}, svg); el('text', {x: W - R + 6, y: y + 3, class: 'rdl'}, svg).textContent = u.prezzo(v); }
  const lab = (y, t, cls) => { el('text', {x: x0 + 2, y: y - 3, class: cls, 'font-size': 8.5}, svg).textContent = t; };
  Z.forEach(q => {
    const res = q.side === 'res', vo = !!q.vecchio;
    el('rect', {x: x0, y: Y(q.hi), width: x1 - x0, height: Math.max(2, Y(q.lo) - Y(q.hi)), class: vo ? 'rco1' : res ? 'rcr1' : 'rcs1'}, svg);
    el('line', {x1: x0, x2: x1, y1: Y(q.c), y2: Y(q.c), class: vo ? 'rco2' : res ? 'rcr2' : 'rcs2'}, svg);
    lab(Y(q.c), (res ? 'R ' : 'S ') + u.prezzo(q.c) + ' · ' + q.sol + (vo ? ' · ' + etaTxt(q.eta) : ''), vo ? 'rco2t' : res ? 'rcr2t' : 'rcs2t');
  });
  R2.forEach(({p, o}) => {
    if (p) {
      el('rect', {x: x0, y: Math.min(Y(p.obiettivo), Y(p.entry)), width: x1 - x0, height: Math.abs(Y(p.entry) - Y(p.obiettivo)), fill: '#19ff8c', 'fill-opacity': .08}, svg);
      [[p.obiettivo, 'TP', 'rctp', '#19ff8c'], [p.entry, 'ENT', 'rcen', '#19e6ff'], [p.stop, 'SL', 'rcsl', '#ff4d5e']].forEach(([v, t, c, col]) => {
        el('line', {x1: x0, x2: x1, y1: Y(v), y2: Y(v), stroke: col, 'stroke-width': 1.3}, svg); lab(Y(v), t + ' ' + u.prezzo(v) + (t !== 'ENT' ? ' ' + u.pct((v / p.entry - 1) * 100) : ''), c);
      });
    } else { el('line', {x1: x0, x2: x1, y1: Y(o.livello), y2: Y(o.livello), stroke: '#ff9f1c', 'stroke-width': 1.2, 'stroke-dasharray': '4 3'}, svg); lab(Y(o.livello), 'LIM ' + u.prezzo(o.livello), 'rclim'); }
  });
  const vmax = Math.max(...K.map(c => c.v)) || 1;
  K.forEach((c, i) => {
    const col = c.c >= c.o ? '#3fb950' : '#f85149', x = X(i);
    el('line', {x1: x, x2: x, y1: Y(c.h), y2: Y(c.l), stroke: col, 'stroke-width': .8}, svg);
    el('rect', {x: x - bw / 2, y: Y(Math.max(c.o, c.c)), width: bw, height: Math.max(.8, Math.abs(Y(c.o) - Y(c.c))), fill: col}, svg);
    const vh = c.v / vmax * (v1 - v0); el('rect', {x: x - bw / 2, y: v1 - vh, width: bw, height: vh, fill: col, 'fill-opacity': .45}, svg);
  });
  const py = Y(px);
  el('line', {x1: x0, x2: x1, y1: py, y2: py, stroke: '#eafff2', 'stroke-opacity': .6, 'stroke-dasharray': '1 2'}, svg);
  el('circle', {cx: X(N - 1), cy: py, r: 3.5, class: 'rdpu'}, svg); el('circle', {cx: X(N - 1), cy: py, r: 2.5, fill: '#eafff2'}, svg);
  el('rect', {x: W - R + 2, y: py - 7, width: R - 4, height: 14, rx: 2, fill: '#d3f5e3'}, svg);
  el('text', {x: W - R + 5, y: py + 3, fill: '#03130b', 'font-size': 9, 'font-weight': 700}, svg).textContent = u.prezzo(px);
  for (let q = 0; q <= 3; q++) { const ii = Math.round((N - 1) * q / 3); el('text', {x: Math.min(W - R - 26, Math.max(x0, X(ii) - 14)), y: H - 6, class: 'rdl'}, svg).textContent = BS.TF[V.tf] >= 864e5 ? u.dataOra(K[ii].t).slice(0, 5) : u.ora(K[ii].t); }
  tocco(svg, 'rdcw', 'rdct', x => {
    const G = GEOc, i = Math.max(0, Math.min(G.N - 1, Math.floor((x - G.x0) / G.cw))), c = G.K[i], ch = (c.c / c.o - 1) * 100;
    return {x: G.X(i), html: u.dataOra(c.t) + '<br>A ' + u.prezzo(c.o) + ' · M ' + u.prezzo(c.h) + '<br>m ' + u.prezzo(c.l) + ' · C <b>' + u.prezzo(c.c) + '</b> <span class="' + (ch >= 0 ? 'up' : 'dn') + '">' + u.pct(ch) + '</span>'};
  });
}
// cursore al tocco (uguale per i due grafici); durante il tocco l'app non ridisegna
function tocco(svg, idW, idT, calc) {
  const box = document.getElementById(idW), tp = document.getElementById(idT);
  const pos = e => e.clientX - svg.getBoundingClientRect().left;
  const mostra = e => {
    const r = calc(pos(e) * (svg.viewBox.baseVal.width / svg.getBoundingClientRect().width)); svg.querySelectorAll('.rdcur').forEach(n => n.remove());
    el('line', {x1: r.x, x2: r.x, y1: 8, y2: svg.viewBox.baseVal.height - 20, class: 'rdcur'}, svg);
    tp.innerHTML = r.html; tp.classList.remove('bs-nascosto'); tp.style.left = Math.max(4, Math.min(box.clientWidth - 160, pos(e) - 60)) + 'px';
  };
  svg.onpointerdown = e => { UI.tocco = true; mostra(e); };
  svg.onpointermove = e => { if (UI.tocco) mostra(e); };
  svg.onpointerup = svg.onpointerleave = svg.onpointercancel = () => { UI.tocco = false; tp.classList.add('bs-nascosto'); svg.querySelectorAll('.rdcur').forEach(n => n.remove()); };
}

Object.assign(UI.azioni, {
  rdTab: el2 => { UI.V.radar.tab = el2.dataset.v; UI.salvaUI(); UI.render(); },
  rdR: el2 => { UI.V.radar.r = el2.dataset.v; UI.salvaUI(); UI.render(); },
  rdBot: el2 => { UI.V.radar.bot = el2.dataset.v; UI.salvaUI(); UI.render(); },
  rdSym: el2 => { UI.V.radar.sym = el2.dataset.v; UI.salvaUI(); UI.render(); },
  rdTf: el2 => { UI.V.radar.tf = el2.dataset.v; UI.salvaUI(); UI.render(); },
  rdTg: el2 => { const k = el2.dataset.v; UI.V.radar[k] = UI.V.radar[k] ? 0 : 1; UI.salvaUI(); UI.render(); },
  rdZoom: el2 => { const O = [40, 80, 120], i = Math.max(0, Math.min(2, O.indexOf(UI.V.radar.n) + +el2.dataset.v)); UI.V.radar.n = O[i] || 80; UI.salvaUI(); UI.render(); },
  apriGrafico: el2 => {
    Object.assign(UI.V.radar, {tab: 'c', sym: el2.dataset.sym}); UI.V.aperte.radar = true; UI.V.pag = 'strategie'; UI.salvaUI(); UI.render();   // il RADAR ora sta in STRATEGIE
    setTimeout(() => { const p = document.getElementById('radarpan'); if (p) p.scrollIntoView({behavior: 'smooth'}); }, 60);
  }
});
})(globalThis.BS = globalThis.BS || {});
