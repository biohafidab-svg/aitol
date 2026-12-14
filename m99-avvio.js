/* m99-avvio.js — avvio dell'app: carica lo stato, collega le fonti (Binance, GeckoTerminal, Jupiter, nodo Solana),
   registra le strategie iniettate, prepara gli esecutori (simulato sempre, reale solo con il wallet sbloccato),
   fa girare il motore a ritmo fisso e subito al ritorno nell'app. */
(function (BS) {
'use strict';
const UI = BS.ui;
let erroreSalvataggio = '';
// storage protetto: se il telefono rifiuta di salvare (memoria piena, navigazione privata) lo dice una volta, senza bloccare il bot
const storage = {
  getItem: k => { try { return localStorage.getItem(k); } catch (e) { return null; } },
  setItem: (k, v) => { try { localStorage.setItem(k, v); erroreSalvataggio = ''; } catch (e) { if (!erroreSalvataggio) { erroreSalvataggio = e.message || 'errore'; UI.avvisa('⚠ Non riesco a salvare sul telefono: ' + erroreSalvataggio); } } }
};
const car = BS.stato.carica(storage, Date.now());
const A = BS.app = {S: car.S, storage, ctx: null, timer: 0, prezzi: {}, wallet: null, esecutori: {}};
const I = () => A.S.impostazioni;
// nodo Solana e chiave Jupiter letti al momento (se li cambi in Impostazioni valgono subito)
let rpc0 = null, rpcUrl = '';
const rpc = new Proxy({}, {get: (_, k) => { const url = I().reale.rpc; if (!rpc0 || url !== rpcUrl) { rpc0 = BS.reale.creaRpc({url}); rpcUrl = url; } return rpc0[k]; }});
const chiaveJup = () => I().reale.jupKey;
const tok = BS.dex.creaJupTokens({chiave: chiaveJup}), jup = BS.reale.creaJupiter({chiave: chiaveJup}), gecko = BS.dex.creaGecko({ora: () => binance.ora()});
const binance = BS.dati.creaFonteBinance();
const fonte = BS.dex.creaFonte({binance, gecko, jup: tok});
A.fonte = fonte; A.deps = {tok, jup, rpc};
// ultimi prezzi visti (solo per la grafica: ordini limite, grafico crypto)
const prezziVeri = fonte.prezzi; fonte.prezzi = async syms => { const p = await prezziVeri(syms); Object.assign(A.prezzi, p); return p; };

// esecutore reale: con il wallet sbloccato firma; bloccato, verifica gli ordini incerti (serve solo il nodo) ma non firma niente
A.collegaReale = function () {
  const bl = BS.wallet.salvato(storage), getCfg = () => I().reale;
  if (A.wallet) { A.esecutori.reale = BS.reale.creaReale({rpc, jup, wallet: A.wallet, getCfg, log: t => A.ctx.log(null, t, 'avviso')}); return; }
  const verif = bl ? BS.reale.creaReale({rpc, jup, wallet: {pubkey: bl.pub, firma: async () => { throw new Error('wallet bloccato'); }}, getCfg}) : null;
  const msg = bl ? 'wallet bloccato: sbloccalo nella pagina REALE' : 'manca il wallet del bot (pagina REALE)';
  A.esecutori.reale = {reale: true, preflight: async () => msg, invia: async () => ({stato: 'fallito', errore: msg}), verifica: async o => verif ? verif.verifica(o) : {stato: 'incerto'}};
};
let occupato = false;
function collega() { A.ctx = BS.creaCtx({S: A.S, fonte, storage, esecutori: A.esecutori}); A.collegaReale(); BS.iniettate.carica(A.S); }
A.salva = () => A.ctx.salva();
A.giroOra = async function () {
  if (occupato) return; occupato = true;
  try {
    await fonte.sincOra().catch(e => A.ctx.erroreRete('ora del server', e));
    await BS.motore.giro(A.ctx);
    await BS.universi.aggiorna(A.ctx, A.deps).catch(e => A.ctx.erroreRete('universi', e));
  }
  catch (e) { A.ctx.log(null, '❌ errore: ' + (e && e.message || e), 'avviso'); }
  finally { occupato = false; UI.aggiorna(); if (UI.radarCampiona) UI.radarCampiona().then(() => {}, () => {}); }
};
A.riavviaTimer = () => { clearInterval(A.timer); A.timer = setInterval(A.giroOra, A.S.impostazioni.cicloSec * 1000); };
A.sostituisci = S => { A.S = S; collega(); A.salva(); UI.render(); A.giroOra(); };
collega();
UI.avviaEventi();
UI.render();
if (!A.S.impostazioni.guidaFatta && !A.S.bots.length) UI.guida.apri();
if (car.avviso) UI.info('Attenzione', car.avviso);
if (A.S.bots.some(b => b.modo === 'reale' && (b.posizioni.length || b.inCorso.length))) setTimeout(() => UI.avvisa('🔐 Hai posizioni REALI: sblocca il wallet (pagina REALE) perché il bot possa venderle'), 1500);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') A.giroOra(); });
A.riavviaTimer();
A.giroOra();
})(globalThis.BS = globalThis.BS || {});
