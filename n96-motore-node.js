/* n96-motore-node.js — IL MOTORE NEL SERVIZIO ANDROID (come Termux, ma dentro l'APK).
   Gira in Node.js dentro l'app (plugin Nodejs, filo separato dalla pagina): Android non lo addormenta a schermo spento
   come fa con la pagina. Fa i giri, compra, vende, protegge, salva lo stato in un file dell'app e manda lo stato alla pagina,
   che diventa solo la dashboard.
   NON è nella pagina (build.js lo mette solo in _site/nodejs/index.js, insieme ai moduli m00–m79).
   Messaggi dalla pagina (evento «pagina»): ciao · patch · log · giro · visibile · wallet · chiave · sostituisci.
   Messaggi alla pagina (evento «motore»): pronto · stato · avviso.
   Servizi Android (notifiche, testo della notifica fissa, giro completato): richieste a 127.0.0.1 con un token,
   verso un piccolo server dentro l'app (AitolNativo.java). La chiave del wallet arriva solo dalla pagina, dentro il telefono. */
(function (BS) {
'use strict';
const fs = require('fs'), path = require('path');

// storage su file (stesse chiavi del localStorage della pagina); ogni scrittura è atomica (file nuovo + rinomina)
function creaStorage(dir) {
  const D = path.join(dir, 'stato'); fs.mkdirSync(D, {recursive: true});
  const nome = k => path.join(D, encodeURIComponent(k) + '.json'), cache = {};
  return {
    getItem: k => { if (k in cache) return cache[k]; try { cache[k] = fs.readFileSync(nome(k), 'utf8'); } catch (e) { cache[k] = null; } return cache[k]; },
    setItem: (k, v) => { cache[k] = String(v); const f = nome(k), t = f + '.tmp'; fs.writeFileSync(t, cache[k]); fs.renameSync(t, f); },
    removeItem: k => { cache[k] = null; try { fs.unlinkSync(nome(k)); } catch (e) { /* niente */ } }
  };
}

const ALLINEATO = 'aitol.motore.allineato';   // il motore ha già ricevuto almeno una volta lo stato della pagina
function creaMotoreNode({canale, dir, fonte: fonteData, deps: depsDati, avvia = true, ora = () => Date.now()}) {
  const u = BS.u, storage = creaStorage(dir);
  const M = {S: BS.stato.carica(storage, ora()).S, storage, wallet: null, esecutori: {}, prezzi: {}, visibile: false, locale: null, occupato: false, pagina: false, fermo: false, giri: 0, avviato: ora()};
  const I = () => M.S.impostazioni;
  const manda = msg => { try { canale.post('motore', msg); } catch (e) { /* pagina assente */ } };

  // ---- servizi Android (127.0.0.1) ----
  async function android(percorso, dati) {
    if (!M.locale) return null;
    try {
      const r = await fetch('http://127.0.0.1:' + M.locale.porta + percorso, {method: 'POST', headers: {'content-type': 'application/json', 'x-aitol': M.locale.token}, body: JSON.stringify(dati || {}), signal: AbortSignal.timeout(5000)});
      return r.ok ? r.json().catch(() => ({})) : null;
    } catch (e) { return null; }
  }
  const notifica = (titolo, testo) => android('/notifica', {titolo, testo});

  // ---- fonti, esecutori, contesto (come m99, senza la grafica) ----
  let rpc0 = null, rpcUrl = '';
  const rpc = depsDati && depsDati.rpc || new Proxy({}, {get: (_, k) => { const url = I().reale.rpc; if (!rpc0 || url !== rpcUrl) { rpc0 = BS.reale.creaRpc({url}); rpcUrl = url; } return rpc0[k]; }});
  const chiaveJup = () => I().reale.jupKey;
  const tok = depsDati && depsDati.tok || BS.dex.creaJupTokens({chiave: chiaveJup});
  const jup = depsDati && depsDati.jup || BS.reale.creaJupiter({chiave: chiaveJup});
  let fonte = fonteData;
  if (!fonte) { const binance = BS.dati.creaFonteBinance(), gecko = BS.dex.creaGecko({ora: () => binance.ora()}); fonte = BS.dex.creaFonte({binance, gecko, jup: tok}); }
  const prezziVeri = fonte.prezzi; fonte.prezzi = async syms => { const p = await prezziVeri(syms); Object.assign(M.prezzi, p); return p; };
  M.deps = {tok, jup, rpc, fonte}; M.fonte = fonte;
  M.collegaReale = () => {
    const bl = BS.wallet.salvato(storage), getCfg = () => I().reale;
    if (M.wallet) { M.esecutori.reale = BS.reale.creaReale({rpc, jup, wallet: M.wallet, getCfg, log: t => M.ctx.log(null, t, 'avviso')}); return; }
    const verif = bl ? BS.reale.creaReale({rpc, jup, wallet: {pubkey: bl.pub, firma: async () => { throw new Error('wallet bloccato'); }}, getCfg}) : null;
    const msg = bl ? 'wallet bloccato: sbloccalo nella pagina REALE' : 'manca il wallet del bot (pagina REALE)';
    M.esecutori.reale = {reale: true, preflight: async () => msg, invia: async () => ({stato: 'fallito', errore: msg}), verifica: async o => verif ? verif.verifica(o) : {stato: 'incerto'}};
  };
  const notificati = {};
  function collega() {
    M.ctx = BS.creaCtx({S: M.S, fonte, storage, esecutori: M.esecutori}); M.collegaReale(); BS.specchio.riallinea(M.S);
    M.ctx.protezione = BS.protezione.crea({wallet: () => M.wallet, rpc, chiave: chiaveJup});
    M.ctx.preventivo = async (mint, dec, usd) => { if (!(usd >= 1)) return null;
      const q = await jup.ordine({inMint: BS.reale.USDC, outMint: mint, amountRaw: Math.round(usd * 1e6)}); if (!q.ok) return {errore: q.errore};
      const qty = Number(q.outRaw) / Math.pow(10, dec || 0); return qty > 0 ? {eff: usd / qty, impatto: q.impattoPct, feeBps: q.feeBps} : null; };
    const log0 = M.ctx.log;
    M.ctx.log = (bot, testo, tipo) => {
      log0(bot, testo, tipo);
      if (!BS.nativo.daNotificare(testo, tipo, bot, I().telefono.notifiche)) return;
      const k = String(testo).replace(/[\d.,]+/g, '#'), t = Date.now(); if (notificati[k] && t - notificati[k] < 30 * 60e3) return; notificati[k] = t;
      notifica('AITOL' + (bot ? ' · ' + bot.nome : ''), String(testo));
    };
  }
  collega();

  // ---- allarmi (come m99) ----
  const allarmeT = {}, senzaProt = {}; let solT = 0;
  function allarme(k, testo) { const t = Date.now(); if (allarmeT[k] && t - allarmeT[k] < 6 * 3600e3) return; allarmeT[k] = t; M.ctx.log(null, testo, 'avviso'); notifica('AITOL ⚠ allarme', testo.replace(/^⏰ /, '')); }
  async function allarmi() {
    const S = M.S, now = Date.now(), reali = S.bots.filter(b => b.modo === 'reale'); if (!reali.length) return;
    const visti = new Set();
    if (I().reale.protezioneJup) reali.forEach(b => b.posizioni.forEach(p => {
      visti.add(p.id); if (p.prot && p.prot.stato === 'attiva') { delete senzaProt[p.id]; return; }
      senzaProt[p.id] = senzaProt[p.id] || now;
      if (now - senzaProt[p.id] > 15 * 60e3) allarme('p' + p.id, '⏰ ' + b.nome + ' · ' + p.nome + ': posizione REALE senza protezione Jupiter da ' + Math.round((now - senzaProt[p.id]) / 60e3) + ' min' + (p.prot && p.prot.motivo ? ' (' + p.prot.motivo + ')' : ''));
    }));
    Object.keys(senzaProt).forEach(k => { if (!visti.has(+k)) delete senzaProt[k]; });
    const bl = BS.wallet.salvato(storage);
    if (bl && now - solT > 30 * 60e3) { solT = now;
      try { const sol = Number(await rpc.saldoSol(bl.pub)) / 1e9, ris = I().reale.riservaSol;
        if (sol < ris * 2) allarme('sol', '⏰ SOL per le commissioni quasi finiti: ' + sol.toFixed(4) + ' SOL (riserva ' + ris + ')' + (sol < ris ? ' · il bot NON compra più' : '')); } catch (e) { /* niente */ } }
  }
  function testoServizio() {
    const B = M.S.bots, acc = B.filter(b => b.acceso).length, ap = B.reduce((a, b) => a + b.posizioni.length, 0), re = B.some(b => b.modo === 'reale');
    return '🧠 motore nel servizio · ultimo giro ' + new Date().toLocaleTimeString('it-IT', {hour: '2-digit', minute: '2-digit'}) + ' · ' + acc + ' bot accesi · ' + ap + ' posizioni' + (re ? (M.wallet ? ' · wallet sbloccato' : ' · 🔐 wallet BLOCCATO') : '');
  }

  // ---- stato alla pagina ----
  let statoT = 0;
  function mandaStato(forza) {
    if (!forza && !M.visibile) return;
    try {
      const S = JSON.stringify(M.S, (k, v) => k === '_visti' ? undefined : typeof v === 'bigint' ? v.toString() : v);
      manda({tipo: 'stato', S, prezzi: M.prezzi, rete: M.ctx.statoRete(), giri: M.giri, avviato: M.avviato, occupato: M.occupato, wallet: !!M.wallet, versione: BS.VERSIONE, node: process.version, lab: M.labProg}); statoT = Date.now();
    } catch (e) { manda({tipo: 'avviso', testo: 'stato non inviato: ' + e.message}); }
  }
  M.salva = () => { try { M.ctx.salva(); } catch (e) { /* niente */ } };

  // ---- il giro (come m99: mai due insieme, interrotto a 3 min, abbandonato a 6) ----
  let giroInizio = 0, interrotto = false, gen = 0, reteGiu = 0, ultimoGiroT = 0;
  function controllaBloccato() {
    if (!M.occupato) return; const d = Date.now() - giroInizio;
    if (d > 180e3 && !interrotto && BS.u.giro.c) { interrotto = true; BS.u.giro.c.abort(); M.ctx.log(null, '⚠️ giro bloccato da oltre 3 minuti (rete che non risponde): lo interrompo', 'avviso'); }
    else if (d > 360e3) { gen++; M.occupato = false; BS.u.giro.c = null; M.ctx.log(null, '⚠️ il giro interrotto non si è chiuso: lo abbandono (si fermerà da solo senza comprare né vendere)', 'avviso'); }
  }
  async function reteOk() {
    try { await fonte.ping(); if (reteGiu) { M.ctx.log(null, '📶 rete di nuovo disponibile dopo ' + Math.max(1, Math.round((Date.now() - reteGiu) / 60e3)) + ' min', 'info'); reteGiu = 0; } return true; }
    catch (e) { if (!reteGiu) { reteGiu = Date.now(); M.ctx.log(null, '📵 rete non disponibile (né Binance né Jupiter rispondono): salto i giri finché non torna', 'avviso'); } return false; }
  }
  M.giroOra = async function () {
    controllaBloccato();
    if (!M.pagina || M.fermo || (I().telefono && I().telefono.motore === false)) return;   // lavora solo dopo il «ciao» della pagina e se non è stato spento
    if (M.occupato) return; M.occupato = true; giroInizio = Date.now(); interrotto = false; BS.u.giro.c = new AbortController(); const mio = ++gen;
    let esito = 'ok';
    try {
      if (!(await reteOk())) { esito = 'saltato'; return; }
      await fonte.sincOra().catch(e => M.ctx.erroreRete('ora del server', e));
      await BS.motore.giro(M.ctx);
      BS.lab.automatico(M.ctx);
      await BS.universi.aggiorna(M.ctx, M.deps).catch(e => M.ctx.erroreRete('universi', e));
    } catch (e) { M.ctx.log(null, '❌ errore: ' + (e && e.message || e), 'avviso'); }
    finally {
      if (mio === gen) {
        if (interrotto) esito = 'interrotto'; BS.u.giro.c = null;
        try { BS.diagnosi.segnaGiro(M.S, {t: Date.now(), ms: Date.now() - giroInizio, esito, dietro: !M.visibile, motore: 'servizio'}); } catch (e) { /* niente */ }
        M.occupato = false; ultimoGiroT = Date.now();
        if (esito === 'ok') { M.giri++; android('/servizio', {testo: testoServizio(), giroOk: true}); allarmi().catch(() => {}); }
        M.salva(); mandaStato();
      } else { try { BS.diagnosi.segnaGiro(M.S, {t: Date.now(), ms: Date.now() - giroInizio, esito: 'abbandonato', dietro: !M.visibile, motore: 'servizio'}); } catch (e) { /* niente */ } }
    }
  };
  // ritmo: un giro ogni cicloSec (letto a ogni giro, se lo cambi vale subito); controllo dei blocchi ogni 30 s
  let timer = null, cicloAtt = 0;
  function ritmo() { const c = Math.max(10, +I().cicloSec || 20); if (c === cicloAtt && timer) return; cicloAtt = c; clearInterval(timer); timer = setInterval(() => { M.giroOra(); ritmo(); }, c * 1000); }
  let tBlocchi = null;

  // ---- messaggi dalla pagina ----
  M.ricevi = async msg => {
    if (!msg || typeof msg !== 'object') return;
    try {
      switch (msg.tipo) {
        case 'ciao': {   // la pagina si è aperta: servizi Android, stato iniziale, wallet salvato
          const primo = !M.pagina; M.pagina = true; M.fermo = false;
          if (msg.locale) M.locale = msg.locale;
          M.visibile = msg.visibile !== false;
          if (msg.walletSalvato != null && msg.walletSalvato !== storage.getItem('botsemplice.wallet')) { storage.setItem('botsemplice.wallet', msg.walletSalvato); M.collegaReale(); }
          if (msg.stato) {   // la copia della pagina vince solo se è più recente (es. dopo giorni con il motore spento)
            let P = null; try { P = JSON.parse(msg.stato); } catch (e) { /* niente */ }
            // al primo incontro (motore mai allineato con la pagina) vince SEMPRE la pagina: lo stato vuoto del motore nuovo non deve mai
            // cancellare i bot (v2.3.38: le copie vecchie non avevano la data tSalvato e perdevano il confronto)
            const allineato = storage.getItem(ALLINEATO) === '1';
            if (P && P.v === 1 && Array.isArray(P.bots) && (!allineato || (+P.tSalvato || 0) > (+M.S.tSalvato || 0) + 1000)) {
              M.S = BS.stato.completa(P); collega(); M.ctx.log(null, '🧠 motore nel servizio: ' + (allineato ? 'ripreso lo stato più recente della pagina' : 'preso lo stato della pagina (' + P.bots.length + ' bot)'), 'info'); M.salva();
            }
          }
          if (storage.getItem(ALLINEATO) !== '1') storage.setItem(ALLINEATO, '1');
          mandaStato(true); if (primo) M.giroOra(); break;
        }
        case 'stop': M.fermo = true; break;   // la pagina lavora da sola: il motore si ferma (mai due motori insieme)
        case 'patch': { const n = BS.specchio.applica(M.S, msg.ops); if (n) { BS.specchio.riallinea(M.S); M.collegaReale(); M.salva(); } ritmo(); mandaStato(); break; }
        case 'log': { const b = msg.bot != null ? M.S.bots.find(x => x.id === msg.bot) : null; M.ctx.log(b || null, msg.testo, msg.tipoLog || 'info'); M.salva(); break; }
        case 'giro': M.giroOra(); break;
        case 'lab': labNelMotore(msg.o || {}); break;   // 🧪 il Lab gira qui: continua anche a schermo spento
        case 'visibile': M.visibile = !!msg.v; if (M.visibile) mandaStato(true); break;
        case 'wallet': {   // segreto (64 byte, base64) dalla pagina dopo lo sblocco; oppure blocca
          if (msg.blocca) { M.wallet = null; M.collegaReale(); M.ctx.log(null, '🔐 motore: wallet bloccato', 'info'); mandaStato(true); break; }
          const bl = BS.wallet.salvato(storage), seg = u.b64dec(String(msg.seg || ''));
          try { M.wallet = await BS.wallet.daSegreto(seg, bl ? bl.pub : msg.pub); M.collegaReale(); M.ctx.log(null, '🔓 motore nel servizio: wallet sbloccato', 'info'); }
          catch (e) { M.ctx.log(null, '🔐 motore: sblocco non riuscito: ' + e.message, 'avviso'); }
          finally { seg.fill(0); }
          mandaStato(true); break;
        }
        case 'chiave': { if (msg.k === 'botsemplice.wallet') { storage.setItem(msg.k, msg.v || ''); if (!msg.v) M.wallet = null; M.collegaReale(); } break; }
        case 'sostituisci': {   // backup importato o ripartenza da zero, decisi nella pagina
          const P = JSON.parse(msg.stato); M.S = BS.stato.completa(P); collega(); M.salva(); mandaStato(true); break;
        }
      }
    } catch (e) { manda({tipo: 'avviso', testo: 'motore: ' + (e && e.message || e)}); }
  };
  if (canale) canale.on('pagina', (...a) => M.ricevi(a[0]));
  M.avvia = () => { ritmo(); tBlocchi = setInterval(controllaBloccato, 30e3); manda({tipo: 'pronto', versione: BS.VERSIONE, node: process.version}); };
  M.ferma = () => { clearInterval(timer); clearInterval(tBlocchi); timer = null; };
  // 🧪 LAB NEL MOTORE: stesso BS.lab.esegui della pagina, con la rete di Node; l'avanzamento va alla pagina (al massimo 1 volta al secondo)
  M.labProg = null;
  async function labNelMotore(o) {
    if (M.labProg) { manda({tipo: 'labProg', prog: M.labProg}); return; }
    M.labProg = {k: 0, m: 0, t: 'preparo il Lab…', t0: Date.now()}; let ultimo = 0;
    const prog = p => { M.labProg = Object.assign({t0: M.labProg.t0}, p); if (Date.now() - ultimo > 1000) { ultimo = Date.now(); manda({tipo: 'labProg', prog: M.labProg}); } };
    try {
      await BS.lab.esegui({S: M.S, fonte, strategie: o.strategie || BS.strategie.attive(), simboli: o.simboli || [], tfs: o.tfs || ['1h'], ordine: o.ordine || null, varianti: o.varianti, ora: M.ctx.ora,
        onProg: (k, mm, c) => prog({k, m: mm, t: c.riprova ? '📡 riprovo ' + c.n + ' storie non scaricate (tentativo ' + (c.giro + 1) + ' di 3)…' : c.scarico ? 'scarico la storia di ' + BS.u.nome(c.sym) + ' · ' + c.tf : (BS.strategie.ELENCO[c.st] || {}).nome + ' · ' + c.tf + (c.v ? ' · ' + c.v : '') + ' · ' + BS.u.nome(c.sym)})});
      M.ctx.log(null, BS.lab.riassunto(M.S.lab), 'info');
      BS.lab.automatico(M.ctx);
    } catch (e) { M.ctx.log(null, '🧪 Lab interrotto: ' + e.message, 'avviso'); }
    M.labProg = null; M.salva(); manda({tipo: 'labProg', prog: null}); mandaStato(true);
  }
  M.labNelMotore = labNelMotore;
  M.mandaStato = mandaStato;
  if (avvia) M.avvia();
  return M;
}
BS.creaMotoreNode = creaMotoreNode;

// avvio vero (solo dentro l'APK: il modulo «bridge» c'è solo lì)
let ponte = null; try { ponte = require('bridge'); } catch (e) { /* prove o computer */ }
if (ponte) {
  process.on('uncaughtException', e => { try { ponte.channel.post('motore', {tipo: 'avviso', testo: 'errore nel motore: ' + (e && e.message || e)}); } catch (e2) { /* niente */ } });
  process.on('unhandledRejection', e => { try { ponte.channel.post('motore', {tipo: 'avviso', testo: 'errore nel motore: ' + (e && e.message || e)}); } catch (e2) { /* niente */ } });
  BS.motoreNode = creaMotoreNode({canale: ponte.channel, dir: ponte.app.datadir()});
}
})(globalThis.BS = globalThis.BS || {});
