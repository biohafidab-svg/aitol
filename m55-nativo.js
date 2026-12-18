/* m55-nativo.js — ponte verso la parte Android (solo nell'APK; nel browser tutto resta com'era).
   Servizio in sottofondo, notifiche del telefono, backup in Download o condiviso, Keystore per lo sblocco automatico del wallet. */
(function (BS) {
'use strict';
const cap = () => globalThis.Capacitor;
const presente = () => { const c = cap(); return !!(c && typeof c.isNativePlatform === 'function' && c.isNativePlatform()); };
async function chiama(metodo, opz) {
  const c = cap(); if (!presente()) throw new Error('solo nell\'app Android');
  if (typeof c.nativePromise === 'function') return c.nativePromise('AitolNativo', metodo, opz || {});
  const p = c.Plugins && c.Plugins.AitolNativo; if (p && typeof p[metodo] === 'function') return p[metodo](opz || {});
  throw new Error('parte Android non raggiungibile');
}
// quali righe del log diventano notifiche. modo: 'off' | 'reale' (solo bot in reale + avvisi generali) | 'tutte'
function daNotificare(testo, tipo, bot, modo) {
  if (modo === 'off') return false;
  if (bot && bot.modo !== 'reale' && modo !== 'tutte') return false;
  if (tipo === 'compra' || tipo === 'vinta' || tipo === 'persa') return true;
  return tipo === 'avviso' && /^(⏳|⚠️|❌|📥|🔴|🛑|⛔|🔐)/u.test(String(testo || ''));
}
BS.nativo = {
  richiesta: o => chiama('richiesta', o),
  presente, chiama, daNotificare,
  info: () => chiama('info'),
  servizioLocale: () => chiama('servizioLocale'),
  avviaServizio: sec => chiama('avviaServizio', {periodoSec: sec}),
  fermaServizio: () => chiama('fermaServizio'),
  aggiornaServizio: (testo, sec, giroOk) => chiama('aggiornaServizio', Object.assign({testo, giroOk: !!giroOk}, sec ? {periodoSec: sec} : {})),
  postazione: on => chiama('postazione', {on: !!on}),
  batteria: () => chiama('batteria'),
  apriImpostazione: tipo => chiama('apriImpostazione', {tipo}),
  permessoNotifiche: () => chiama('permessoNotifiche'),
  notifica: (titolo, testo) => chiama('notifica', {titolo, testo}),
  salvaFile: (nome, testo) => chiama('salvaFile', {nome, testo}),
  condividiFile: (nome, testo) => chiama('condividiFile', {nome, testo}),
  ksSalva: (seg, pub) => chiama('ksSalva', {dati: BS.u.b64enc(seg), pub}),
  ksLeggi: async () => { const r = await chiama('ksLeggi'); return r && r.dati ? {seg: BS.u.b64dec(r.dati), pub: r.pub} : null; },
  ksCancella: () => chiama('ksCancella'),
  controllaAggiornamento: () => chiama('controllaAggiornamento'),
  installaAggiornamento: url => chiama('installaAggiornamento', {url}),
  // numero di build dal nome della versione pubblicata: «v2.2.57» → 57 (è il versionCode dell'APK)
  numeroTag: tag => { const m = /^v\d+\.\d+\.(\d+)$/.exec(String(tag || '')); return m ? +m[1] : 0; }
};
})(globalThis.BS = globalThis.BS || {});
