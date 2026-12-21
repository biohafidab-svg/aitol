/* m70-stato.js — STATO SALVATO sul telefono (localStorage). Ogni salvataggio è una sola scrittura (non resta mai a metà);
   una copia di riserva (.prec) ogni 10 minuti: se lo stato principale è illeggibile si riparte da lì, senza cancellare nulla. */
(function (BS) {
'use strict';
const CHIAVE = 'botsemplice.v1', MAX_LOG = 400;

function nuovoStato(now) {
  return {v: 1, creato: now || 0, impostazioni: BS.impostazioniBase(), bots: [], log: [], seq: 1, mercato: {}, ultimoGiro: 0, diario: [], semafori: {}, nomi: {}};
}
// completa uno stato letto da disco con i campi nuovi (aggiornamenti dell'app) senza toccare quelli esistenti
function completa(S) {
  const base = BS.impostazioniBase();
  S.impostazioni = Object.assign(base, S.impostazioni || {});
  S.impostazioni.pausaBtc = Object.assign(base.pausaBtc, S.impostazioni.pausaBtc);
  S.impostazioni.costi = Object.assign(BS.impostazioniBase().costi, S.impostazioni.costi);
  S.impostazioni.reale = Object.assign(BS.impostazioniBase().reale, S.impostazioni.reale);
  S.impostazioni.telefono = Object.assign(BS.impostazioniBase().telefono, S.impostazioni.telefono);
  if (!Array.isArray(S.impostazioni.strategieSpente)) S.impostazioni.strategieSpente = [];
  if (S.impostazioni.labAuto === undefined) S.impostazioni.labAuto = true;
  // posizioni aperte prima dei limiti: obiettivo al massimo 2 volte il rischio iniziale (non c'è l'ATR salvato)
  (S.bots || []).forEach(b => (b.posizioni || []).forEach(p => { if (p.obCorretto || p.atr0 > 0) return; p.obCorretto = true;   // solo posizioni aperte prima dei limiti (non hanno atr0)

    const r = p.entry - (p.stop0 || p.stop); if (r > 0 && p.obiettivo > p.entry + 2 * r) p.obiettivo = p.entry + 2 * r; }));
  (S.bots || []).forEach(b => { const N = BS.config.nuovoBot(); if (!b.smart) b.smart = N.smart; else Object.keys(N.smart).forEach(k => { if (b.smart[k] === undefined) b.smart[k] = N.smart[k]; }); if (!b.lungo) b.lungo = N.lungo; });
  const PUMP_ERR = 'sol:pumpCmXqMfrsAkQ5r49WJJnRayYRqmXz6ae8H7H9Dfn';   // indirizzo di PUMP scritto male nella 2.3.22
  (S.bots || []).forEach(b => { if (b.universo) b.universo.lista = b.universo.lista.filter(x => x.sym !== PUMP_ERR); });
  if (S.binanceDi) delete S.binanceDi[PUMP_ERR.slice(4)];
  (S.bots || []).forEach(b => { if (b.regimeBtc !== 'lento' && b.regimeBtc !== 'rapido') b.regimeBtc = 'rapido'; });
  if (S.semafori) Object.keys(S.semafori).forEach(m => { const x = S.semafori[m]; if (x && x.livello === 'rosso' && (x.motivi || []).some(t => /non trovato su Jupiter/.test(t))) delete S.semafori[m]; });   // vecchi 🔴 «non trovato» (es. PUMP): si ricontrollano
  if (!S.grassVia) { S.grassVia = true;   // GRASS non è su Binance: i bot la saltavano a ogni giro
    (S.bots || []).forEach(b => { if (b.universo && b.universo.tipo === 'eco') b.universo.lista = b.universo.lista.filter(x => x.sym !== 'sol:Grass7B4RdKfBCjTKgSqnXkqjwiGvQyFbuSCUJr3XXjs'); }); }
  if ((S.ecoV || 0) < 2) { S.ecoV = 2;   // nuovi token Solana dell'ecosistema: aggiunti UNA volta (se poi li togli, restano tolti)
    (S.bots || []).forEach(b => { if (b.universo && b.universo.tipo === 'eco') BS.UNIVERSI.eco.lista.forEach(x => { if (!b.universo.lista.some(y => y.sym === x.sym)) b.universo.lista.push(Object.assign({}, x)); }); }); }
  (S.bots || []).forEach(b => { if (b.uscite && b.uscite.trailing && b.uscite.trailing.libero === undefined) b.uscite.trailing.libero = b.modo !== 'reale'; });
  (S.bots || []).forEach(b => { if (b.uscite && b.uscite.prot === undefined) { const N = BS.config.nuovoBot().uscite; b.uscite.prot = b.modo === 'reale' ? 'pct' : 'atr';
      Object.assign(b.uscite.pareggio, {attivaAtr: N.pareggio.attivaAtr}, b.uscite.pareggio); Object.assign(b.uscite.trailing, {attivaAtr: N.trailing.attivaAtr, distAtr: N.trailing.distAtr}, b.uscite.trailing); } });
  (S.bots || []).forEach(b => { if (b.ordine && b.ordine.scadenzaOre === undefined) { b.ordine.scadenzaOre = 4; delete b.ordine.scadenzaCandele; } if (!b.opp) b.opp = {tfs: ['15m', '1h', '4h']}; });
  if (!S.impostazioni.aspetto || typeof S.impostazioni.aspetto !== 'object') S.impostazioni.aspetto = {};
  if (!Array.isArray(S.impostazioni.iniettate)) S.impostazioni.iniettate = [];
  S.diario = Array.isArray(S.diario) ? S.diario : []; S.semafori = S.semafori || {}; S.nomi = S.nomi || {};
  Object.assign(BS.nomi, S.nomi);   // nomi delle crypto solo-Solana (per mostrarli; si compra sempre tramite indirizzo)
  S.bots = Array.isArray(S.bots) ? S.bots : []; S.log = Array.isArray(S.log) ? S.log : []; S.mercato = S.mercato || {};
  S.bots.forEach(b => { ['posizioni', 'ordini', 'inCorso'].forEach(k => { if (!Array.isArray(b[k])) b[k] = []; }); b.cool = b.cool || {}; b.ultimaCandela = b.ultimaCandela || {}; });
  // timeframe non accettato dalla strategia (es. 🧠 Claude su 4h): lo porto su quello giusto e lo scrivo nel log
  S.bots.forEach(b => { const da = BS.config.sistemaTf(b); if (da) { b.ultimaCandela = {}; (S.log = S.log || []).push({t: Date.now(), bot: b.id, testo: '🕐 timeframe ' + da + ' non accettato da ' + ((BS.strategie.ELENCO[b.strategia] || {}).nome || b.strategia) + ': portato a ' + b.tf, tipo: 'avviso'}); } });
  return S;
}
function leggi(storage, chiave) {
  const t = storage.getItem(chiave); if (!t) return null;
  const S = JSON.parse(t); if (!S || S.v !== 1 || !Array.isArray(S.bots)) throw new Error('formato sconosciuto');
  return completa(S);
}
// {S, avviso}: avviso non vuoto se è servita la copia di riserva
function carica(storage, now) {
  try { const S = leggi(storage, CHIAVE); if (S) return {S, avviso: ''}; }
  catch (e) {
    try { const S = leggi(storage, CHIAVE + '.prec'); if (S) return {S, avviso: 'Lo stato salvato era illeggibile: ripristinata la copia di riserva più recente.'}; } catch (e2) {}
    try { storage.setItem(CHIAVE + '.rotto.' + (now || 0), storage.getItem(CHIAVE)); } catch (e3) {}
    return {S: nuovoStato(now), avviso: 'Lo stato salvato era illeggibile: conservato a parte, ripartito da zero.'};
  }
  return {S: nuovoStato(now), avviso: ''};
}
const riserve = new WeakMap();   // ultima copia di riserva, per ogni storage
function salva(storage, S, now) {
  const ultimaRiserva = riserve.get(storage) || 0;
  S.tSalvato = now || Date.now();   // per sapere quale copia è più recente (motore nel servizio o pagina)
  if (BS.nomi) S.nomi = Object.fromEntries(Object.entries(BS.nomi).filter(([k]) => String(k).startsWith('sol:')));
  const t = JSON.stringify(S, (k, v) => k === '_visti' ? undefined : typeof v === 'bigint' ? v.toString() : v);   // un BigInt non deve mai bloccare il salvataggio
  storage.setItem(CHIAVE, t);
  if (!ultimaRiserva || (now || 0) - ultimaRiserva > 600e3) { try { storage.setItem(CHIAVE + '.prec', t); riserve.set(storage, now || 1); } catch (e) {} }
}
function log(S, now, bot, testo, tipo) {
  S.log.push({t: now, bot: bot ? bot.id : 0, testo: String(testo), tipo: tipo || 'info'});
  if (S.log.length > MAX_LOG) S.log.splice(0, S.log.length - MAX_LOG);
}
function esporta(S) { return JSON.stringify({app: 'bot-semplice', versione: BS.VERSIONE, esportato: new Date().toISOString(), stato: S}, null, 1); }
function importa(testo) {
  let o; try { o = JSON.parse(testo); } catch (e) { throw new Error('file non leggibile (non è JSON)'); }
  const S = o && o.app === 'bot-semplice' ? o.stato : o;
  if (!S || S.v !== 1 || !Array.isArray(S.bots)) throw new Error('non è un backup di Bot semplice');
  return completa(S);
}
// aggiunge allo stato S i bot di un altro stato R (copia recuperata) con id nuovi; le loro operazioni chiuse vengono con loro
function unisci(S, R) {
  const u = BS.u, mappa = {};
  (R.bots || []).forEach(b => {
    const nb = u.copia(b); mappa[b.id] = nb.id = S.seq++;
    ['posizioni', 'ordini'].forEach(k => (nb[k] || []).forEach(x => { x.id = S.seq++; }));
    delete nb.pacchetto; S.bots.push(nb);
  });
  S.diario = (S.diario || []).concat((R.diario || []).filter(d => mappa[d.b]).map(d => Object.assign({}, d, {b: mappa[d.b]}))).sort((a, b) => (a.t || 0) - (b.t || 0));
  return Object.keys(mappa).length;
}
const RECUPERO = CHIAVE + '.recupero';
BS.stato = {CHIAVE, RECUPERO, nuovoStato, carica, salva, log, esporta, importa, completa, unisci};
})(globalThis.BS = globalThis.BS || {});
