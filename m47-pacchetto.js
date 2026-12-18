/* m47-pacchetto.js — 📦 PACCHETTO: una griglia di bot in SIMULAZIONE, ogni combinazione token × strategia, stesso capitale finto.
   Serve a confrontare le strategie sugli stessi token nello stesso periodo (diagnosi più ricca); le operazioni chiuse
   finiscono nel diario come quelle di ogni bot, quindi alimentano anche la prova dal vivo del Lab.
   Mai soldi veri: i bot nascono in simulazione; il passaggio al reale resta quello di sempre (Lab o doppia conferma, bot per bot). */
(function (BS) {
'use strict';
const MAX = 20;
const TFS = ['15m', '1h', '4h', '1d'];

// strategie che hanno senso su UN token: escluse quelle a classifica (🔄 Rotazione sceglie tra molte crypto)
function strategie() { return BS.strategie.attive().filter(id => { const s = BS.strategie.ELENCO[id]; return s && !s.classifica; }); }
// token proposti: Ecosistema Solana + riserva Top 100 (senza doppioni)
function token() {
  const L = [], visti = new Set();
  ['eco', 'grandi'].forEach(k => ((BS.UNIVERSI[k] || {}).lista || []).forEach(x => { if (!visti.has(x.sym)) { visti.add(x.sym); L.push(x); } }));
  return L;
}
// timeframe del bot: quello scelto se la strategia lo accetta, altrimenti il primo consigliato dalla strategia
function tfDi(strat, tf) {
  const s = BS.strategie.ELENCO[strat] || {};
  if (tf && tf !== 'auto' && BS.TF[tf] && (!s.tfs || s.tfs.includes(tf))) return tf;
  return (s.tfs && s.tfs[0]) || (tf && tf !== 'auto' && BS.TF[tf] ? tf : '1h');
}
const nomeStrat = id => String((BS.strategie.ELENCO[id] || {}).nome || id).replace(/^🧭 /, '');

// crea il pacchetto: o = {nome, tokens: [sym], strategie: [id], tf: 'auto'|'1h'…, budget}
function crea(S, o, ora) {
  const u = BS.u, T = token().filter(x => (o.tokens || []).includes(x.sym)), St = (o.strategie || []).filter(id => strategie().includes(id));
  const n = T.length * St.length, budget = u.num(+o.budget) && +o.budget > 0 ? +o.budget : 100;
  if (!n) throw new Error('scegli almeno un token e una strategia');
  if (n > MAX) throw new Error(n + ' bot sono troppi: massimo ' + MAX + ' per pacchetto');
  S.pacchetti = S.pacchetti || [];
  const P = {id: 'P' + S.seq++, nome: String(o.nome || '').trim() || '📦 Pacchetto ' + (S.pacchetti.length + 1), t: ora, tokens: T.map(x => x.sym), strategie: St, tf: o.tf || 'auto', budget};
  const nuovi = [];
  for (const st of St) for (const t of T) {
    const tf = tfDi(st, o.tf), b = BS.config.nuovoBot({strategia: st, tf, universo: 'mia', acceso: true, budget, ora});
    b.universo.lista = [u.copia(t)]; b.id = S.seq++; b.modo = 'sim'; b.accesoDa = ora; b.smart.attivo = true; b.pacchetto = P.id;
    b.nome = '📦 ' + t.nome + ' · ' + nomeStrat(st) + ' · ' + tf;
    if (b.soldi.importo > budget) b.soldi.importo = budget;
    const e = BS.config.controllaBot(b); if (e.length) throw new Error(b.nome + ': ' + e[0]);
    nuovi.push(b);
  }
  S.pacchetti.push(P); nuovi.forEach(b => S.bots.push(b));
  return {pacchetto: P, bots: nuovi};
}
const bots = (S, id) => (S.bots || []).filter(b => b.pacchetto === id);
function accendi(S, id, on, ora) { const B = bots(S, id).filter(b => b.modo !== 'reale'); B.forEach(b => { b.acceso = !!on; if (on) b.accesoDa = ora; }); return B.length; }
// elimina: i bot in simulazione spariscono (con le posizioni simulate); un bot passato al reale resta, fuori dal pacchetto
function elimina(S, id) {
  const via = new Set(bots(S, id).filter(b => b.modo !== 'reale').map(b => b.id));
  S.bots.forEach(b => { if (b.pacchetto === id && b.modo === 'reale') delete b.pacchetto; });
  S.bots = S.bots.filter(b => !via.has(b.id)); S.pacchetti = (S.pacchetti || []).filter(p => p.id !== id);
  return via.size;
}

// risultati: una riga per bot (dalle operazioni chiuse nel diario) + totali per strategia e per token
const r2 = x => typeof x === 'number' && isFinite(x) ? Math.round(x * 100) / 100 : null;
function righe(S, P) {
  const D = S.diario || [];
  return bots(S, P.id).map(b => {
    const d = D.filter(x => x.b === b.id), pct = d.map(x => x.pnlPct);
    let c = 0, pk = 0, calo = 0; d.forEach(x => { c += x.pnl || 0; pk = Math.max(pk, c); calo = Math.max(calo, pk - c); });
    const sym = (b.universo.lista[0] || {}).sym;
    return {bot: b.id, nome: b.nome, token: BS.u.nome(sym), sym, strategia: b.strategia, tf: b.tf, modo: b.modo, acceso: b.acceso,
      operazioni: d.length, vincentiPct: d.length ? r2(d.filter(x => x.pnl > 0).length / d.length * 100) : null, pnlUsd: r2(d.reduce((s, x) => s + (x.pnl || 0), 0)),
      mediaPct: pct.length ? r2(pct.reduce((s, x) => s + x, 0) / pct.length) : null, peggiorePct: pct.length ? r2(Math.min(...pct)) : null, migliorePct: pct.length ? r2(Math.max(...pct)) : null,
      caloMaxUsd: r2(calo), oreMedieInPosizione: d.length ? r2(d.reduce((s, x) => s + (x.dur || 0), 0) / d.length / 3600e3) : null, aperte: b.posizioni.length};
  });
}
function totali(R, k) {
  const G = {};
  R.forEach(r => { const g = G[r[k]] = G[r[k]] || {bot: 0, operazioni: 0, vinte: 0, pnlUsd: 0, inUtile: 0};
    g.bot++; g.operazioni += r.operazioni; g.vinte += Math.round((r.vincentiPct || 0) * r.operazioni / 100); g.pnlUsd += r.pnlUsd || 0; if ((r.pnlUsd || 0) > 0) g.inUtile++; });
  Object.values(G).forEach(g => { g.pnlUsd = r2(g.pnlUsd); g.vincentiPct = g.operazioni ? r2(g.vinte / g.operazioni * 100) : null; delete g.vinte; });
  return G;
}
function rapporto(S, P, ora) {
  const R = righe(S, P);
  return {id: P.id, nome: P.nome, creato: new Date(P.t || 0).toISOString(), giorni: r2(((ora || Date.now()) - (P.t || 0)) / 86400e3), budgetPerBot: P.budget, tf: P.tf,
    perStrategia: totali(R, 'strategia'), perToken: totali(R, 'token'), bot: R};
}
BS.pacchetto = {MAX, TFS, strategie, token, tfDi, crea, accendi, elimina, bots, righe, rapporto, nomeStrat};
})(globalThis.BS = globalThis.BS || {});
