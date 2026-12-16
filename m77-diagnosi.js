/* m77-diagnosi.js — 📋 DIAGNOSI PER CLAUDE: un file compatto con i numeri che servono per capire PERCHÉ una strategia va male
   (operazioni con fin dove è salito/sceso, mercato all'ingresso, costi veri, segnali saltati per motivo, Lab, sottofondo, ultime righe del log).
   Mai chiavi, password o dati del wallet: si tolgono per nome del campo prima di scrivere il file. */
(function (BS) {
'use strict';
const VIETATI = /key|chiave|password|passw|segret|secret|privat|mnemon|seed|wallet|firma|qtyRaw|keystore|cifrat/i;
function pulito(x) {
  if (Array.isArray(x)) return x.map(pulito);
  if (x && typeof x === 'object') { const o = {}; for (const k in x) { if (VIETATI.test(k)) continue; o[k] = pulito(x[k]); } return o; }
  return x;
}
const r2 = x => typeof x === 'number' && isFinite(x) ? Math.round(x * 100) / 100 : null;
const media = L => L.length ? r2(L.reduce((s, x) => s + x, 0) / L.length) : null;

// riepilogo per strategia (e per strategia scelta dall'Opportunista), dalle operazioni chiuse
function riepilogo(diario) {
  const G = {};
  for (const d of diario) {
    const k = d.s + (d.sub && d.sub !== d.s ? ' › ' + d.sub : '') + ' · ' + d.tf + ' · ' + d.modo, g = G[k] = G[k] || {n: 0, vinte: 0, pnl: 0, pct: [], mfe: [], mae: [], slip: [], motivi: {}};
    g.n++; if (d.pnl > 0) g.vinte++; g.pnl += d.pnl || 0; g.pct.push(d.pnlPct);
    if (typeof d.mfe === 'number') g.mfe.push(d.mfe); if (typeof d.mae === 'number') g.mae.push(d.mae);
    if (d.i && typeof d.i.slipPct === 'number') g.slip.push(d.i.slipPct);
    const m = String(d.m || '—').replace(/\(.*\)/, '').trim(); g.motivi[m] = (g.motivi[m] || 0) + 1;
  }
  const out = {};
  for (const k in G) { const g = G[k];
    out[k] = {operazioni: g.n, vincentiPct: r2(g.vinte / g.n * 100), pnlUsd: r2(g.pnl), mediaPct: media(g.pct), peggiorePct: r2(Math.min(...g.pct)), migliorePct: r2(Math.max(...g.pct)),
      salitoMedioPct: media(g.mfe), scesoMedioPct: media(g.mae), slippageIngressoMedioPct: media(g.slip), uscite: g.motivi}; }
  return out;
}
function crea(S, extra) {
  extra = extra || {};
  const D = S.diario || [];
  const o = {
    app: 'AITOL · diagnosi per Claude', versione: BS.VERSIONE, creato: new Date(extra.ora || Date.now()).toISOString(), apk: extra.apk || null,
    leggimi: 'pnlPct/mfe/mae in % dall\'ingresso (mfe = fin dove è salito, mae = fin dove è sceso); i = mercato all\'ingresso (rsi, vol = volume × media, distE20 = distanza dalla media 20 in ATR, atrPct, adx, regime, score, slipPct); so = slippage di uscita %; c = candele; dur = ms.',
    mercato: S.mercato || {}, rete: extra.rete || null, sottofondo: extra.sottofondo || null,
    impostazioni: S.impostazioni,
    bots: (S.bots || []).map(b => ({id: b.id, nome: b.nome, modo: b.modo, acceso: b.acceso, strategia: b.strategia, tf: b.tf, opp: b.opp, lungo: b.lungo, smart: b.smart,
      ordine: b.ordine, uscite: b.uscite, soldi: b.soldi, universo: {tipo: b.universo.tipo, crypto: b.universo.lista.map(x => x.nome)},
      pnl: b.pnl, operazioni: b.nOp, vinte: b.vinte, blocco: b.blocco || '', smartOggi: b.sc || null, saltatiOggi: b.salti || null,
      posizioni: b.posizioni, ordiniLimite: b.ordini.map(x => ({nome: x.nome, tf: x.tf, livello: x.livello, t0: x.t0, scade: x.scade, toccato: x.toccato, stopP: x.stopP})), inVerifica: b.inCorso.length})),
    riepilogo: riepilogo(D),
    operazioni: D.slice(-300).map(d => Object.assign({}, d, {nome: BS.u.nome(d.sym)})),
    lab: S.lab ? {t: S.lab.t, migliore: S.lab.migliore || null, senzaStoria: S.lab.senzaStoria || null, opMedie: S.lab.opMedie || null,
      righe: (S.lab.righe || []).slice().sort((a, b) => (b.t || -99) - (a.t || -99)).slice(0, 30)} : null,
    log: (S.log || []).slice(-250).map(l => [new Date(l.t).toISOString().slice(5, 19), l.bot, l.tipo, l.testo])
  };
  return JSON.stringify(pulito(o));
}
BS.diagnosi = {crea, riepilogo, pulito};
})(globalThis.BS = globalThis.BS || {});
