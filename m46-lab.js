/* m46-lab.js — LAB SNELLO: prova strategie × crypto × timeframe sul passato e dà un giudizio SEVERO.
   - stesse regole del bot (BS.prova.provaRapida): segnale su candela chiusa, ingresso dopo, limite onesto, stop prima dell'obiettivo, costi;
   - il passato si divide per TEMPO: STUDIO (primo 70%) e VERIFICA (ultimo 30%, mai usato per scegliere);
   - correzione per il numero di prove (Bonferroni): con m combinazioni la soglia sale (es. m=50 → t ≥ 3,09);
   - «probabilità che sia fortuna» = min(1, m × p) con p = probabilità di un t così alto per caso;
   - CANDIDATA = studio positivo + verifica significativa. CONFERMATA = candidata + operazioni DAL VIVO in simulazione
     (dopo il giudizio) anch'esse significative (≥15 operazioni, t ≥ 1,645). Solo le CONFERMATE aprono il REALE.
   Storia: fino a 5000 candele per combinazione (più pagine), perché con 1000 le strategie fanno troppe poche operazioni.
   Limite dichiarato: le crypto sono quelle che esistono oggi (chi è sparito non c'è: possibile ottimismo). */
(function (BS) {
'use strict';
const u = BS.u;
BS.LAB_SOGLIE = {minStudio: 20, minVerifica: 15, alfa: 0.05, minVivo: 15, tVivo: 1.645, studioPct: 70};

const Phi = z => { const t = 1 / (1 + 0.2316419 * Math.abs(z)), d = 0.3989423 * Math.exp(-z * z / 2), p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - p : p; };
function invPhi(p) {   // inversa della normale (Acklam), abbastanza precisa per le soglie
  const a = [-39.6968302866538, 220.946098424521, -275.928510446969, 138.357751867269, -30.6647980661472, 2.50662827745924], b = [-54.4760987982241, 161.585836858041, -155.698979859887, 66.8013118877197, -13.2806815528857],
    c = [-0.00778489400243029, -0.322396458041136, -2.40075827716184, -2.54973253934373, 4.37466414146497, 2.93816398269878], d = [0.00778469570904146, 0.32246712907004, 2.445134137143, 3.75440866190742];
  const q = p < 0.02425 ? Math.sqrt(-2 * Math.log(p)) : p > 1 - 0.02425 ? Math.sqrt(-2 * Math.log(1 - p)) : null;
  if (q != null) { const x = (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); return p < 0.5 ? x : -x; }
  const r = p - 0.5, s = r * r; return (((((a[0] * s + a[1]) * s + a[2]) * s + a[3]) * s + a[4]) * s + a[5]) * r / (((((b[0] * s + b[1]) * s + b[2]) * s + b[3]) * s + b[4]) * s + 1);
}
function stat(a) {
  const n = a.length; if (!n) return {n: 0, mean: 0, sd: 0, t: 0};
  const m = a.reduce((x, y) => x + y, 0) / n, sd = n > 1 ? Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / (n - 1)) : 0;
  return {n, mean: m, sd, t: sd > 0 ? m / (sd / Math.sqrt(n)) : (m > 0 ? 99 : 0)};
}
// giudizio di una combinazione (studio + verifica), con m = numero di combinazioni provate
function giudica(studio, verifica, m, S0) {
  const K = Object.assign({}, BS.LAB_SOGLIE, S0 || {}), s = stat(studio), v = stat(verifica), mm = Math.max(1, m || 1);
  const zCrit = invPhi(1 - K.alfa / mm), pF = Math.min(1, mm * (1 - Phi(v.t)));
  let label;
  if (s.n < K.minStudio || v.n < K.minVerifica) label = 'pochi dati';
  else if (s.mean <= 0) label = 'scartata';
  else if (v.t >= zCrit) label = 'candidata';
  else if (v.mean > 0) label = 'debole';
  else label = 'scartata';
  return {label, nS: s.n, mS: s.mean, nV: v.n, mV: v.mean, tV: v.t, zCrit, pFortuna: pF};
}
// operazioni DAL VIVO (simulazione) dopo il giudizio: possono promuovere a CONFERMATA o retrocedere a DEBOLE.
// Riga di gruppo (sym '*'): contano le operazioni di quella strategia e timeframe su QUALSIASI crypto.
function dalVivo(S, r) {
  const K = BS.LAB_SOGLIE, a = (S.diario || []).filter(x => x.s === r.strat && x.tf === r.tf && (r.sym === '*' || x.sym === r.sym) && x.t > (r.tCand || Infinity)).map(x => x.pnlPct), st = stat(a);
  r.nVivo = st.n; r.mVivo = st.mean;
  if (r.base === 'candidata' && st.n >= K.minVivo) r.label = st.t >= K.tVivo ? 'confermata' : 'debole';
  else r.label = r.base;
  return r;
}
function aggiornaDalVivo(S) { if (S.lab && S.lab.righe) S.lab.righe.forEach(r => dalVivo(S, r)); }
function confermata(S, strat, tf, sym) { return !!(S.lab && S.lab.righe && S.lab.righe.some(r => r.strat === strat && r.tf === tf && (r.sym === '*' || r.sym === sym) && r.label === 'confermata')); }
function migliore(S, strat) {   // etichetta migliore di una strategia (per la pagina STRATEGIE)
  const ord = ['confermata', 'candidata', 'debole', 'scartata', 'pochi dati'], R = (S.lab && S.lab.righe || []).filter(r => r.strat === strat);
  if (!R.length) return null; return R.map(r => r.label).sort((a, b) => ord.indexOf(a) - ord.indexOf(b))[0];
}
// HOLM (stessa protezione di Bonferroni contro la fortuna, ma meno severo senza motivo):
// p in ordine crescente; la k-esima passa se p ≤ alfa/(m−k) e sono passate tutte quelle prima.
function holm(p, alfa) {
  const m = p.length, idx = p.map((v, i) => i).sort((a, b) => p[a] - p[b]), passa = new Array(m).fill(false), soglia = new Array(m), adj = new Array(m);
  let ok = true, mx = 0;
  idx.forEach((i, k) => { soglia[i] = alfa / (m - k); mx = Math.max(mx, Math.min(1, (m - k) * p[i])); adj[i] = mx; if (ok && p[i] <= soglia[i]) passa[i] = true; else ok = false; });
  return {passa, soglia, adj};
}
// GIRO COMPLETO DEL LAB. Una prova = una strategia su un timeframe, con le operazioni di TUTTE le crypto insieme
// (studio = primo 70% di ogni storia, verifica = ultimo 30%). Poche prove con tante operazioni = vede meglio un vantaggio vero,
// e una strategia che funziona su tante crypto è più credibile. Per ogni prova si mostrano anche le crypto migliori (solo informazione).
const STORIA = new Map();   // candele del Lab già scaricate (non si riscaricano a ogni prova)
async function storiaDi(fonte, sym, tf) {
  const kk = sym + '|' + tf, m0 = STORIA.get(kk);
  if (m0 && Date.now() - m0.t < 30 * 60e3) return m0.K;
  let K, err = null;
  for (let prova = 0; prova < 2 && !K; prova++) {   // una seconda prova dopo 3 s: un errore di rete non deve far sparire una crypto dal giudizio
    if (prova) await u.dorme(3000);
    try { K = fonte.storia ? await fonte.storia(sym, tf, 5000) : await fonte.candele(sym, tf, 1000); STORIA.set(kk, {t: Date.now(), K}); }
    catch (e) { if (/troppe richieste|429|418/.test(e.message)) throw new Error(e.message + ' · il Lab si ferma per non farti bloccare'); err = e; }
  }
  if (!K) return {fallito: true, errore: err && err.message};
  if (!String(sym).startsWith('sol:')) await u.dorme(300);
  return K;
}
async function esegui({S, fonte, strategie, simboli, tfs, ordine, ora, onProg}) {
  const K0 = BS.LAB_SOGLIE, gruppi = []; strategie.forEach(st => { const T = (BS.strategie.ELENCO[st] || {}).tfs;   // strategie con timeframe propri (Rimbalzo lungo: solo 1d)
    const L = T ? (tfs.filter(tf => T.includes(tf)).length ? tfs.filter(tf => T.includes(tf)) : [T[0]]) : tfs; L.forEach(tf => gruppi.push({st, tf})); });
  const prec = new Map(((S.lab && S.lab.righe) || []).map(r => [r.strat + '|' + r.tf + '|' + r.sym, r]));
  const b0 = BS.config.nuovoBot(), costi = S.impostazioni.costi, tot = gruppi.length * simboli.length;
  let k = 0;
  for (const g of gruppi) {
    g.studio = []; g.verifica = []; g.perSym = []; g.nSym = 0;
    for (const sym of simboli) {
      k++;
      if (String(sym).startsWith('sol:') && !BS.dex.GT_TF[g.tf]) continue;
      let K = (STORIA.get(sym + '|' + g.tf) || {}).K;
      if (!K) { if (onProg) onProg(k, tot, {st: g.st, tf: g.tf, sym, scarico: true}); K = await storiaDi(fonte, sym, g.tf); }
      else if (onProg && k % 4 === 0) onProg(k, tot, {st: g.st, tf: g.tf, sym});
      if (K && K.fallito) { (g.falliti = g.falliti || []).push(sym); continue; }
      if (!K || K.length < 200) { (g.senza = g.senza || []).push(sym); continue; }
      const ord = Object.assign({}, b0.ordine, {tipo: ordine || BS.strategie.ELENCO[g.st].ordineConsigliato});
      const r = BS.prova.provaRapida(K, {strategia: g.st, param: BS.strategie.parametri(g.st, S.impostazioni.paramStrategie[g.st]), ordine: ord, uscite: b0.uscite, costi});
      const cut = K[Math.floor(K.length * K0.studioPct / 100)].t, st = r.trade.filter(t => t.tIn < cut).map(t => t.pnlPct), ve = r.trade.filter(t => t.tIn >= cut).map(t => t.pnlPct);
      g.studio.push(...st); g.verifica.push(...ve); g.nSym++; g.ordine = ord.tipo;
      if (ve.length) g.perSym.push({sym, n: ve.length, m: stat(ve).mean});
      if (k % 3 === 0) await u.dorme(0);
    }
  }
  // giudizio con Holm su tutte le prove insieme
  const m = gruppi.length, ok = gruppi.map(g => { const s = stat(g.studio), v = stat(g.verifica); g.s = s; g.v = v; return s.n >= K0.minStudio && v.n >= K0.minVerifica && s.mean > 0; });
  const H = holm(gruppi.map((g, i) => ok[i] ? 1 - Phi(g.v.t) : 1), K0.alfa), righe = [];
  gruppi.forEach((g, i) => {
    let label;
    if (g.s.n < K0.minStudio || g.v.n < K0.minVerifica) label = 'pochi dati';
    else if (g.s.mean <= 0) label = 'scartata';
    else if (H.passa[i]) label = 'candidata';
    else if (g.v.mean > 0) label = 'debole';
    else label = 'scartata';
    const p = prec.get(g.st + '|' + g.tf + '|*'), riga = {strat: g.st, tf: g.tf, sym: '*', nSym: g.nSym, ordine: g.ordine, base: label, nS: g.s.n, mS: g.s.mean, nV: g.v.n, mV: g.v.mean, tV: g.v.t,
      zCrit: invPhi(1 - H.soglia[i]), pFortuna: H.adj[i], crypto: g.perSym.sort((a, b) => b.m - a.m).slice(0, 3).map(x => x.sym), nota: g.nSym ? '' : (g.falliti && g.falliti.length ? 'scaricamento fallito (rete): rifai la prova' : 'nessuna storia disponibile')};
    riga.tCand = label === 'candidata' ? (p && p.base === 'candidata' && p.tCand ? p.tCand : ora()) : null;   // il «dal vivo» parte dal primo giudizio positivo
    righe.push(dalVivo(S, riga));
  });
  const best = righe.filter(r => r.nV >= K0.minVerifica && r.nS >= K0.minStudio).sort((a, b) => b.tV - a.tV)[0];
  const falliti = Array.from(new Set(gruppi.flatMap(g => g.falliti || []))), senza = Array.from(new Set(gruppi.flatMap(g => g.senza || []))), candMedie = Math.round(gruppi.reduce((a, g) => a + g.s.n + g.v.n, 0) / Math.max(1, gruppi.length));
  S.lab = {t: ora(), m, righe, soglie: Object.assign({}, K0), simboli: simboli.length, senzaStoria: senza, falliti, opMedie: candMedie, migliore: best ? {strat: best.strat, tf: best.tf, t: best.tV, serve: invPhi(1 - K0.alfa / m)} : null};
  return S.lab;
}

// LAB AUTOMATICO (solo SIMULAZIONE): per ogni prova CANDIDATA crea e accende un bot «LAB» che raccoglie le operazioni dal vivo;
// confermata → avviso (il reale resta una TUA scelta, con le due conferme); debole → il bot si spegne da solo. Al massimo 5 bot LAB accesi.
const LAB_MAX = 5;
function automatico(ctx) {
  const S = ctx.S; if (!S.impostazioni.labAuto || !S.lab || !S.lab.righe) return;
  aggiornaDalVivo(S);
  S.lab.righe.forEach(r => {
    const b = S.bots.find(x => x.lab && x.lab.strat === r.strat && x.lab.tf === r.tf);
    if (b) {
      if (r.label === 'debole' && b.acceso && b.lab.stato !== 'debole') { b.lab.stato = 'debole'; b.acceso = false; ctx.log(b, '🧪 ' + b.nome + ': dal vivo NON ha confermato (' + r.nVivo + ' operazioni, media ' + u.pct(r.mVivo) + ') → spento', 'avviso'); }
      if (r.label === 'confermata' && b.lab.stato !== 'confermata') { b.lab.stato = 'confermata'; ctx.log(b, '✅ ' + BS.strategie.ELENCO[r.strat].nome + ' su ' + r.tf + ' CONFERMATA dal vivo (' + r.nVivo + ' operazioni, media ' + u.pct(r.mVivo) + '). Il reale resta una tua scelta: Dettagli → MODALITÀ, con due conferme.', 'avviso'); }
      return;
    }
    if (r.label !== 'candidata' || S.bots.filter(x => x.lab && x.acceso).length >= LAB_MAX || !BS.strategie.ELENCO[r.strat]) return;
    const nb = BS.config.nuovoBot({strategia: r.strat, tf: r.tf, ordine: r.ordine, acceso: true, universo: 'mia'});
    nb.id = S.seq++; nb.nome = 'LAB · ' + BS.strategie.ELENCO[r.strat].nome.replace(/^🧭 /, '') + ' · ' + r.tf; nb.modo = 'sim'; nb.accesoDa = ctx.ora(); nb.creato = ctx.ora();
    const tutte = Object.values(BS.UNIVERSI).flatMap(x => x.lista).concat(S.bots.flatMap(b => b.universo.lista));
    nb.universo.lista = (r.crypto && r.crypto.length ? r.crypto : ['SOLUSDT']).map(sy => tutte.find(x => x.sym === sy) || {sym: sy, nome: u.nome(sy), mint: null, dec: null}).filter((x, i, a) => a.findIndex(y => y.sym === x.sym) === i);
    nb.lab = {strat: r.strat, tf: r.tf, t: ctx.ora(), stato: 'in prova'};
    S.bots.push(nb);
    ctx.log(nb, '🧪 Lab automatico: ' + BS.strategie.ELENCO[r.strat].nome + ' su ' + r.tf + ' è CANDIDATA → creato e acceso «' + nb.nome + '» in SIMULAZIONE per la prova dal vivo (servono ' + BS.LAB_SOGLIE.minVivo + ' operazioni)', 'avviso');
  });
}
BS.lab = {Phi, invPhi, stat, giudica, holm, dalVivo, aggiornaDalVivo, confermata, migliore, esegui, automatico, LAB_MAX};
})(globalThis.BS = globalThis.BS || {});
