/* m75-ctx.js — collega stato, fonte prezzi, esecutori, salvataggio e log in un "contesto" per il motore.
   Lo stesso contesto lo usano l'app e le prove (con fonte e storage finti). */
(function (BS) {
'use strict';
BS.creaCtx = function ({S, fonte, storage, esecutori, suLog}) {
  const sim = BS.ordini.creaSimulato(() => S.impostazioni.costi), rete = {};
  const ctx = {
    S, fonte,
    ora: () => fonte.ora(),
    esecutore: bot => (esecutori && esecutori[bot.modo]) || (bot.modo === 'sim' ? sim : null) || {reale: true, invia: async () => ({stato: 'fallito', errore: 'modalità reale non disponibile'}), verifica: async () => ({stato: 'incerto'})},
    salva: () => { if (storage) BS.stato.salva(storage, S, ctx.ora()); },
    log: (bot, testo, tipo) => { BS.stato.log(S, ctx.ora(), bot, testo, tipo); if (bot && /^⏭/.test(String(testo)) && BS.motore) BS.motore.contaSalto(bot, String(testo), ctx.ora()); if (suLog) suLog(); },
    // stato delle fonti (per la 🔔). Una fonte diventa ROSSA solo se l'errore dura 1 minuto o se in 5 minuti ci sono almeno 5 errori
    // (così un servizio che ogni tanto rifiuta una richiesta non riempie il log); torna verde appena una richiesta riesce.
    erroreRete: (chi, e) => { const m = String(e && e.message || e), t = Date.now(), r = rete[chi] = rete[chi] || {};
      if (BS.diagnosi) BS.diagnosi.errore(S, chi, t); if (/giro interrotto/.test(m)) return;   // interrotto da noi: non è colpa della fonte
      r.fail = (r.fail || []).filter(x => t - x < 5 * 60e3).concat([t]); r.failDa = r.failDa || t; r.msg = m; r.tErr = t;
      if (r.ok !== false && (t - r.failDa >= 60e3 || r.fail.length >= 5)) { r.ok = false; r.da = r.failDa; if (r.logT && t - r.logT < 10 * 60e3) return; r.logT = t; ctx.log(null, '📡 ' + chi + ': ' + m + (r.fail.length >= 5 ? ' (' + r.fail.length + ' errori in 5 min)' : '') + ' · riprovo da solo', 'avviso'); } },
    reset: () => { Object.keys(rete).forEach(k => delete rete[k]); },
    okRete: chi => { const t = Date.now(), r = rete[chi] = rete[chi] || {}; r.tOk = t; r.failDa = null;
      if (r.ok === false) { r.ok = true; r.msg = ''; if (t - (r.da || t) >= 60e3) ctx.log(null, '📡 ' + chi + ': di nuovo regolare', 'info'); }   // verde subito; riga di log solo se era rosso da almeno 1 minuto
      else if (r.ok !== false) r.ok = true; },
    erroriRete: () => Object.keys(rete).filter(k => rete[k].ok === false),
    statoRete: () => rete
  };
  return ctx;
};
})(globalThis.BS = globalThis.BS || {});
