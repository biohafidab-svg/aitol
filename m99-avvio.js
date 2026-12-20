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
  setItem: (k, v) => { if (k === 'botsemplice.wallet' && BS.app && BS.app.motore) BS.app.motore.manda({tipo: 'chiave', k, v}); try { localStorage.setItem(k, v); erroreSalvataggio = ''; } catch (e) { if (!erroreSalvataggio) { erroreSalvataggio = e.message || 'errore'; UI.avvisa('⚠ Non riesco a salvare sul telefono: ' + erroreSalvataggio); } } }
};
const car = BS.stato.carica(storage, Date.now());
// copia automatica da recuperare: se la riserva (.prec) ha più bot dello stato attuale, la metto da parte una volta sola
// (v2.3.38 poteva sostituire i bot con lo stato vuoto del motore nuovo; Impostazioni → Avanzate → Backup → ♻️)
try { const r = localStorage.getItem(BS.stato.CHIAVE + '.prec'), R = r ? JSON.parse(r) : null;
  if (R && Array.isArray(R.bots) && R.bots.length > car.S.bots.length && !localStorage.getItem(BS.stato.RECUPERO)) localStorage.setItem(BS.stato.RECUPERO, r); } catch (e) { /* niente */ }
const A = BS.app = {S: car.S, storage, ctx: null, timer: 0, prezzi: {}, wallet: null, esecutori: {}};
const I = () => A.S.impostazioni;
// nodo Solana e chiave Jupiter letti al momento (se li cambi in Impostazioni valgono subito)
let rpc0 = null, rpcUrl = '';
const rpc = new Proxy({}, {get: (_, k) => { const url = I().reale.rpc; if (!rpc0 || url !== rpcUrl) { rpc0 = BS.reale.creaRpc({url}); rpcUrl = url; } return rpc0[k]; }});
const chiaveJup = () => I().reale.jupKey;
const tok = BS.dex.creaJupTokens({chiave: chiaveJup}), jup = BS.reale.creaJupiter({chiave: chiaveJup}), gecko = BS.dex.creaGecko({ora: () => binance.ora()});
const binance = BS.dati.creaFonteBinance();
const fonte = BS.dex.creaFonte({binance, gecko, jup: tok});
A.S.binanceDi = A.S.binanceDi || {}; BS.dex.MAPPA = A.S.binanceDi;   // token Solana → coppia Binance (salvata nello stato)
A.fonte = fonte; A.deps = {tok, jup, rpc, fonte};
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
// una chiamata ad Android con un tempo massimo: con la pagina nascosta la risposta può non arrivare mai
const conTempo = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('Android non risponde')), ms))]);
let occupato = false, ultimoGiroT = 0, giroInizio = 0;
const notificati = {};
function collega() {
  A.ctx = BS.creaCtx({S: A.S, fonte, storage, esecutori: A.esecutori}); A.collegaReale(); BS.iniettate.carica(A.S);
  A.ctx.protezione = BS.protezione.crea({wallet: () => A.wallet, rpc, chiave: chiaveJup});   // 🛡 ordini di protezione su Jupiter per le posizioni reali
  // diagnosi 2: preventivo Jupiter (senza comprare) per misurare il costo vero degli acquisti simulati
  A.ctx.preventivo = async (mint, dec, usd) => { if (!(usd >= 1)) return null;
    const q = await jup.ordine({inMint: BS.reale.USDC, outMint: mint, amountRaw: Math.round(usd * 1e6)}); if (!q.ok) return {errore: q.errore};
    const qty = Number(q.outRaw) / Math.pow(10, dec || 0); return qty > 0 ? {eff: usd / qty, impatto: q.impattoPct, feeBps: q.feeBps} : null; };
  BS.strategie.mod = A.S.impostazioni.paramStrategie; BS.strategie.impostaSpente(A.S.impostazioni.strategieSpente);
  // notifiche del telefono (solo APK): stesse righe del log, filtrate; la stessa riga al massimo una volta ogni 30 minuti
  const log0 = A.ctx.log;
  A.ctx.log = (bot, testo, tipo) => {
    log0(bot, testo, tipo);
    if (!BS.nativo.presente() || !BS.nativo.daNotificare(testo, tipo, bot, A.S.impostazioni.telefono.notifiche)) return;
    const k = String(testo).replace(/[\d.,]+/g, '#'), t = Date.now(); if (notificati[k] && t - notificati[k] < 30 * 60e3) return; notificati[k] = t;
    BS.nativo.notifica('AITOL' + (bot ? ' · ' + bot.nome : ''), String(testo)).catch(() => {});
  };
  if (UI.applicaAspetto) UI.applicaAspetto();
}
// ---- solo APK: servizio in sottofondo e sblocco con il Keystore ----
// ---- solo APK: aggiornamento con un tocco (versione pubblicata su GitHub) ----
A.controllaAggiornamento = async manuale => {
  if (!BS.nativo.presente()) return;
  try {
    const [inf, r] = await Promise.all([BS.nativo.info(), BS.nativo.controllaAggiornamento()]), n = BS.nativo.numeroTag(r.tag);
    UI.V.nativoInfo = inf; UI.V.agg = n > (+inf.codice || 0) && r.url ? {tag: r.tag, url: r.url} : null; UI.V.aggErr = '';
    if (manuale) UI.avvisa(UI.V.agg ? '⬆ disponibile ' + r.tag : '✓ hai già l\'ultima versione (' + (inf.versione || '') + ')', true);
  } catch (e) { UI.V.aggErr = e.message; if (manuale) UI.avvisa(e.message); }
  UI.render();
};
setInterval(() => A.controllaAggiornamento(false), 6 * 3600e3);
A.leggiInfoNativo = async () => { if (!BS.nativo.presente()) return; try { UI.V.nativoInfo = await BS.nativo.info(); UI.aggiorna(); } catch (e) { /* niente */ } };
A.servizio = async () => {
  if (!BS.nativo.presente()) return;
  if (A.S.impostazioni.telefono.sottofondo) { await BS.nativo.permessoNotifiche().catch(() => {}); await BS.nativo.avviaServizio(A.S.impostazioni.cicloSec); A.ctx.log(null, '🔋 servizio in sottofondo avviato · un giro ogni ' + A.S.impostazioni.cicloSec + ' s', 'info'); }
  else await BS.nativo.fermaServizio();
  A.leggiInfoNativo();
};
A.giroDaServizio = () => {
  try { localStorage.setItem('aitol_giroServ', String(Date.now())); } catch (e) {}
  controllaBloccato();
  if (Date.now() - ultimoGiroT >= A.S.impostazioni.cicloSec * 1000 - 3000) A.giroOra();
};
// al rientro: confronto tra i battiti del servizio Android e i giri fatti dalla pagina, per capire DOVE si ferma il sottofondo
let infoPrima = null;
async function diagnosiSottofondo(rientro) {
  if (!BS.nativo.presente() || !A.S.impostazioni.telefono.sottofondo) return;
  let inf; try { inf = await BS.nativo.info(); } catch (e) { return; }
  UI.V.nativoInfo = inf;
  // 🔎 chiusure dell'app registrate da Android (motivo ufficiale) e ⏰ interventi della sveglia, ognuno una volta sola nel log
  try {
    const visto = +(localStorage.getItem('aitol_chiusuraVista') || 0), quando = t => new Date(t).toLocaleString('it-IT', {day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'});
    const nuove = (inf.chiusure || []).filter(x => x.t > visto).sort((a, b) => a.t - b.t);
    nuove.forEach(x => A.ctx.log(null, '🔎 Android ha chiuso AITOL il ' + quando(x.t) + ': ' + x.motivo + (x.dettaglio ? ' (' + x.dettaglio + ')' : '') + (x.memoriaKb ? ' · memoria usata ' + Math.round(x.memoriaKb / 1024) + ' MB' : ''), x.codice === 10 || x.codice === 11 || x.codice === 16 ? 'info' : 'avviso'));
    const vr = +(localStorage.getItem('aitol_rianimazioneVista') || 0);
    if (inf.ultimaRianimazione > vr) A.ctx.log(null, '⏰ la sveglia di Android è intervenuta il ' + quando(inf.ultimaRianimazione) + ' (' + (inf.motivoRianimazione || '?') + ')' + (inf.sopra ? ' e ha riaperto l\'app' : ' · per riaprire l\'app da sola serve il permesso «mostra sopra altre app»'), 'avviso');
    localStorage.setItem('aitol_chiusuraVista', String(Math.max(visto, ...(inf.chiusure || []).map(x => x.t), 0)));
    localStorage.setItem('aitol_rianimazioneVista', String(Math.max(vr, inf.ultimaRianimazione || 0)));
  } catch (e) { /* niente */ }
  if (rientro && infoPrima) {
    const giri = +(localStorage.getItem('aitol_giriFatti') || 0) - (infoPrima.giri || 0), dur = +(localStorage.getItem('aitol_giroDurata') || 0);
    const nb = inf.battiti - infoPrima.battiti, ug = +(localStorage.getItem('aitol_giroServ') || 0), f = t => t ? new Date(t).toLocaleTimeString('it-IT', {hour: '2-digit', minute: '2-digit'}) : '—';
    const fuori = Date.now() - infoPrima.t;
    if (fuori > 5 * 60e3 && A.motore && A.motore.attivo) {   // 🧠 i giri li fa il motore nel servizio: conto quelli
      const gm = (inf.giriMotore || 0) - (infoPrima.giriMotore || 0), att = Math.floor(fuori / (A.S.impostazioni.cicloSec * 1000));
      A.ctx.log(null, '🔋 sottofondo: fuori ' + Math.round(fuori / 60e3) + ' min · giri del motore nel servizio ' + gm + ' su ~' + att + (gm >= att * 0.5 ? ' → regolare' : ' → pochi giri (rete lenta o telefono che rallenta Node.js)'), gm >= att * 0.5 ? 'info' : 'avviso');
    } else if (fuori > 5 * 60e3) {
      const atteso = Math.floor(fuori / (A.S.impostazioni.cicloSec * 1000));
      const esito = !inf.servizio && nb < atteso * 0.5 ? 'il servizio è stato CHIUSO da Android (impostazioni batteria del telefono)'
        : nb >= atteso * 0.5 && (!ug || Date.now() - ug > 10 * 60e3) ? 'il servizio era VIVO ma la pagina del bot era ferma'
        : nb >= atteso * 0.5 && giri < atteso * 0.3 ? 'servizio e pagina vivi ma i giri si completavano raramente (pagina rallentata)'
        : nb < atteso * 0.5 ? 'il servizio batteva a rilento (Android lo ha rallentato)' : 'tutto regolare';
      A.ctx.log(null, '🔋 diagnosi sottofondo: fuori ' + Math.round(fuori / 60e3) + ' min · battiti del servizio ' + nb + ' su ~' + atteso + ' attesi (ultimo ' + f(inf.ultimoBattito) + ') · chiamate alla pagina fino alle ' + f(ug) + ' · giri COMPLETATI ' + giri + ' (ultimo durato ' + Math.round(dur / 1000) + ' s)' + ' · servizio ora ' + (inf.servizio ? 'attivo' : 'NON attivo') + ' · ' + (inf.produttore || '') + ' → ' + esito, esito === 'tutto regolare' ? 'info' : 'avviso');
    }
  }
  if (!rientro && !infoPrima && inf.ultimoBattito && Date.now() - inf.ultimoBattito > 10 * 60e3)
    A.ctx.log(null, '🔋 diagnosi sottofondo: l\'app era stata CHIUSA del tutto · ultimo battito del servizio alle ' + new Date(inf.ultimoBattito).toLocaleTimeString('it-IT', {hour: '2-digit', minute: '2-digit'}) + ' · ' + (inf.produttore || '') + ' → Android ha chiuso AITOL (impostazioni batteria / avvio automatico del telefono)', 'avviso');
  infoPrima = Object.assign({t: Date.now(), giri: +(localStorage.getItem('aitol_giriFatti') || 0)}, inf);
}
document.addEventListener('visibilitychange', () => diagnosiSottofondo(document.visibilityState === 'visible'));
// ⏰ ALLARMI: notifica del telefono (anche con le notifiche normali spente), al massimo una volta ogni 6 ore per tipo.
// «bot fermo da 1 ora» lo controlla la parte Android (la pagina in quel caso è bloccata e non potrebbe avvisare).
const allarmeT = {}, senzaProt = {}; let solT = 0;
function allarme(k, testo) {
  const t = Date.now(); if (allarmeT[k] && t - allarmeT[k] < 6 * 3600e3) return; allarmeT[k] = t;
  A.ctx.log(null, testo, 'avviso');
  if (BS.nativo.presente()) BS.nativo.notifica('AITOL ⚠ allarme', testo.replace(/^⏰ /, '')).catch(() => {});
}
async function allarmi() {
  const S = A.S, now = Date.now(), reali = S.bots.filter(b => b.modo === 'reale');
  if (!reali.length) return;
  const visti = new Set();
  if (S.impostazioni.reale.protezioneJup) reali.forEach(b => b.posizioni.forEach(p => {
    visti.add(p.id); const ok = p.prot && p.prot.stato === 'attiva';
    if (ok) { delete senzaProt[p.id]; return; }
    senzaProt[p.id] = senzaProt[p.id] || now;
    if (now - senzaProt[p.id] > 15 * 60e3 && !(allarmeT['p' + p.id] && now - allarmeT['p' + p.id] < 6 * 3600e3)) allarme('p' + p.id, '⏰ ' + b.nome + ' · ' + p.nome + ': posizione REALE senza protezione Jupiter da ' + Math.round((now - senzaProt[p.id]) / 60e3) + ' min' + (p.prot && p.prot.motivo ? ' (' + p.prot.motivo + ')' : '') + ' · lo stop lo controlla solo l\'app');
  }));
  Object.keys(senzaProt).forEach(k => { if (!visti.has(+k)) delete senzaProt[k]; });
  const bl = BS.wallet.salvato(storage);
  if (bl && now - solT > 30 * 60e3) { solT = now;
    try { const sol = Number(await rpc.saldoSol(bl.pub)) / 1e9, ris = S.impostazioni.reale.riservaSol;
      if (sol < ris * 2) allarme('sol', '⏰ SOL per le commissioni quasi finiti: ' + sol.toFixed(4) + ' SOL (riserva ' + ris + ')' + (sol < ris ? ' · il bot NON compra più' : '') + ' · deposita un po\' di SOL'); } catch (e) {} }
}
function statoServizio(giroOk) {
  if (!BS.nativo.presente() || !A.S.impostazioni.telefono.sottofondo) return;
  const B = A.S.bots, acc = B.filter(b => b.acceso).length, ap = B.reduce((a, b) => a + b.posizioni.length, 0), re = B.some(b => b.modo === 'reale');
  const t = 'ultimo giro ' + new Date().toLocaleTimeString('it-IT', {hour: '2-digit', minute: '2-digit'}) + ' · ' + acc + ' bot accesi · ' + ap + ' posizioni aperte' + (re ? (A.wallet ? ' · wallet sbloccato' : ' · 🔐 wallet BLOCCATO') : '');
  BS.nativo.aggiornaServizio(t, A.S.impostazioni.cicloSec, giroOk).catch(() => {});
}
async function sbloccoKeystore() {
  const bl = BS.wallet.salvato(storage); if (!BS.nativo.presente() || !A.S.impostazioni.reale.keystore || !bl || A.wallet) return;
  try {
    const r = await BS.nativo.ksLeggi(); if (!r) { A.S.impostazioni.reale.keystore = false; return; }
    const copia = A.motore ? new Uint8Array(r.seg) : null;
    const w = await BS.wallet.daSegreto(r.seg, bl.pub);
    if (copia) { A.motoreWallet(copia); copia.fill(0); }
    const g = await rpc.genesi().catch(() => null); if (g && g !== BS.reale.GENESIS) { A.ctx.log(null, '⛔ nodo RPC non è Solana mainnet: sblocco automatico annullato', 'avviso'); return; }
    A.wallet = w; A.collegaReale(); A.ctx.log(null, '🔓 wallet sbloccato dal Keystore', 'info'); UI.render();
  } catch (e) { A.ctx.log(null, '🔐 sblocco automatico non riuscito: ' + e.message + ' · sblocca con la password', 'avviso'); }
}
A.salva = () => A.ctx.salva();
// MAI DUE GIRI INSIEME: un giro bloccato oltre 3 minuti viene INTERROTTO (tutte le sue richieste in sospeso si annullano subito)
// e il successivo parte solo quando quello vecchio è davvero finito. Se dopo altri 3 minuti non è ancora finito, sblocco comunque.
let interrotto = false, gen = 0;   // gen: numero del giro attuale; un giro abbandonato non tocca più niente quando finalmente finisce
function controllaBloccato() {
  if (!occupato) return; const d = Date.now() - giroInizio;
  if (d > 180e3 && !interrotto && BS.u.giro.c) { interrotto = true; BS.u.giro.c.abort(); A.ctx.log(null, '⚠️ giro bloccato da oltre 3 minuti (rete che non risponde): lo interrompo', 'avviso'); }
  else if (d > 360e3) { gen++; occupato = false; BS.u.giro.c = null; A.ctx.log(null, '⚠️ il giro interrotto non si è chiuso: lo abbandono (si fermerà da solo appena la rete risponde, senza comprare né vendere)', 'avviso'); }
}
setInterval(controllaBloccato, 30e3);
// prova veloce della rete a inizio giro: se non risponde né Binance né Jupiter, salto il giro con UNA sola riga (niente fonti rosse)
let reteGiu = 0;
async function reteOk() {
  try { await fonte.ping(); if (reteGiu) { A.ctx.log(null, '📶 rete di nuovo disponibile dopo ' + Math.max(1, Math.round((Date.now() - reteGiu) / 60e3)) + ' min', 'info'); reteGiu = 0; } return true; }
  catch (e) {
    if (!reteGiu) { reteGiu = Date.now(); let st = ''; try { const r = BS.nativo.presente() ? (await conTempo(BS.nativo.info(), 5000)).rete : null; if (r) st = ' · telefono: ' + (r.connessa ? 'connesso (' + r.tipo + ')' + (r.validata ? '' : ', internet NON verificato') : 'NESSUNA rete') + (r.risparmioDati === 'acceso' ? ', risparmio dati acceso' : '') + (r.sonnoProfondo ? ', sonno profondo' : '') + (r.risparmioEnergia ? ', risparmio energia' : '') + (r.schermoAcceso === false ? ', schermo spento' : ''); } catch (e2) {}
      A.ctx.log(null, '📵 rete non disponibile (né Binance né Jupiter rispondono): salto i giri finché non torna' + st, 'avviso'); }
    return false;
  }
}
A.giroOra = async function () {
  controllaBloccato();
  if (occupato) return; occupato = true; giroInizio = Date.now(); interrotto = false; BS.u.giro.c = new AbortController(); const mio = ++gen;
  let esito = 'ok', rete = null;
  try {
    if (!(await reteOk())) { esito = 'saltato'; try { if (BS.nativo.presente()) rete = (await conTempo(BS.nativo.info(), 5000)).rete || null; } catch (e) {} return; }
    await fonte.sincOra().catch(e => A.ctx.erroreRete('ora del server', e));
    await BS.motore.giro(A.ctx);
    BS.lab.automatico(A.ctx);
    await BS.universi.aggiorna(A.ctx, A.deps).catch(e => A.ctx.erroreRete('universi', e));
  }
  catch (e) { A.ctx.log(null, '❌ errore: ' + (e && e.message || e), 'avviso'); }
  finally { if (mio !== gen) { try { BS.diagnosi.segnaGiro(A.S, {t: Date.now(), ms: Date.now() - giroInizio, esito: 'abbandonato', dietro: document.visibilityState !== 'visible'}); } catch (e) {} return; }   // giro abbandonato: quello nuovo è già partito, non tocco il suo stato
    if (interrotto) esito = 'interrotto'; BS.u.giro.c = null;
    try { BS.diagnosi.segnaGiro(A.S, {t: Date.now(), ms: Date.now() - giroInizio, esito, dietro: document.visibilityState !== 'visible', rete}); } catch (e) {}
    if (esito === 'saltato') { occupato = false; ultimoGiroT = Date.now(); UI.aggiorna(); return; }
    try { localStorage.setItem('aitol_giriFatti', String(+(localStorage.getItem('aitol_giriFatti') || 0) + 1)); localStorage.setItem('aitol_giroDurata', String(Date.now() - giroInizio)); } catch (e) {}
    occupato = false; ultimoGiroT = Date.now(); statoServizio(esito === 'ok'); if (esito === 'ok') allarmi().catch(() => {}); UI.aggiorna(); if (UI.radarCampiona) UI.radarCampiona().then(() => {}, () => {}); }
};
A.riavviaTimer = () => { clearInterval(A.timer); A.timer = setInterval(A.giroOra, A.S.impostazioni.cicloSec * 1000); };
A.sostituisci = S => { A.S = S; collega(); A.salva(); UI.render(); A.giroOra(); };
collega();
UI.avviaEventi();
UI.render();
if (!A.S.impostazioni.guidaFatta && !A.S.bots.length) UI.guida.apri();
if (car.avviso) UI.info('Attenzione', car.avviso);
(async () => {
  await sbloccoKeystore();
  if (!A.wallet && A.S.bots.some(b => b.modo === 'reale' && (b.posizioni.length || b.inCorso.length))) UI.avvisa('🔐 Hai posizioni REALI: sblocca il wallet (pagina REALE) perché il bot possa venderle');
  A.controllaAggiornamento(false);
  setTimeout(() => diagnosiSottofondo(false), 4000);
  A.servizio().catch(e => A.ctx.log(null, '⚠️ servizio in sottofondo non avviato: ' + e.message, 'avviso'));
})();
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') A.giroOra(); });

// ================= 🧠 MOTORE NEL SERVIZIO =================
// Nell'APK, se c'è Node.js (plugin Nodejs) e l'impostazione è accesa, i giri li fa il motore in Node.js (n96), che Android
// non addormenta a schermo spento. La pagina diventa la dashboard: riceve lo stato, manda le modifiche (BS.specchio),
// le righe di log e i comandi. Se il motore non risponde entro 30 s, la pagina lavora come prima (e glielo dice).
const nodo = () => {
  const c = globalThis.Capacitor; if (!c) return null;
  const nome = ['Nodejs', 'CapacitorNodejs', 'NodeJS'].find(n => typeof c.isPluginAvailable === 'function' ? c.isPluginAvailable(n) : !!(c.Plugins && c.Plugins[n]));
  if (!nome) return null;
  try { if (typeof c.registerPlugin === 'function') return c.registerPlugin(nome); } catch (e) { /* già registrato */ }
  return c.Plugins && c.Plugins[nome] || null;
};
function modoPagina(motivo) {
  if (motivo) A.ctx.log(null, '⚠️ motore nel servizio non disponibile (' + motivo + '): i giri li fa la pagina, come prima', 'avviso');
  A.riavviaTimer(); A.giroOra();
}
function avviaMotore() {
  const nj = nodo();
  if (!BS.nativo.presente() || !nj || A.S.impostazioni.telefono.motore === false) return false;
  const giroPagina = A.giroOra, salvaPagina = A.salva, sostPagina = A.sostituisci, collegaPagina = A.collegaReale;
  const M = A.motore = {attivo: false, ultimo: 0, giri: 0, rete: {}, info: () => ({nelServizio: M.attivo, node: M.node || null, versione: M.versione || null, ultimoStato: M.ultimo || null, giri: M.giri, avviato: M.avviato || null, wallet: M.wallet})};
  M.manda = msg => { try { const p = nj.send({eventName: 'pagina', args: [msg]}); if (p && p.catch) p.catch(() => {}); } catch (e) { /* niente */ } };
  A.motoreWallet = seg => { const b = BS.u.b64enc(seg); if (M.attivo) M.manda({tipo: 'wallet', seg: b}); else M.segInAttesa = b; };   // prima che il motore risponda: lo tengo un attimo e lo mando appena è pronto
  let base = null, ciaoT = 0, abbandonato = false, salvaLocT = 0, bLoc = -1, precT = Date.now();
  const ciao = async () => {
    let locale = null; try { locale = await conTempo(BS.nativo.servizioLocale(), 5000); } catch (e) { /* niente */ }
    let stato = null; try { stato = localStorage.getItem(BS.stato.CHIAVE); } catch (e) { /* niente */ }
    M.manda({tipo: 'ciao', locale, visibile: document.visibilityState === 'visible', walletSalvato: storage.getItem('botsemplice.wallet') || '', stato});
  };
  function applicaStato(m) {
    const N = JSON.parse(m.S);
    Object.keys(A.S).forEach(k => { if (!(k in N)) delete A.S[k]; }); Object.assign(A.S, N);
    BS.stato.completa(A.S); BS.specchio.riallinea(A.S); base = JSON.parse(m.S);
    Object.assign(A.prezzi, m.prezzi || {}); M.rete = m.rete || {}; M.giri = m.giri || 0; M.avviato = m.avviato; M.wallet = !!m.wallet; M.ultimo = Date.now();
    if (m.versione) M.versione = m.versione; if (m.node) M.node = m.node;   // anche se la pagina si apre dopo l'avvio del motore
    if (UI.V.lab) UI.V.lab.prog = m.lab || null;
    // copia nella pagina: subito se cambia il numero di bot (crea, elimina, azzera), altrimenti al massimo ogni 60 s
    const nb = (N.bots || []).length;
    if (nb !== bLoc || Date.now() - salvaLocT > 60e3) { salvaLocT = Date.now(); bLoc = nb; try { localStorage.setItem(BS.stato.CHIAVE, m.S); } catch (e) { /* niente */ } }
    // copia di riserva (.prec) ogni 10 min, mai con zero bot: serve a «♻️ ripristina copia automatica»
    if (nb && Date.now() - precT > 600e3) { precT = Date.now(); try { localStorage.setItem(BS.stato.CHIAVE + '.prec', m.S); } catch (e) { /* niente */ } }
    UI.aggiorna(); if (UI.radarCampiona) UI.radarCampiona().then(() => {}, () => {});
  }
  function attiva() {
    if (M.attivo) return; M.attivo = true;
    clearInterval(A.timer);
    A.giroOra = async () => M.manda({tipo: 'giro'});
    A.riavviaTimer = () => {};
    A.salva = () => { if (!base) return; const ops = BS.specchio.diff(base, A.S); if (ops.length) { M.manda({tipo: 'patch', ops}); base = JSON.parse(JSON.stringify(A.S)); }
      if (A.S.impostazioni.telefono.motore === false) torna('spento da te nelle impostazioni'); };
    const sovrascrivi = () => {   // le righe scritte dalla pagina vanno nel log del motore (le notifiche le fa il motore)
      A.ctx.log = (bot, testo, tipo) => { BS.stato.log(A.S, A.ctx.ora(), bot, testo, tipo); M.manda({tipo: 'log', bot: bot ? bot.id : null, testo, tipoLog: tipo}); };
      A.ctx.erroriRete = () => Object.keys(M.rete).filter(k => M.rete[k] && M.rete[k].ok === false);
      A.ctx.statoRete = () => M.rete;
    };
    A.sostituisci = S => { A.S = S; collega(); sovrascrivi(); M.manda({tipo: 'sostituisci', stato: JSON.stringify(S)}); UI.render(); };
    A.collegaReale = () => { collegaPagina(); if (!A.wallet) M.manda({tipo: 'wallet', blocca: true}); };
    sovrascrivi();
    document.addEventListener('visibilitychange', () => M.manda({tipo: 'visibile', v: document.visibilityState === 'visible'}));
    if (M.segInAttesa) { M.manda({tipo: 'wallet', seg: M.segInAttesa}); M.segInAttesa = null; }
    else if (A.wallet) A.ctx.log(null, '🔐 per far lavorare il motore nel servizio con soldi veri, blocca e sblocca il wallet una volta (la chiave resta nel telefono)', 'info');
    UI.avvisa('🧠 motore nel servizio attivo: i bot lavorano anche a schermo spento', true);
  }
  nj.addListener('message', ev => {
    if (!ev || ev.eventName !== 'motore') return; const m = (ev.args || [])[0] || {};
    if (abbandonato) { if (m.tipo === 'stato' || m.tipo === 'pronto') M.manda({tipo: 'stop'}); return; }
    if (m.tipo === 'pronto') { M.node = m.node; M.versione = m.versione; ciao(); }
    else if (m.tipo === 'stato') { attiva(); try { applicaStato(m); } catch (e) { A.ctx.log(null, '⚠️ stato dal motore illeggibile: ' + e.message, 'avviso'); } }
    else if (m.tipo === 'avviso') BS.stato.log(A.S, Date.now(), null, '🧠 ' + m.testo, 'avviso');
    else if (m.tipo === 'labProg') { UI.V.lab.prog = m.prog || null; if (UI.V.pag === 'strategie' || !m.prog) UI.render(); }
  });
  // finché il motore non risponde: «ciao» ogni 3 s; dopo 30 s si lavora dalla pagina
  ciaoT = setInterval(() => { if (M.attivo) { clearInterval(ciaoT); return; } ciao(); }, 3000); ciao();
  // ritorno alla pagina (motore muto, o spento da te): il motore si ferma («stop») e i giri li fa la pagina
  function torna(motivo) {
    if (abbandonato) return; clearInterval(ciaoT); abbandonato = true; M.manda({tipo: 'stop'}); A.motore = null;
    A.giroOra = giroPagina; A.salva = salvaPagina; A.sostituisci = sostPagina; A.collegaReale = collegaPagina; collega(); A.salva(); modoPagina(motivo);
  }
  setTimeout(() => { if (!M.attivo) torna('nessuna risposta in 30 s'); }, 30e3);
  return true;
}
if (!avviaMotore()) { A.riavviaTimer(); A.giroOra(); }
})(globalThis.BS = globalThis.BS || {});
