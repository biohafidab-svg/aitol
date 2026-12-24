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
// 🚪 VARIANTI DI USCITA: la stessa strategia provata con uscite diverse (pareggio, trailing…), con le stesse regole del bot vero
// (BS.uscite.suCandela: stop prima dell'obiettivo, pareggio, trailing, scadenza, uscita della strategia). Ogni variante è una prova in più:
// la correzione di Holm diventa più severa, così provare tante uscite non fa «vincere» per fortuna.
const VARIANTI = {
  base: {nome: 'uscite di base', descr: 'pareggio e trailing come un bot nuovo', patch: U => U},
  senzaPareggio: {nome: 'senza pareggio', descr: 'lo stop non sale a pareggio: resta stop, trailing o obiettivo', patch: U => { U.pareggio.attivo = false; return U; }},
  trailingStretto: {nome: 'trailing stretto', descr: 'il trailing parte prima (1 ATR) e segue più vicino (0,8 ATR)', patch: U => { Object.assign(U.trailing, {attivo: true, attivaAtr: 1, distAtr: 0.8, attivaPct: 1.5, distPct: 0.8}); return U; }},
  soloStopObiettivo: {nome: 'solo stop e obiettivo', descr: 'niente pareggio né trailing', patch: U => { U.pareggio.attivo = false; U.trailing.attivo = false; return U; }}
};
const usciteDi = id => VARIANTI[id] ? VARIANTI[id].patch(BS.u.copia(BS.config.nuovoBot({usciteDiBase: true}).uscite)) : null;   // base = bot nuovo senza le uscite consigliate dalla strategia
// impronta delle uscite che contano per il risultato (per riconoscere una variante in un bot)
// (solo ciò che le varianti cambiano: protezione, pareggio, trailing; scadenza e regola dipendono da timeframe e strategia)
const impronta = U => U ? JSON.stringify([U.prot,
  U.pareggio && U.pareggio.attivo ? [U.pareggio.attivaAtr, U.pareggio.attivaPct, U.pareggio.livelloPct] : 0,
  U.trailing && U.trailing.attivo ? [U.trailing.attivaAtr, U.trailing.distAtr, U.trailing.attivaPct, U.trailing.distPct, !!U.trailing.libero] : 0]) : '';
function varianteDi(U) { const k = impronta(U); return Object.keys(VARIANTI).find(id => impronta(usciteDi(id)) === k) || null; }
// la riga del Lab vale per questo bot? (base: bot con uscite di base o personalizzate; variante: stesse uscite; «bot:N»: quel bot con le stesse uscite)
function valePer(r, bot) {
  const v = r.variante || 'base';
  if (v === 'base') { const d = varianteDi(bot.uscite); return !d || d === 'base'; }
  if (v.startsWith('bot:')) return (bot.id === +v.slice(4) || (bot.lab && bot.lab.variante === v)) && impronta(bot.uscite) === impronta(r.uscite);
  return varianteDi(bot.uscite) === v;
}
function dalVivo(S, r) {
  const K = BS.LAB_SOGLIE, v = r.variante || 'base', labIds = new Set((S.bots || []).filter(b => b.lab && b.lab.strat === r.strat && b.lab.tf === r.tf && (b.lab.variante || 'base') === v).map(b => b.id));
  const ok = x => labIds.has(x.b) || (v === 'base' ? !x.uv || x.uv === 'base' : v.startsWith('bot:') ? x.b === +v.slice(4) : x.uv === v);
  const a = (S.diario || []).filter(x => x.s === r.strat && x.tf === r.tf && (r.sym === '*' || x.sym === r.sym) && x.t > (r.tCand || Infinity) && ok(x)).map(x => x.pnlPct), st = stat(a);
  r.nVivo = st.n; r.mVivo = st.mean;
  if (r.base === 'candidata' && st.n >= K.minVivo) r.label = st.t >= K.tVivo ? 'confermata' : 'debole';
  else r.label = r.base;
  return r;
}
function aggiornaDalVivo(S) { if (S.lab && S.lab.righe) S.lab.righe.forEach(r => dalVivo(S, r)); }
function confermata(S, strat, tf, sym, bot) { return !!(S.lab && S.lab.righe && S.lab.righe.some(r => r.strat === strat && r.tf === tf && (r.sym === '*' || r.sym === sym) && r.label === 'confermata' && (!bot || valePer(r, bot)))); }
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
    catch (e) {
      // Binance che chiede di rallentare ferma il Lab (per non farti bloccare); GeckoTerminal no: quella crypto si riprova più tardi
      if (/troppe richieste|429|418/.test(e.message) && !/gecko/i.test(e.message)) throw new Error(e.message + ' · il Lab si ferma per non farti bloccare');
      err = e; if (/gecko/i.test(e.message)) break;
    }
  }
  if (!K) return {fallito: true, errore: err && err.message};
  if (!String(sym).startsWith('sol:')) await u.dorme(300);
  return K;
}
// varianti = [{id, nome, uscite?}]: id 'base' | 'senzaPareggio' | 'trailingStretto' | 'soloStopObiettivo' | 'bot:N' (uscite di un tuo bot)
async function esegui({S, fonte, strategie, simboli, tfs, ordine, ora, onProg, varianti, pause = [15e3, 65e3]}) {
  const V0 = (varianti && varianti.length ? varianti : [{id: 'base'}]).map(v => ({id: v.id, nome: v.nome || (VARIANTI[v.id] || {}).nome || v.id, uscite: v.uscite || usciteDi(v.id)})).filter(v => v.uscite);
  // uscite identiche (per esempio Bot 1 = uscite di base) si provano UNA volta: le prove ripetute alzerebbero la soglia per niente
  const V = [], doppie = [];
  V0.forEach(v => { const k = JSON.stringify(v.uscite), x = V.find(y => JSON.stringify(y.uscite) === k);
    if (x) { let d = doppie.find(z => z.tenuta === x.nome); if (!d) doppie.push(d = {tenuta: x.nome, uguali: []}); d.uguali.push(v.nome); } else V.push(v); });
  const K0 = BS.LAB_SOGLIE, gruppi = []; strategie.forEach(st => { const T = (BS.strategie.ELENCO[st] || {}).tfs;   // strategie con timeframe propri (Rimbalzo lungo: solo 1d)
    const L = T ? (tfs.filter(tf => T.includes(tf)).length ? tfs.filter(tf => T.includes(tf)) : [T[0]]) : tfs; L.forEach(tf => V.forEach(us => gruppi.push({st, tf, us}))); });
  const prec = new Map(((S.lab && S.lab.righe) || []).map(r => [r.strat + '|' + r.tf + '|' + r.sym + '|' + (r.variante || 'base'), r]));
  const b0 = BS.config.nuovoBot({usciteDiBase: true}), costi = S.impostazioni.costi;
  // 1) SCARICAMENTO: ogni coppia crypto × timeframe una volta sola; quelle fallite si riprovano dopo 15 s e dopo 65 s (oltre la pausa di 1 minuto di GeckoTerminal) (la rete del telefono va e viene)
  const coppie = []; new Set(gruppi.map(g => g.tf)).forEach(tf => simboli.forEach(sym => { if (!(String(sym).startsWith('sol:') && !BS.dex.GT_TF[tf])) coppie.push([sym, tf]); }));
  const conClaude = gruppi.some(g => g.st === 'claude');
  if (conClaude && !coppie.some(([sy, tf]) => sy === 'BTCUSDT' && tf === '1d')) coppie.push(['BTCUSDT', '1d']);   // 🧠 forza relativa contro BTC
  const errori = {}; let da = coppie.filter(([sym, tf]) => !STORIA.has(sym + '|' + tf) || Date.now() - STORIA.get(sym + '|' + tf).t > 30 * 60e3);
  const totS = da.length;
  for (let giro = 0; giro < 3 && da.length; giro++) {
    if (giro) { if (onProg) onProg(0, 0, {riprova: true, n: da.length, giro}); await u.dorme(pause[giro - 1] || 0); }
    const ancora = [];
    for (const [sym, tf] of da) {
      if (onProg) onProg(totS - da.length + ancora.length + 1, totS, {sym, tf, scarico: true});
      const K = await storiaDi(fonte, sym, tf);
      if (K && K.fallito) { ancora.push([sym, tf]); errori[sym + '|' + tf] = K.errore || 'errore sconosciuto'; } else delete errori[sym + '|' + tf];
    }
    da = ancora;
  }
  const rif = conClaude ? BS.strategie.mappaRif((STORIA.get('BTCUSDT|1d') || {}).K) : null;
  // 2) CALCOLO: ogni strategia × timeframe × uscite, con le operazioni di tutte le crypto insieme
  const tot = gruppi.length * simboli.length; let k = 0;
  for (const g of gruppi) {
    g.studio = []; g.verifica = []; g.perSym = []; g.nSym = 0;
    for (const sym of simboli) {
      k++;
      if (String(sym).startsWith('sol:') && !BS.dex.GT_TF[g.tf]) continue;
      if (onProg && k % 4 === 0) onProg(k, tot, {st: g.st, tf: g.tf, sym, v: g.us.nome});
      const K = (STORIA.get(sym + '|' + g.tf) || {}).K;
      if (!K && errori[sym + '|' + g.tf]) { (g.falliti = g.falliti || []).push(sym); continue; }
      if (!K || K.length < 200) { (g.senza = g.senza || []).push(sym); continue; }
      const ord = Object.assign({}, b0.ordine, {tipo: ordine || BS.strategie.ELENCO[g.st].ordineConsigliato});
      const r = BS.prova.provaRapida(K, {strategia: g.st, param: BS.strategie.parametri(g.st, S.impostazioni.paramStrategie[g.st]), ordine: ord, uscite: g.us.uscite, costi, rif: g.st === 'claude' ? rif : null});
      const cut = K[Math.floor(K.length * K0.studioPct / 100)].t, st = r.trade.filter(t => t.tIn < cut).map(t => t.pnlPct), ve = r.trade.filter(t => t.tIn >= cut).map(t => t.pnlPct);
      g.studio.push(...st); g.verifica.push(...ve); g.nSym++; g.ordine = ord.tipo;
      if (ve.length) g.perSym.push({sym, n: ve.length, m: stat(ve).mean});
      if (k % 3 === 0) await u.dorme(0);
    }
  }
  // giudizio con Holm su tutte le prove insieme
  const m = gruppi.length, ok = gruppi.map(g => { const s = stat(g.studio), v = stat(g.verifica); g.s = s; g.v = v; return s.n >= K0.minStudio && v.n >= K0.minVerifica && s.mean > 0; });
  const tGiro = ora(), H = holm(gruppi.map((g, i) => ok[i] ? 1 - Phi(g.v.t) : 1), K0.alfa), righe = [];
  gruppi.forEach((g, i) => {
    let label;
    if (g.s.n < K0.minStudio || g.v.n < K0.minVerifica) label = 'pochi dati';
    else if (g.s.mean <= 0) label = 'scartata';
    else if (H.passa[i]) label = 'candidata';
    else if (g.v.mean > 0) label = 'debole';
    else label = 'scartata';
    const p = prec.get(g.st + '|' + g.tf + '|*|' + g.us.id), riga = {strat: g.st, tf: g.tf, sym: '*', variante: g.us.id, varNome: g.us.nome, uscite: g.us.id === 'base' ? undefined : g.us.uscite, nSym: g.nSym, ordine: g.ordine, base: label, nS: g.s.n, mS: g.s.mean, nV: g.v.n, mV: g.v.mean, tV: g.v.t,
      zCrit: invPhi(1 - H.soglia[i]), pFortuna: H.adj[i], crypto: g.perSym.sort((a, b) => b.m - a.m).slice(0, 3).map(x => x.sym), nota: g.nSym ? '' : (g.falliti && g.falliti.length ? 'scaricamento fallito (rete): rifai la prova' : 'nessuna storia disponibile')};
    riga.tCand = label === 'candidata' ? (p && p.base === 'candidata' && p.tCand ? p.tCand : ora()) : null;   // il «dal vivo» parte dal primo giudizio positivo
    riga.tLab = tGiro; riga.mLab = m;   // data e numero di prove del giro che l'ha giudicata
    righe.push(dalVivo(S, riga));
  });
  // 📚 STORICO: le prove che questo giro non ha rifatto restano, con la data e il giudizio del loro giro (al massimo 600 righe)
  // (via anche le vecchie righe con le STESSE uscite di una variante appena provata: es. «uscite di Bot 1» = uscite di base)
  const usc = r => JSON.stringify(r.uscite || usciteDi('base')), stesse = new Set(righe.map(r => r.strat + '|' + r.tf + '|' + usc(r)));
  const nuove = new Set(righe.map(r => r.strat + '|' + r.tf + '|' + (r.variante || 'base'))), tPrima = (S.lab && S.lab.t) || null, mPrima = (S.lab && S.lab.m) || null;
  const vecchie = ((S.lab && S.lab.righe) || []).filter(r => !nuove.has(r.strat + '|' + r.tf + '|' + (r.variante || 'base')) && !stesse.has(r.strat + '|' + r.tf + '|' + usc(r)))
    .map(r => Object.assign({}, r, {tLab: r.tLab || tPrima, mLab: r.mLab || mPrima})).sort((a, b) => (b.tLab || 0) - (a.tLab || 0)).slice(0, Math.max(0, 600 - righe.length));
  const best = righe.filter(r => r.nV >= K0.minVerifica && r.nS >= K0.minStudio).sort((a, b) => b.tV - a.tV)[0];
  const falliti = Array.from(new Set(gruppi.flatMap(g => g.falliti || []))), senza = Array.from(new Set(gruppi.flatMap(g => g.senza || []))), candMedie = Math.round(gruppi.reduce((a, g) => a + g.s.n + g.v.n, 0) / Math.max(1, gruppi.length));
  S.lab = {t: tGiro, m, righe: righe.concat(vecchie), rifatte: righe.length, tenute: vecchie.length, doppie, soglie: Object.assign({}, K0), simboli: simboli.length, lista: simboli.slice(), senzaStoria: senza, falliti, errori, varianti: V.map(v => v.id), opMedie: candMedie,
    migliore: best ? {strat: best.strat, tf: best.tf, variante: best.variante, varNome: best.varNome, t: best.tV, serve: invPhi(1 - K0.alfa / m)} : null};
  return S.lab;
}
// riga del log a fine Lab (uguale nella pagina e nel motore)
function riassunto(L) {
  let R = L.righe; const n = k => R.filter(r => r.label === k).length, nome = st => (BS.strategie.ELENCO[st] || {nome: st}).nome;
  const err = Object.entries(L.errori || {}), tipi = Array.from(new Set(err.map(([, e]) => e))).slice(0, 2);
  const R0 = R; R = R0.filter(r => !L.t || !r.tLab || r.tLab === L.t);   // il riassunto parla del giro appena fatto
  return '🧪 Lab: ' + R.length + ' prove' + ((L.varianti || []).length > 1 ? ' (' + L.varianti.length + ' tipi di uscita)' : '') + ' · ' + n('candidata') + ' candidate · ' + n('confermata') + ' confermate · ' + n('debole') + ' deboli · ' + n('scartata') + ' scartate · ' + n('pochi dati') + ' con pochi dati · operazioni medie per prova ' + L.opMedie +
    ((L.senzaStoria || []).length ? ' · ⚠ senza storia: ' + L.senzaStoria.map(u.nome).join(', ') : '') +
    (err.length ? ' · 📡 storia non scaricata dopo 3 tentativi: ' + err.map(([k]) => u.nome(k.split('|')[0]) + ' ' + k.split('|')[1]).join(', ') + ' (motivo: ' + tipi.join(' / ') + ')' : '') +
    ((L.doppie || []).length ? ' · uscite uguali provate una volta: ' + L.doppie.map(d => d.uguali.join(', ') + ' = ' + d.tenuta).join('; ') : '') +
    (L.tenute ? ' · ' + L.tenute + ' prove dei giri precedenti conservate' : '') +
    (L.migliore ? ' · migliore ' + nome(L.migliore.strat) + ' ' + L.migliore.tf + (L.migliore.variante && L.migliore.variante !== 'base' ? ' · ' + L.migliore.varNome : '') + ' t=' + L.migliore.t.toFixed(2) + ' (serve ' + L.migliore.serve.toFixed(2) + ')' : '');
}
// confronto delle uscite: per ogni strategia × timeframe, la media in verifica di ogni variante (solo informazione: il giudizio resta quello di Holm)
function confrontoUscite(L) {
  const G = {};
  (L && L.righe || []).forEach(r => { const k = r.strat + '|' + r.tf; (G[k] = G[k] || {strat: r.strat, tf: r.tf, v: []}).v.push({id: r.variante || 'base', nome: r.varNome || 'uscite di base', nV: r.nV, mV: r.mV, tV: r.tV, label: r.label}); });
  return Object.values(G).filter(g => g.v.length > 1 && g.v.some(x => x.nV > 0));   // senza operazioni non c'è niente da confrontare
}

// LAB AUTOMATICO (solo SIMULAZIONE): per ogni prova CANDIDATA crea e accende un bot «LAB» che raccoglie le operazioni dal vivo;
// confermata → avviso (il reale resta una TUA scelta, con le due conferme); debole → il bot si spegne da solo. Al massimo 5 bot LAB accesi.
const LAB_MAX = 5;
function automatico(ctx) {
  const S = ctx.S; if (!S.impostazioni.labAuto || !S.lab || !S.lab.righe) return;
  aggiornaDalVivo(S);
  S.lab.righe.forEach(r => {
    const v = r.variante || 'base', b = S.bots.find(x => x.lab && x.lab.strat === r.strat && x.lab.tf === r.tf && (x.lab.variante || 'base') === v);
    if (b) {
      if (r.label === 'debole' && b.acceso && b.lab.stato !== 'debole') { b.lab.stato = 'debole'; b.acceso = false; ctx.log(b, '🧪 ' + b.nome + ': dal vivo NON ha confermato (' + r.nVivo + ' operazioni, media ' + u.pct(r.mVivo) + ') → spento', 'avviso'); }
      if (r.label === 'confermata' && b.lab.stato !== 'confermata') { b.lab.stato = 'confermata'; ctx.log(b, '✅ ' + BS.strategie.ELENCO[r.strat].nome + ' su ' + r.tf + ' CONFERMATA dal vivo (' + r.nVivo + ' operazioni, media ' + u.pct(r.mVivo) + '). Il reale resta una tua scelta: Dettagli → MODALITÀ, con due conferme.', 'avviso'); }
      return;
    }
    if (r.label !== 'candidata' || S.bots.filter(x => x.lab && x.acceso).length >= LAB_MAX || !BS.strategie.ELENCO[r.strat]) return;
    const nb = BS.config.nuovoBot({strategia: r.strat, tf: r.tf, ordine: r.ordine, acceso: true, universo: 'mia'});
    nb.id = S.seq++; nb.nome = 'LAB · ' + BS.strategie.ELENCO[r.strat].nome.replace(/^🧭 /, '') + ' · ' + r.tf + (v !== 'base' ? ' · ' + (r.varNome || v) : ''); nb.modo = 'sim'; nb.accesoDa = ctx.ora(); nb.creato = ctx.ora();
    nb.uscite = u.copia(r.uscite || usciteDi('base'));   // il bot LAB esce come la variante giudicata (anche «di base»)
    const tutte = Object.values(BS.UNIVERSI).flatMap(x => x.lista).concat(S.bots.flatMap(b => b.universo.lista));
    nb.universo.lista = (r.crypto && r.crypto.length ? r.crypto : ['SOLUSDT']).map(sy => tutte.find(x => x.sym === sy) || {sym: sy, nome: u.nome(sy), mint: null, dec: null}).filter((x, i, a) => a.findIndex(y => y.sym === x.sym) === i);
    nb.lab = {strat: r.strat, tf: r.tf, variante: v, t: ctx.ora(), stato: 'in prova'};
    S.bots.push(nb);
    ctx.log(nb, '🧪 Lab automatico: ' + BS.strategie.ELENCO[r.strat].nome + ' su ' + r.tf + ' è CANDIDATA → creato e acceso «' + nb.nome + '» in SIMULAZIONE per la prova dal vivo (servono ' + BS.LAB_SOGLIE.minVivo + ' operazioni)', 'avviso');
  });
}
// 🤖 «prova dal vivo in simulazione» da una riga del Lab: bot normale in SIMULAZIONE con strategia, timeframe e uscite della riga.
// Non è un bot LAB (il Lab automatico non lo spegne); le sue operazioni contano per la prova dal vivo solo se la riga diventa candidata.
function botDaRiga(S, r, ora) {
  const E = BS.strategie.ELENCO[r.strat]; if (!E) throw new Error('strategia non disponibile');
  const nb = BS.config.nuovoBot({strategia: r.strat, tf: r.tf, ordine: r.ordine, acceso: true, universo: 'mia', ora});
  nb.id = S.seq++; nb.modo = 'sim'; nb.accesoDa = ora; nb.creato = ora;
  nb.nome = '🤖 ' + E.nome.replace(/^🧭 /, '') + ' · ' + r.tf + (r.variante && r.variante !== 'base' ? ' · ' + (r.varNome || r.variante) : '');
  nb.uscite = u.copia(r.uscite || usciteDi('base'));   // le uscite della riga (anche «di base»: non quelle consigliate dalla strategia)
  const tutte = Object.values(BS.UNIVERSI).flatMap(x => x.lista).concat(S.bots.flatMap(b => b.universo.lista));
  // stesse crypto su cui il Lab ha giudicato la strategia (non solo le 3 migliori: sarebbe scegliere col senno di poi)
  // (Lab fatti prima della 2.3.43 non hanno la lista: uso Ecosistema Solana + Top 100, come il Lab di base)
  const lista = S.lab && S.lab.lista && S.lab.lista.length ? S.lab.lista : ['eco', 'grandi'].flatMap(k => ((BS.UNIVERSI[k] || {}).lista || []).map(x => x.sym));
  nb.universo.lista = lista.map(sy => tutte.find(x => x.sym === sy) || {sym: sy, nome: u.nome(sy), mint: null, dec: null}).filter((x, i, a) => a.findIndex(y => y.sym === x.sym) === i);
  nb.provaDa = {strat: r.strat, tf: r.tf, variante: r.variante || 'base', giudizio: r.label, t: ora};
  const e = BS.config.controllaBot(nb); if (e.length) throw new Error(e[0]);
  S.bots.push(nb); return nb;
}
BS.lab = {svuotaStoria: () => STORIA.clear(), botDaRiga, Phi, invPhi, stat, giudica, holm, dalVivo, aggiornaDalVivo, confermata, migliore, esegui, automatico, LAB_MAX, VARIANTI, usciteDi, varianteDi, impronta, valePer, riassunto, confrontoUscite};
})(globalThis.BS = globalThis.BS || {});
