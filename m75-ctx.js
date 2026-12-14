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
    log: (bot, testo, tipo) => { BS.stato.log(S, ctx.ora(), bot, testo, tipo); if (suLog) suLog(); },
    // stato delle fonti (per la 🔔): una riga di log quando un errore inizia e una quando finisce, non una a ogni giro
    erroreRete: (chi, e) => { const m = String(e && e.message || e), t = Date.now(), r = rete[chi] = rete[chi] || {};
      if (r.ok !== false || r.msg !== m) { if (r.ok !== false) r.da = t; r.ok = false; r.msg = m; ctx.log(null, '📡 ' + chi + ': ' + m + ' · riprovo da solo', 'avviso'); } r.tErr = t; },
    okRete: chi => { const r = rete[chi] = rete[chi] || {}, prima = r.ok === false; r.ok = true; r.tOk = Date.now(); r.msg = ''; if (prima) ctx.log(null, '📡 ' + chi + ': di nuovo raggiungibile', 'info'); },
    erroriRete: () => Object.keys(rete).filter(k => rete[k].ok === false),
    statoRete: () => rete
  };
  return ctx;
};
})(globalThis.BS = globalThis.BS || {});
