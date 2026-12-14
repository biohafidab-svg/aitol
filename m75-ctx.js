/* m75-ctx.js — collega stato, fonte prezzi, esecutori, salvataggio e log in un "contesto" per il motore.
   Lo stesso contesto lo usano l'app e le prove (con fonte e storage finti). */
(function (BS) {
'use strict';
BS.creaCtx = function ({S, fonte, storage, esecutori, suLog}) {
  const sim = BS.ordini.creaSimulato(() => S.impostazioni.costi), errori = {};
  const ctx = {
    S, fonte,
    ora: () => fonte.ora(),
    esecutore: bot => (esecutori && esecutori[bot.modo]) || (bot.modo === 'sim' ? sim : null) || {reale: true, invia: async () => ({stato: 'fallito', errore: 'modalità reale non disponibile'}), verifica: async () => ({stato: 'incerto'})},
    salva: () => { if (storage) BS.stato.salva(storage, S, ctx.ora()); },
    log: (bot, testo, tipo) => { BS.stato.log(S, ctx.ora(), bot, testo, tipo); if (suLog) suLog(); },
    // errori di rete: una riga quando iniziano e una quando finiscono, non una a ogni giro
    erroreRete: (chi, e) => { const m = String(e && e.message || e); if (errori[chi] !== m) { errori[chi] = m; ctx.log(null, '📡 ' + chi + ': ' + m + ' · riprovo da solo', 'avviso'); } },
    okRete: chi => { if (errori[chi]) { delete errori[chi]; ctx.log(null, '📡 ' + chi + ': di nuovo raggiungibile', 'info'); } },
    erroriRete: () => Object.keys(errori)
  };
  return ctx;
};
})(globalThis.BS = globalThis.BS || {});
