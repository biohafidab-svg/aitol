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
// operazioni DAL VIVO (simulazione) dopo il giudizio: possono promuovere a CONFERMATA o retrocedere a DEBOLE
function dalVivo(S, r) {
  const K = BS.LAB_SOGLIE, a = (S.diario || []).filter(x => x.s === r.strat && x.tf === r.tf && x.sym === r.sym && x.t > (r.tCand || Infinity)).map(x => x.pnlPct), st = stat(a);
  r.nVivo = st.n; r.mVivo = st.mean;
  if (r.base === 'candidata' && st.n >= K.minVivo) r.label = st.t >= K.tVivo ? 'confermata' : 'debole';
  else r.label = r.base;
  return r;
}
function aggiornaDalVivo(S) { if (S.lab && S.lab.righe) S.lab.righe.forEach(r => dalVivo(S, r)); }
function confermata(S, strat, tf, sym) { return !!(S.lab && S.lab.righe && S.lab.righe.some(r => r.strat === strat && r.tf === tf && r.sym === sym && r.label === 'confermata')); }
function migliore(S, strat) {   // etichetta migliore di una strategia (per la pagina STRATEGIE)
  const ord = ['confermata', 'candidata', 'debole', 'scartata', 'pochi dati'], R = (S.lab && S.lab.righe || []).filter(r => r.strat === strat);
  if (!R.length) return null; return R.map(r => r.label).sort((a, b) => ord.indexOf(a) - ord.indexOf(b))[0];
}
// giro completo del Lab (asincrono, a pezzi: l'app resta usabile)
const STORIA = new Map();   // candele del Lab già scaricate (non si riscaricano a ogni prova)
async function esegui({S, fonte, strategie, simboli, tfs, ordine, ora, onProg}) {
  const combos = []; strategie.forEach(st => tfs.forEach(tf => simboli.forEach(sym => combos.push({st, tf, sym}))));
  const m = combos.length, righe = [], prec = new Map(((S.lab && S.lab.righe) || []).map(r => [r.strat + '|' + r.tf + '|' + r.sym, r]));
  const b0 = BS.config.nuovoBot(), costi = S.impostazioni.costi, cache = {};
  let k = 0;
  for (const c of combos) {
    k++; if (onProg) onProg(k, m, c);
    let K = cache[c.sym + '|' + c.tf];
    if (K === undefined) {   // storia lunga: una volta per crypto e timeframe, tenuta 30 minuti, con calma verso le fonti
      const kk = c.sym + '|' + c.tf, m0 = STORIA.get(kk);
      if (m0 && Date.now() - m0.t < 30 * 60e3) K = m0.K;
      else {
        if (onProg) onProg(k, m, Object.assign({}, c, {scarico: true}));
        try { K = fonte.storia ? await fonte.storia(c.sym, c.tf, 5000) : await fonte.candele(c.sym, c.tf, 1000); STORIA.set(kk, {t: Date.now(), K}); } catch (e) { K = null; if (/troppe richieste|429|418/.test(e.message)) throw new Error(e.message + ' · il Lab si ferma per non farti bloccare'); }
        if (!String(c.sym).startsWith('sol:')) await u.dorme(300);
      }
      cache[c.sym + '|' + c.tf] = K;
    }
    if (!K || K.length < 200) { righe.push({strat: c.st, tf: c.tf, sym: c.sym, base: 'pochi dati', label: 'pochi dati', nS: 0, nV: 0, nota: K ? 'solo ' + K.length + ' candele' : 'candele non disponibili'}); continue; }
    const ord = Object.assign({}, b0.ordine, {tipo: ordine || BS.strategie.ELENCO[c.st].ordineConsigliato});
    const r = BS.prova.provaRapida(K, {strategia: c.st, param: BS.strategie.parametri(c.st, S.impostazioni.paramStrategie[c.st]), ordine: ord, uscite: b0.uscite, costi});
    const cut = K[Math.floor(K.length * BS.LAB_SOGLIE.studioPct / 100)].t;
    const g = giudica(r.trade.filter(t => t.tIn < cut).map(t => t.pnlPct), r.trade.filter(t => t.tIn >= cut).map(t => t.pnlPct), m);
    const p = prec.get(c.st + '|' + c.tf + '|' + c.sym);
    const riga = Object.assign({strat: c.st, tf: c.tf, sym: c.sym, ordine: ord.tipo, base: g.label, da: K[0].t, a: K[K.length - 1].ct}, g);
    riga.tCand = g.label === 'candidata' ? (p && p.base === 'candidata' && p.tCand ? p.tCand : ora()) : null;   // il «dal vivo» parte dal primo giudizio positivo
    righe.push(dalVivo(S, riga));
    if (k % 3 === 0) await u.dorme(0);
  }
  S.lab = {t: ora(), m, righe, soglie: Object.assign({}, BS.LAB_SOGLIE)};
  return S.lab;
}
BS.lab = {Phi, invPhi, stat, giudica, dalVivo, aggiornaDalVivo, confermata, migliore, esegui};
})(globalThis.BS = globalThis.BS || {});
