/* m60-motore.js — UN GIRO DEL MOTORE (uguale in simulazione e, in fase 4, in reale; cambia solo l'esecutore).
   Ordine delle cose in ogni giro, per ogni bot:
   1) ordini a metà (esito incerto) → verifica          2) USCITE: mai bloccate da filtri, freno, pausa o bot spento
   3) freno di perdita                                    4) ordini limite (limite onesto)        5) nuovi segnali
   Il motore non legge mai l'orologio del telefono: usa ctx.ora() (ora del server Binance). */
(function (BS) {
'use strict';
const u = BS.u, O = () => BS.ordini, X = () => BS.uscite;

// ---------- conti del bot ----------
const impegnato = b => b.posizioni.reduce((s, p) => s + p.costo, 0) + b.inCorso.filter(o => o.lato === 'COMPRA').reduce((s, o) => s + (o.importo || 0), 0);
// i profitti NON aumentano l'esposizione (tetto = budget); le perdite la riducono
const disponibile = b => Math.max(0, u.r6(Math.min(b.soldi.budget, b.soldi.budget + b.pnl) - impegnato(b)));
const nonRealizzato = b => b.posizioni.reduce((s, p) => s + p.qty * (p.ultimo || p.entry) - p.costo, 0);
function freno(b) {
  const perdita = -(b.pnl + nonRealizzato(b));
  return {bloccato: perdita >= b.soldi.frenoUsd, perdita};
}
// 🔓 posizione AL SICURO: lo stop è già sopra il prezzo di ingresso (pareggio o trailing) → non rischia più soldi e non occupa il posto.
// Il budget resta il tetto vero; in più, mai oltre il doppio delle posizioni massime (aperte + ordini).
const alSicuro = p => p.stop > 0 && p.entry > 0 && p.stop >= p.entry;
const inCompra = b => b.inCorso.filter(o => o.lato === 'COMPRA').length;
const occupati = b => b.posizioni.filter(p => !alSicuro(p)).length + b.ordini.length + inCompra(b);
const pieno = b => occupati(b) >= b.soldi.posMax || b.posizioni.length + b.ordini.length + inCompra(b) >= 2 * b.soldi.posMax;
const occasione = (ctx, sym, cat) => { if (BS.diagnosi && BS.diagnosi.occasione) BS.diagnosi.occasione(ctx.S, sym, cat, ctx.ora()); };
const txtPieno = b => { const n = b.posizioni.filter(alSicuro).length; return 'posizioni massime (' + b.soldi.posMax + (n ? ' + ' + n + ' al sicuro' : '') + ')'; };
const haSym = (b, sym) => b.posizioni.some(p => p.sym === sym) || b.ordini.some(o => o.sym === sym) || b.inCorso.some(o => o.sym === sym);
function importo(b, prezzo, stop) {
  const d = disponibile(b);
  let x = b.soldi.importo;
  if (b.soldi.importoModo === 'rischio') { const dist = (prezzo - stop) / prezzo; if (!(dist > 0)) return null; x = Math.min(b.soldi.budget * b.soldi.rischioPct / 100 / dist, d); }
  if (!(x >= 1) || x > d + 1e-9) return null;
  return u.r6(x);
}
// FILTRO ANTI-DOPPIONE. Simulazione: stessa crypto + stesso timeframe tra bot simulati. Reale: UNA posizione per crypto su tutto il wallet.
function conflitto(S, bot, sym, mint, tf) {
  tf = tf || bot.tf;
  for (const b of S.bots) {
    if (b === bot || b.modo !== bot.modo) continue;
    // 📦 i bot di un pacchetto (simulazione) sono indipendenti: non bloccano e non vengono bloccati, altrimenti il confronto è falsato
    if (bot.modo !== 'reale' && (bot.pacchetto || b.pacchetto)) continue;
    // ogni posizione / ordine limite / ordine in verifica conta con il SUO timeframe (non con quello attuale del bot, che può essere cambiato)
    const voci = b.posizioni.concat(b.ordini, b.inCorso).filter(x => x.sym === sym || (mint && x.mint === mint));
    const x = bot.modo === 'reale' ? voci[0] : voci.find(v => (v.tf || b.tf) === tf);
    if (x) return u.nome(sym) + ' già in mano al bot «' + b.nome + '»' + (bot.modo === 'reale' ? ' (in reale una sola posizione per crypto)' : ' su ' + (x.tf || b.tf));
  }
  return null;
}
// tetto per crypto in simulazione: somma di tutti i bot simulati
function oltreTetto(S, bot, sym, imp) {
  const t = S.impostazioni.tettoCryptoSim; if (bot.modo !== 'sim' || !(t > 0)) return null;
  if (bot.pacchetto) return null;   // 📦 pacchetto: indipendente dal tetto (prova a parte)
  const gia = S.bots.filter(b => b.modo === 'sim' && !b.pacchetto).reduce((s, b) => s + b.posizioni.filter(p => p.sym === sym).reduce((a, p) => a + p.costo, 0) + b.inCorso.filter(o => o.sym === sym && o.lato === 'COMPRA').reduce((a, o) => a + (o.importo || 0), 0), 0);
  return gia + imp > t + 1e-9 ? 'tetto per ' + u.nome(sym) + ' raggiunto (' + u.usd(gia) + ' + ' + u.usd(imp) + ' > ' + u.usd(t) + ')' : null;
}
// REALE: aperto solo se almeno una strategia è CONFERMATA dal Lab, oppure con lo sblocco manuale (doppia conferma, in Avanzate)
const realeAperto = S => !!(S.impostazioni.reale && S.impostazioni.reale.sbloccoManuale) || !!(S.lab && S.lab.righe && S.lab.righe.some(r => r.label === 'confermata'));
const strategiaConfermata = (S, bot) => { const T = bot.strategia === 'opportunista' ? (bot.opp && bot.opp.tfs) || [] : [bot.tf]; return !!(S.lab && S.lab.righe && S.lab.righe.some(r => r.strat === bot.strategia && T.includes(r.tf) && r.label === 'confermata' && BS.lab.valePer(r, bot))); };   // 🚪 la conferma vale per le uscite provate
const UI_durata = ms => ms >= 864e5 ? Math.round(ms / 864e5 * 10) / 10 + ' giorni' : ms >= 3600e3 ? Math.round(ms / 3600e3 * 10) / 10 + ' ore' : Math.round(ms / 60e3) + ' min';
const ultimaChiusaAttesa = (tf, now) => Math.floor(now / BS.TF[tf]) * BS.TF[tf] - BS.TF[tf];

// ---------- 🛡 GESTIONE SMART ----------
const oggi = ctx => new Date(ctx.ora()).toLocaleDateString('it-IT');
const smartDi = b => b.smart && b.smart.attivo ? b.smart : null;
const lungoDi = b => !!(BS.strategie.ELENCO[b.strategia] || {}).lungo;
// contatori del giorno mostrati nel bot: comprati / ridotti / saltati (per motivo)
function contaSmart(ctx, bot, tipo, motivo) {
  const g = oggi(ctx); if (!bot.sc || bot.sc.g !== g) bot.sc = {g, comprati: 0, ridotti: 0, saltati: {}};
  if (tipo === 'saltato') bot.sc.saltati[motivo] = (bot.sc.saltati[motivo] || 0) + 1; else bot.sc[tipo]++;
}
// contatori di TUTTI i segnali saltati (per la diagnosi), per categoria
const CATEGORIE = [[/posizioni massime/, 'posizioni massime'], [/già in mano/, 'crypto già in un altro bot'], [/budget/, 'budget'], [/tetto/, 'tetto per crypto'],
  [/lontano/, 'prezzo già lontano'], [/incoerenti/, 'stop/obiettivo incoerenti'], [/smart/, 'gestione smart'], [/semaforo|vietat|sblocco|mint/, 'regole crypto'], [/timeframe|non disponibile per/, 'timeframe non disponibile'], [/Binance|coppia/, 'non su Binance'], [/storia/, 'storia troppo corta'], [/limite|tolleranza/, 'ordine limite'], [/liquidit|sposterebbe/, 'gestione smart'], [/esigenza/, 'esigenza del profilo'], [/dentro i costi/, 'stop dentro i costi']];
function contaSalto(bot, testo, ora) {
  const g = new Date(ora).toLocaleDateString('it-IT'); if (!bot.salti || bot.salti.g !== g) bot.salti = {g, c: {}};
  const cat = (CATEGORIE.find(([re]) => re.test(testo)) || [0, 'altro'])[1]; bot.salti.c[cat] = (bot.salti.c[cat] || 0) + 1;
}
// freno del giorno: perdita chiusa oggi + quella ancora aperta
function frenoGiorno(ctx, bot) {
  const sm = smartDi(bot); if (!sm || !(sm.frenoGiornoPct > 0)) return '';
  const chiusa = bot.giorno === oggi(ctx) ? (bot.pnlGiorno || 0) : 0, perdita = -(chiusa + nonRealizzato(bot)), soglia = bot.soldi.budget * sm.frenoGiornoPct / 100;
  return perdita >= soglia ? '🛑 freno del giorno (smart): perdita di oggi ' + u.usd(perdita) + ' ≥ ' + sm.frenoGiornoPct + '% del budget · riprova domani' : '';
}
// correlazione dei rendimenti giornalieri (ultimi 30 giorni)
function correlazione(a, b) {
  const ra = [], rb = [], m = new Map(b.map(k => [k.t, k.c]));
  for (let i = 1; i < a.length; i++) { const x = m.get(a[i].t), y = m.get(a[i - 1].t); if (x > 0 && y > 0) { ra.push(a[i].c / a[i - 1].c - 1); rb.push(x / y - 1); } }
  const n = ra.length; if (n < 15) return null;
  const ma = ra.reduce((s, x) => s + x, 0) / n, mb = rb.reduce((s, x) => s + x, 0) / n;
  let sab = 0, saa = 0, sbb = 0; for (let i = 0; i < n; i++) { const da = ra[i] - ma, db = rb[i] - mb; sab += da * db; saa += da * da; sbb += db * db; }
  return saa > 0 && sbb > 0 ? sab / Math.sqrt(saa * sbb) : null;
}
async function simili(ctx, bot, sym) {
  const g = async s => { try { const c = await ctx.fonte.candele(s, '1d', 40); return c && c.length ? c.slice(-31) : null; } catch (e) { return null; } };
  const a = await g(sym); if (!a) return 0; let n = 0;
  for (const p of bot.posizioni) { if (p.sym === sym) continue; const b = await g(p.sym); const r = b ? correlazione(a, b) : null; if (r != null && r >= 0.8) n++; }
  return n;
}
// mercato: BTC sotto la media 200 giorni E media in discesa = ribasso (calcolato ogni 6 ore)
async function regimeBtc(ctx) {
  // due regole, calcolate una volta per tutti i bot (ogni bot sceglie la sua):
  // 🐢 lenta: BTC sotto la media 200 giorni e la media scende · ⚡ rapida: come la lenta, ma finisce dopo 3 chiusure sopra la media 50 giorni
  const S = ctx.S, now = ctx.ora(); S.mercato = S.mercato || {};
  if (S.mercato.btcRegT && now - S.mercato.btcRegT < 6 * 3600e3) return;
  try {
    const c = await ctx.fonte.candele('BTCUSDT', '1d', 260); S.mercato.btcRegT = now;
    if (!c || c.length < 220) return;
    const cl = c.map(k => k.c), e = BS.ind.ema(cl, 200), e50 = BS.ind.ema(cl, 50), i = c.length - 1;
    const lento = cl[i] < e[i] && e[i] < e[i - 10], sopra50 = [i, i - 1, i - 2].every(j => cl[j] > e50[j]), rapido = lento && !sopra50;
    const M = S.mercato, prima = {lento: M.btcRibassoLento, rapido: M.btcRibassoRapido};
    if (prima.lento === undefined && M.btcRibasso !== undefined) prima.lento = prima.rapido = !!M.btcRibasso;   // stato salvato dalle versioni precedenti
    if (lento !== !!prima.lento) ctx.log(null, lento ? '🐻 🐢 ribasso lento: BTC sotto la media 200 giorni e in discesa · i bot con la regola lenta comprano meno' : '🐂 🐢 ribasso lento finito: BTC non più sotto la media 200 giorni in discesa', lento ? 'avviso' : 'info');
    if (rapido !== !!prima.rapido) ctx.log(null, rapido ? '🐻 ⚡ ribasso rapido: BTC in ribasso e sotto la media 50 giorni · i bot con la regola rapida comprano meno' : '🐂 ⚡ ribasso rapido finito: BTC sopra la media 50 giorni da 3 giorni (' + u.prezzo(cl[i]) + ' contro ' + u.prezzo(e50[i]) + ')', rapido ? 'avviso' : 'info');
    M.btcRibassoLento = lento; M.btcRibassoRapido = rapido; M.btcRibasso = rapido;
  } catch (e) { ctx.erroreRete && ctx.erroreRete('Binance · candele', e); }
}
// la regola scelta dal bot (⚡ rapida di default)
function ribassoDi(bot, S) {
  const M = S.mercato || {};
  if (bot && bot.filtroBtc === false) return false;   // ₿ filtro spento per questo bot: niente taglio dell'importo
  if (M.btcRibassoLento === undefined) return !!M.btcRibasso;
  return bot && bot.regimeBtc === 'lento' ? !!M.btcRibassoLento : !!M.btcRibassoRapido;
}

// 🦎🩸 modalità crollo dei Camaleonte
const CROLLO_BTC = 8, CROLLO_MS = 48 * 3600e3;
const camDiBot = b => !!(b.profilo && b.profilo.tipo === 'camaleonte');
const crolloAttivo = (S, now) => !!(S.mercato && S.mercato.crolloT && now - S.mercato.crolloT < CROLLO_MS);
// 🦎 Camaleonte: situazione della crypto → animale (calcolata solo per i bot Camaleonte)
const camDi = (bot, A, S) => bot.profilo && bot.profilo.tipo === 'camaleonte' ? BS.profili.regime(A, ribassoDi(bot, S)) : undefined;
// mercato al momento del segnale (per la diagnosi)
const indDi = (A, sig) => { const i = A.i, r2 = x => Math.round(x * 100) / 100;
  return {rsi: Math.round(A.r[i]), vol: r2(A.volRatio), distE20: r2((A.close - A.e20[i]) / A.atr), atrPct: r2(A.atr / A.close * 100), adx: sig && sig.adx != null ? sig.adx : null}; };
// una riga di log per motivo, non una a ogni giro
function logUnaVolta(ctx, bot, chiave, testo, tipo) {
  bot._visti = bot._visti || {};
  if (bot._visti[chiave] === testo) return; bot._visti[chiave] = testo; ctx.log(bot, testo, tipo || 'info');
}

// ---------- giro ----------
async function giro(ctx) {
  const S = ctx.S, now = ctx.ora(), I = S.impostazioni;
  const assente = S.ultimoGiro && now - S.ultimoGiro > Math.max(90e3, 3 * I.cicloSec * 1000);   // l'app era chiusa
  if (assente) ctx.log(null, '⏯️ nessun giro completato da ' + Math.round((now - S.ultimoGiro) / 60e3) + ' min: controllo subito le posizioni · ' + (BS.nativo && BS.nativo.presente() ? (S.impostazioni.telefono && S.impostazioni.telefono.sottofondo ? 'nessun giro completo in questo tempo (vedi la riga «diagnosi sottofondo»)' : 'sottofondo spento (Impostazioni → Telefono)') : 'con la pagina chiusa il bot non può vendere'), 'info');
  const syms = new Set();
  S.bots.forEach(b => { if (b.acceso) b.universo.lista.forEach(x => syms.add(x.sym)); b.posizioni.forEach(p => syms.add(p.sym)); b.ordini.forEach(o => syms.add(o.sym)); });
  let prezzi = {};
  const coll = [];   // token Solana collegati a Binance: chiedo anche il prezzo Binance per controllare la differenza (qualità dei dati)
  syms.forEach(s => { if (String(s).startsWith('sol:')) { const b = BS.dex.binanceDi(s.slice(4)); if (b) coll.push([s, b]); } });
  coll.forEach(([, b]) => syms.add(b));
  if (syms.size) { try { prezzi = await ctx.fonte.prezzi(Array.from(syms)); ctx.okRete && ctx.okRete('prezzi (Binance / Jupiter)'); } catch (e) { ctx.erroreRete && ctx.erroreRete('prezzi (Binance / Jupiter)', e); } }
  // pausa se BTC crolla (globale: blocca solo i NUOVI acquisti)
  let pausa = '';
  const camAcceso = S.bots.some(b => b.acceso && camDiBot(b));
  if (I.pausaBtc.attiva || camAcceso) {
    try { const v = await ctx.fonte.btc24h(); S.mercato.btc24h = v; S.mercato.btcT = now; ctx.okRete && ctx.okRete('Binance · BTC 24h');
      // si accende alla soglia (−3%) e finisce solo quando BTC torna sopra la soglia + 0,5 (−2,5%): niente accendi/spegni ogni pochi minuti
      const era = !!S.mercato.pausa, sg = I.pausaBtc.sogliaPct, fine = Math.max(0, sg - 0.5);
      if (I.pausaBtc.attiva && u.num(v) && (v <= -sg || (era && v <= -fine))) pausa = '₿ pausa: BTC ' + u.pct(v) + ' in 24h (soglia −' + sg + '%, finisce sopra −' + fine + '%)';
      else if (I.pausaBtc.attiva && !u.num(v) && era) pausa = S.mercato.pausa;
      // 🦎🩸 MODALITÀ CROLLO (solo bot Camaleonte): BTC −8% in 24h → per 48 ore cercano solo supporti solidi su 4h e 1d
      if (u.num(v) && v <= -CROLLO_BTC) { if (!crolloAttivo(S, now) && camAcceso) ctx.log(null, '🦎🩸 modalità crollo: BTC ' + u.pct(v) + ' in 24h · i bot Camaleonte cercano solo supporti solidi su 4h e 1d (ordine limite, metà importo, stop sotto il supporto)', 'avviso'); S.mercato.crolloT = now; } }
    catch (e) { ctx.erroreRete && ctx.erroreRete('Binance · BTC 24h', e); if (I.pausaBtc.attiva && S.mercato.pausa) pausa = S.mercato.pausa; }   // senza il dato la pausa resta com'era
  }
  if (S.mercato.crolloT && !crolloAttivo(S, now) && !S.mercato.crolloFineLog) { S.mercato.crolloFineLog = true; ctx.log(null, '🦎 modalità crollo finita: 48 ore senza un nuovo crollo di BTC', 'info'); }
  if (crolloAttivo(S, now)) S.mercato.crolloFineLog = false;
  if (S.bots.some(b => b.acceso)) await regimeBtc(ctx);   // una volta ogni 6 ore: serve a smart, profili, Camaleonte e Rimbalzo lungo
  if (!!pausa !== !!S.mercato.pausa) ctx.log(null, pausa ? '⏸ ' + pausa + ' · niente nuovi acquisti, le uscite continuano' : '▶️ pausa BTC finita (BTC ' + u.pct(S.mercato.btc24h) + ' in 24h): acquisti di nuovo consentiti', pausa ? 'avviso' : 'info');   // nel log solo quando si accende o si spegne
  S.mercato.pausa = pausa;
  if (BS.diagnosi && BS.diagnosi.occGiro) { try { await BS.diagnosi.occGiro(S, prezzi, now, ctx.fonte); } catch (e) { /* la diagnosi non ferma mai il giro */ } }
  if (BS.diagnosi) coll.forEach(([s, b]) => { if (prezzi[s] > 0 && prezzi[b] > 0) BS.diagnosi.qualita(S, u.nome(s) + '→' + b, {t: now, diffPct: (prezzi[b] / prezzi[s] - 1) * 100}); });
  // GIRO A PEZZI: prima (sempre, per tutti i bot) posizioni, stop e ordini limite; poi la ricerca di nuovi segnali con un tempo massimo:
  // prima i bot con strategie/timeframe veloci (crolli e rimbalzi durano minuti), poi gli altri a turno (ognuno riprende da dove si era fermato).
  // Un giro abbandonato perché bloccato si ferma alla prima occasione: non vende e non compra mai insieme a un giro nuovo.
  const G = {sig: u.giro && u.giro.c ? u.giro.c.signal : null, scade: 0}, morto = () => !!(G.sig && G.sig.aborted);
  for (const fase of ['posizioni', 'segnali']) {
    if (fase === 'segnali') G.scade = Date.now() + (ctx.budgetSegnaliMs || Math.max(15000, (I.cicloSec || 20) * 1250));
    const ordine = fase === 'segnali' ? S.bots.slice().sort((a, b) => veloce(b) - veloce(a)) : S.bots;
    for (const bot of ordine) {
      if (morto()) throw new Error('giro interrotto');
      try { await giroBot(ctx, bot, prezzi, pausa, assente, fase, G); }
      catch (e) { if (morto()) throw e; logUnaVolta(ctx, bot, 'err', '❌ errore nel giro: ' + (e && e.message || e), 'avviso'); }
    }
  }
  if (morto()) throw new Error('giro interrotto');
  if (ctx.protezione) { try { await ctx.protezione.giro(ctx, prezzi); } catch (e) { ctx.erroreRete && ctx.erroreRete('Jupiter · protezione', e); } }   // 🛡 protezione su Jupiter delle posizioni reali
  if (BS.diagnosi) BS.diagnosi.seguiOmbre(S, prezzi, now);
  S.ultimoGiro = now; ctx.salva();
}

function veloce(b) {   // 🩸 crolli e rimbalzi: strategie e timeframe che vivono di movimenti di pochi minuti
  if (!b.acceso) return 0; const tfs = b.strategia === 'opportunista' ? (b.opp && b.opp.tfs) || [] : [b.tf];
  return (['capitolazione', 'rimbalzo'].includes(b.strategia) ? 2 : 0) + (tfs.some(t => ['1m', '3m', '5m', '15m'].includes(t)) ? 1 : 0);
}
async function giroBot(ctx, bot, prezzi, pausa, assente, fase, G) {
  const S = ctx.S, now = ctx.ora(), U = bot.uscite, cache = {};
  const vivo = () => { if (G && G.sig && G.sig.aborted) throw new Error('giro interrotto'); };
  const tutto = !fase, prima = tutto || fase === 'posizioni', dopo = tutto || fase === 'segnali';
  if (bot.impUsate !== bot.impVer) {   // impostazioni cambiate dall'utente: da questo giro sono in uso
    bot.impUsate = bot.impVer;
    if (bot.acceso && bot.impVer) ctx.log(bot, '⚙️ nuove impostazioni in uso: ' + (BS.strategie.ELENCO[bot.strategia] || {nome: bot.strategia}).nome + ' · ' + bot.tf + ' · ' + bot.universo.lista.length + ' crypto · ' + (bot.ordine.tipo === 'limite' ? 'limite' : 'mercato') + (bot.posizioni.length ? ' · le posizioni già aperte restano con le loro regole' : ''), 'info');
  }
  const candele = async (sym, tf = bot.tf, n) => {   // le posizioni usano il LORO timeframe (anche se poi il bot è stato cambiato)
    const k = sym + '|' + tf + '|' + (n || ''); if (k in cache) return cache[k];
    const fonte = String(sym).startsWith('sol:') ? 'GeckoTerminal · candele DEX' : 'Binance · candele';
    try { cache[k] = await (n ? ctx.fonte.candele(sym, tf, n) : ctx.fonte.candele(sym, tf)); ctx.okRete && ctx.okRete(fonte);
      const c = cache[k], ms = BS.TF[tf];   // qualità: candele mancanti o ferme
      if (BS.diagnosi && c && c.length > 1) { let bu = 0; for (let i = 1; i < c.length; i++) if (c[i].t - c[i - 1].t !== ms) bu++; BS.diagnosi.qualita(ctx.S, u.nome(sym) + ' ' + tf, {t: ctx.ora(), buchi: bu, ferma: ctx.ora() - c[c.length - 1].ct > 2 * ms}); }
    } catch (e) { cache[k] = null; ctx.erroreRete && ctx.erroreRete(fonte, e); }
    return cache[k];
  };
  const P = BS.strategie.parametri(bot.strategia, S.impostazioni.paramStrategie[bot.strategia]);

  // 1) ordini rimasti a metà
  if (prima && bot.inCorso.length) await O().risolvi(ctx, bot);

  // 2) USCITE (bloccata solo la crypto con un ordine incerto)
  if (prima) for (const pos of bot.posizioni.slice()) {
    if (O().bloccata(bot, pos.sym)) continue;
    const p = prezzi[pos.sym], c = await candele(pos.sym, pos.tf), Up = pos.U || U;   // 🦎 ogni posizione può avere le uscite del suo animale
    if (p > 0) pos.ultimo = p;
    let why = null, px = null;
    if (c && c.length) {
      let A0 = null;
      for (let j = 0; j < c.length; j++) {
        const k = c[j]; if (k.t < pos.t || k.t <= pos.lastCandleT) continue;   // solo candele iniziate DOPO l'acquisto
        pos.lastCandleT = k.t;
        if (assente && bot.modo !== 'reale') {   // ⏪ SIMULATO ONESTO: app chiusa → come avrebbe fatto la protezione su Jupiter (stop e obiettivo FERMI, nessun trailing/pareggio)
          const sl = pos.stop, ob = pos.obLibero ? Infinity : pos.obiettivo;
          if (k.l <= sl) { why = 'stop · ⏪ ricostruita (app chiusa: come lo stop su Jupiter)'; px = Math.min(sl, k.o); break; }
          if (k.h >= ob) { why = 'obiettivo · ⏪ ricostruita (app chiusa)'; px = Math.max(ob, k.o); break; }
          pos.candele++; continue;
        }
        const rif = !assente && pos.stopKt === k.t ? {stop: pos.stopK, motivo: pos.stopKm} : null;   // stop di inizio candela (vedi BS.uscite.suCandela)
        const r = X().suCandela(pos, k, Up, false, rif);
        if (r) { why = r.motivo; px = assente ? p : r.px; break; }           // app chiusa: si vende al prezzo di adesso (come farebbe il reale)
        pos.candele++;
        if (X().scaduta(pos, Up)) { why = pos.maxCandele > 0 && pos.candele >= pos.maxCandele ? 'fine orizzonte (' + pos.maxCandele + ' giorni)' : 'tempo massimo'; px = p || k.c; break; }
        if (Up.regola) { A0 = A0 || BS.ind.analyze(c); if (A0) { const m = BS.strategie.esci(pos.strategia, BS.strategie.vista(A0, c, j), BS.strategie.parametri(pos.strategia, S.impostazioni.paramStrategie[pos.strategia])); if (m) { why = m; px = p || k.c; break; } } }
      }
    }
    // 📸 stop all'inizio della candela in corso (prima di guardare il prezzo di adesso): servirà quando la candela si chiude
    if (!why && c && c.length && BS.TF[pos.tf]) { const tAp = c[c.length - 1].t + BS.TF[pos.tf]; if (pos.stopKt !== tAp) { pos.stopKt = tAp; pos.stopK = pos.stop; pos.stopKm = X().motivoStop(pos); } }
    if (!why && p > 0) { const r = X().suPrezzo(pos, p, Up); if (r) { why = r.motivo; px = r.px; } }
    if (pos.vendiOra) { why = 'vendita manuale'; px = p; }
    if (!why) continue;
    if (!(px > 0)) px = p;
    if (!(px > 0)) { logUnaVolta(ctx, bot, 'np' + pos.id, '⚠️ ' + pos.nome + ': devo vendere (' + why + ') ma il prezzo non è disponibile, riprovo', 'avviso'); continue; }
    vivo(), await O().esegui(ctx, bot, {lato: 'VENDI', sym: pos.sym, qty: pos.qty, prezzoRif: px, posId: pos.id, motivo: why});
  }

  // 3) freno di perdita
  const fr = freno(bot);
  if (prima && fr.bloccato && bot.soldi.vendiAlFreno) {
    for (const pos of bot.posizioni.slice()) {
      if (O().bloccata(bot, pos.sym)) continue;
      const p = prezzi[pos.sym]; if (p > 0) vivo(), await O().esegui(ctx, bot, {lato: 'VENDI', sym: pos.sym, qty: pos.qty, prezzoRif: p, posId: pos.id, motivo: 'freno di perdita'});
    }
  }
  const crolloOk = BS.strategie.attive().includes('crollo');   // la strategia del crollo è accesa (pagina STRATEGIE)
  const soloCrollo = camDiBot(bot) && crolloOk && (crolloAttivo(S, now) || (!!pausa && bot.filtroBtc !== false));   // 🦎 in crollo o in pausa BTC: solo supporti solidi
  let blocco = !bot.acceso ? 'bot spento' : bot.modo === 'reale' && !realeAperto(S) ? '🔒 reale chiuso: nessuna strategia confermata dal Lab e sblocco manuale spento' : fr.bloccato ? '🛑 freno: perdita ' + u.usd(fr.perdita) + ' ≥ ' + u.usd(bot.soldi.frenoUsd) : frenoGiorno(ctx, bot) || ((camDiBot(bot) && crolloOk) || bot.strategia === 'crollo' || bot.filtroBtc === false ? '' : pausa);   // ₿ filtro spento: la pausa non ferma questo bot   // 🦎🩸 il Supporto nel crollo lavora proprio durante la pausa
  if (blocco && BS.diagnosi && BS.diagnosi.occBlocco) BS.diagnosi.occBlocco(S, bot, blocco, now);
  if (blocco !== (bot.blocco || '')) {
    // la ₿ pausa è di tutti i bot: è già scritta una volta sola nel log («⏸ ₿ pausa…» / «▶️ pausa BTC finita»), non una riga per bot
    const diPausa = x => !!x && /^₿ pausa/.test(x);
    if (blocco && blocco !== 'bot spento' && !diPausa(blocco)) ctx.log(bot, '⛔ nuovi acquisti fermi: ' + blocco, 'avviso');
    else if (!blocco && bot.blocco && bot.blocco !== 'bot spento' && !diPausa(bot.blocco)) ctx.log(bot, '✅ acquisti di nuovo consentiti', 'info');
    bot.blocco = blocco;
  }

  // 4) ordini limite (limite onesto: contano solo le candele DOPO l'ordine; dopo il tocco compra solo se il prezzo ATTUALE ≤ limite + tolleranza)
  if (prima) for (const o of bot.ordini.slice()) {
    const p = prezzi[o.sym], via = t => { bot.ordini = bot.ordini.filter(x => x !== o); ctx.log(bot, t, 'info'); ctx.salva(); };
    if (o.scade && now >= o.scade) { limiteOmbra(ctx, bot, o, 'scaduti', p); via('⌛ ' + o.nome + ': ordine limite a ' + u.prezzo(o.livello) + ' scaduto'); continue; }
    // annullo automatico: con scadenza, se il prezzo è scappato in alto (occasione persa); sempre, se è sceso sotto lo stop previsto
    if (p > 0 && o.stopP > 0 && p < o.stopP) { limiteOmbra(ctx, bot, o, 'sottoStop', p); via('🛑 ' + o.nome + ': prezzo ' + u.prezzo(p) + ' sotto lo stop previsto ' + u.prezzo(o.stopP) + ' → ordine limite annullato (comprare ora vorrebbe dire entrare già oltre lo stop)'); continue; }
    if (!o.toccato) {
      const c = await candele(o.sym, o.tf || bot.tf);
      if ((c && c.some(k => k.t >= o.t0 && k.l <= o.livello)) || (p > 0 && p <= o.livello)) { o.toccato = true; ctx.salva(); }
    }
    // «scappato» = salito di 1 ATR sopra il prezzo di QUANDO è stato messo l'ordine (non sopra il limite: un limite sul supporto
    // sta spesso più di 1 ATR sotto il prezzo fin dall'inizio, e veniva annullato dopo pochi secondi senza mai poter essere eseguito)
    const base = Math.max(o.livello, o.p0 > 0 ? o.p0 : 0);
    const baseS = o.toccato ? o.livello : base;   // toccato il limite e poi risalito di 1 ATR: anche questo è «scappato» (prima restava fino alla scadenza)
    if (o.scade && p > 0 && o.atr > 0 && p > baseS + o.atr) { limiteOmbra(ctx, bot, o, 'scappati', p); via('↗️ ' + o.nome + ': prezzo scappato a ' + u.prezzo(p) + ' (+1 ATR sopra ' + (o.toccato ? 'il limite toccato ' + u.prezzo(o.livello) : base > o.livello ? 'il prezzo di quando è stato messo l\'ordine, ' + u.prezzo(base) : 'il limite ' + u.prezzo(o.livello)) + ') → ordine annullato, posto libero'); continue; }
    if (!o.toccato || blocco || O().bloccata(bot, o.sym)) continue;
    if (soloCrollo && pausa && !(o.sig && o.sig.strategia === 'crollo')) continue;   // 🦎 in pausa BTC compra solo gli ordini del crollo
    const max = o.livello * (1 + bot.ordine.tolPct / 100);
    if (!(p > 0)) continue;
    if (p > max) { if (!o.attesaScritta) { o.attesaScritta = true; ctx.log(bot, '⏸ ' + o.nome + ': limite ' + u.prezzo(o.livello) + ' toccato, ma il prezzo ora è ' + u.prezzo(p) + ' (' + u.pct((p / o.livello - 1) * 100) + ', oltre la tolleranza ' + bot.ordine.tolPct + '%) → non compro, aspetto (lo scrivo una volta sola)', 'info'); } continue; }
    bot.ordini = bot.ordini.filter(x => x !== o);
    vivo(); const fatto = await compra(ctx, bot, {sym: o.sym, nome: o.nome, mint: o.mint, dec: o.dec, tf: o.tf, sig: o.sig, atr: o.atr, tCandela: o.tCandela, motivo: '🎯 limite · ' + o.motivo, ind: o.ind, liq: o.liq, reg: o.reg}, p);
    if (fatto && BS.diagnosi) BS.diagnosi.limite(ctx.S, 'eseguiti');
  }

  // 5) nuovi segnali: una volta per candela chiusa, una posizione per crypto per bot
  if (blocco) return;
  const lungo = lungoDi(bot);
  if (prima && lungo) for (const pos of bot.posizioni.slice()) {   // 🌊 parti 2 e 3: solo se scende ancora di 1 e 2 ATR (e resta sopra lo stop)
    if (!(pos.parti >= 1 && pos.parti < 3 && pos.atr0 > 0 && pos.parte > 0) || O().bloccata(bot, pos.sym)) continue;
    const p = prezzi[pos.sym]; if (!(p > 0 && p <= pos.entry0 - pos.parti * pos.atr0 && p > pos.stop * 1.02)) continue;
    const imp = u.r6(Math.min(pos.parte, disponibile(bot))); if (!(imp >= 1)) { logUnaVolta(ctx, bot, 'parte' + pos.id, '⏭ ' + pos.nome + ': parte ' + (pos.parti + 1) + ' non comprata, budget insufficiente', 'info'); continue; }
    vivo(), await O().esegui(ctx, bot, {lato: 'COMPRA', sym: pos.sym, importo: imp, prezzoRif: p, motivo: '🌊 parte ' + (pos.parti + 1) + ' di 3'}, {aggiungiA: pos.id, sig: {}, atr: pos.atr0, mint: pos.mint, dec: pos.dec, tf: pos.tf, strategia: pos.strategia});
  }
  const cand = [], opp = bot.strategia === 'opportunista', TFS = lungo ? ['1d'] : opp ? BS.TF_ELENCO.filter(t => bot.opp && bot.opp.tfs.includes(t)) : [bot.tf];
  // 🦎 Camaleonte: oltre alla sua strategia guarda anche i crolli su 4h; in modalità crollo (o in pausa BTC) SOLO i supporti nel crollo su 4h e 1d
  const cam = camDiBot(bot) && crolloOk, coppie = soloCrollo ? [['crollo', '4h'], ['crollo', '1d']] : TFS.map(t => [bot.strategia, t]).concat(cam && !lungo ? [['crollo', '4h']] : []);
  const Pc = cam ? BS.strategie.parametri('crollo', S.impostazioni.paramStrategie.crollo) : null;
  const classifica = !!(BS.strategie.ELENCO[bot.strategia] || {}).classifica;   // 🔄 rotazione: serve la classifica intera, niente giro a pezzi
  if (!dopo) return;
  const L = bot.universo.lista, n0 = L.length, c0 = (bot._cur || 0) % Math.max(1, n0); let finito = true, rifBtc = null;
  for (let i = 0; i < n0; i++) {
    const it = L[(c0 + i) % n0], sym = it.sym;
    vivo();
    if (G && G.scade && !classifica && i > 0 && Date.now() > G.scade) { bot._cur = (c0 + i) % n0; finito = false; break; }   // tempo del giro finito: riprendo da qui al prossimo
    if (S.fermeLunghe && S.fermeLunghe[sym] > now) continue;   // candele ferme da oltre un mese: pausa di 30 giorni per tutti i bot
    if (haSym(bot, sym) || (bot.cool[sym] || 0) > now) continue;
    const vt = BS.universi.vietato(S, bot, it); if (vt) { logUnaVolta(ctx, bot, 'v' + sym, '⏭ ' + vt, 'info'); continue; }
    if (bot.fermi && bot.fermi[sym] && now - bot.fermi[sym] < 12 * 3600e3) continue;   // candele ferme: salto per 12 ore (una riga sola nel log)
    if (lungo && String(sym).startsWith('sol:')) { logUnaVolta(ctx, bot, 'lsol' + sym, '⏭ ' + it.nome + ': il Rimbalzo lungo usa solo crypto con storia lunga su Binance (non le solo-Solana)', 'info'); continue; }
    let meglio = null;
    for (const [sid, tf] of coppie) {   // 🧭 Opportunista: guarda tutti i timeframe accesi e tiene il segnale migliore (una posizione per crypto)
      if (String(sym).startsWith('sol:') && !BS.dex.binanceDi(it.mint) && !BS.dex.DEX_TF[tf]) { logUnaVolta(ctx, bot, 'gt' + tf, '⏭ ' + tf + ' non disponibile per le nuove nate (GeckoTerminal)', 'info'); continue; }
      const kc = cam ? sym + '|' + tf + '|' + sid : opp ? sym + '|' + tf : sym;
      if ((bot.ultimaCandela[kc] || 0) >= ultimaChiusaAttesa(tf, now)) continue;   // candela già valutata: non riscarico (liste lunghe come la Top 200)
      const c = await candele(sym, tf, lungo ? 400 : undefined); if (!c || c.length < 60) continue;
      // su 1d come il Lab (che giudica solo crypto con almeno 200 candele): niente acquisti su crypto con meno di 200 giorni (es. HYPE)
      if (tf === '1d' && c.length < 200) { logUnaVolta(ctx, bot, 'st200' + sym + tf, '⏭ ' + it.nome + ': storia troppo corta su ' + tf + ' (' + c.length + ' candele, servono 200 come nel Lab): non compro', 'info'); continue; }
      if (lungo && c.length < 365) { logUnaVolta(ctx, bot, 'lst' + sym, '⏭ ' + it.nome + ': meno di un anno di storia, il Rimbalzo lungo la salta', 'info'); continue; }
      const last = c[c.length - 1];
      if (now - last.t > 30 * 86400e3) { S.fermeLunghe = S.fermeLunghe || {}; S.fermeLunghe[sym] = now + 30 * 86400e3; ctx.log(null, '⏸ ' + it.nome + ': candele ferme da ' + Math.round((now - last.t) / 86400e3) + ' giorni (non si scambia più su Binance?): la salto per 30 giorni in tutti i bot', 'info'); break; }
      if (last.t < ultimaChiusaAttesa(tf, now) - 3 * BS.TF[tf]) { bot.fermi = bot.fermi || {}; bot.fermi[sym] = now; ctx.log(bot, '⏭ ' + it.nome + ': candele ferme da ' + Math.round((now - last.t) / 3600e3) + ' ore (non si scambia più?), la salto per 12 ore', 'info'); break; }
      if (last.t < ultimaChiusaAttesa(tf, now)) continue;   // dati non aggiornati: niente segnali
      if ((bot.ultimaCandela[kc] || 0) >= last.t) continue; bot.ultimaCandela[kc] = last.t;
      const A0 = BS.ind.analyze(c); if (!A0) continue;
      if (sid === 'claude' && !rifBtc) rifBtc = BS.strategie.mappaRif(await candele('BTCUSDT', '1d', 120));   // 🧠 forza relativa contro BTC
      const A = BS.strategie.vista(A0, c, c.length - 1, sid === 'claude' ? rifBtc : null); let sig = BS.strategie.segnale(sid, A, sid === bot.strategia ? P : Pc);
      if (!sig && A._scarto && sid === 'crollo') {   // 🩸 quasi crollo: una riga per crypto, timeframe e candela (anche se lo guardano più bot)
        const Q = S.quasiCrolli = S.quasiCrolli || [], tc = c[c.length - 1].t;
        if (!Q.some(q => q.sym === sym && q.tf === tf && q.tc === tc)) { Q.push({t: now, tc, sym, tf, giu: A._scarto.giu, motivo: A._scarto.motivo}); if (Q.length > 60) Q.splice(0, Q.length - 60); }
      }
      if (!sig) continue;
      if (sid !== bot.strategia) sig = Object.assign({}, sig, {strategia: sid, motivo: '🦎🩸 ' + sig.motivo});
      if (!meglio || sig.score > meglio.sig.score) meglio = {it, A, sig, tf, p: prezzi[sym] > 0 ? prezzi[sym] : null};
    }
    if (meglio) cand.push(meglio);
  }
  if (finito) bot._cur = 0;
  cand.sort((a, b) => b.sig.score - a.sig.score);
  // 🌊 rotazione: a metà orizzonte una posizione ferma lascia il posto a una crypto più promettente (una per giro)
  if (lungo && cand.length && pieno(bot)) {
    const ferma = bot.posizioni.filter(p => p.maxCandele > 0 && p.candele >= p.maxCandele / 2 && !O().bloccata(bot, p.sym) && prezzi[p.sym] > 0 && prezzi[p.sym] < p.entry + 0.5 * (p.atr0 || 0))
      .sort((a, b) => prezzi[a.sym] / a.entry - prezzi[b.sym] / b.entry)[0];
    if (ferma) vivo(), await O().esegui(ctx, bot, {lato: 'VENDI', sym: ferma.sym, qty: ferma.qty, prezzoRif: prezzi[ferma.sym], posId: ferma.id, motivo: 'rotazione: ferma da metà orizzonte, ' + u.nome(cand[0].it.sym) + ' è più promettente'});
  }
  for (const x of cand) {
    const sym = x.it.sym, nome = u.nome(sym);
    if (pieno(bot)) { ctx.log(bot, '⏭ ' + nome + ': segnale saltato, ' + txtPieno(bot), 'info'); occasione(ctx, sym, 'posizioni massime'); continue; }
    const cf = conflitto(S, bot, sym, x.it.mint, x.tf); if (cf) { ctx.log(bot, '⏭ ' + cf, 'info'); occasione(ctx, sym, 'crypto già in un altro bot'); continue; }
    const sS = x.sig.strategia || bot.strategia, tipoO = opp || sS === 'crollo' ? (BS.strategie.ELENCO[sS] || {}).ordineConsigliato || bot.ordine.tipo : bot.ordine.tipo;   // 🦎🩸 il crollo compra SEMPRE con limite sul supporto (anche se il bot è impostato a mercato)   // 🧭 Opportunista: ordine consigliato da ogni strategia
    if (tipoO === 'limite') {
      const lim = u.num(x.sig.livello) ? x.sig.livello : x.A.close - bot.ordine.distAtr * x.A.atr; if (!(lim > 0)) continue;
      if (x.p > 0 && x.p <= lim) { vivo(); await compra(ctx, bot, {sym, nome, mint: x.it.mint, dec: x.it.dec, tf: x.tf, sig: x.sig, atr: x.A.atr, tCandela: x.A.t, motivo: x.sig.motivo, ind: indDi(x.A, x.sig), liq: x.it.liq, reg: camDi(bot, x.A, S)}, x.p); continue; }
      const sm = BS.config.scadenzaMs(bot.ordine, x.tf), lvL = X().livelliIniziali(bot.uscite, x.sig, lim, x.A.atr);
      const o = {id: S.seq++, sym, nome, mint: x.it.mint, dec: x.it.dec, tf: x.tf, livello: lim, p0: x.p || x.A.close, t0: now, scade: sm ? now + sm : null, stopP: lvL ? lvL.stop : null, toccato: false, sig: x.sig, atr: x.A.atr, tCandela: x.A.t, motivo: x.sig.motivo, ind: indDi(x.A, x.sig), liq: x.it.liq, reg: camDi(bot, x.A, S)};
      bot.ordini.push(o); ctx.salva(); if (BS.diagnosi) BS.diagnosi.limite(S, 'creati');
      ctx.log(bot, '📌 ' + nome + ': ordine limite a ' + u.prezzo(lim) + ' (ora ' + u.prezzo(x.p || x.A.close) + ', tolleranza +' + bot.ordine.tolPct + '%) · ' + (sm ? 'scade tra ' + UI_durata(sm) : 'senza scadenza') + ' · ' + x.sig.motivo, 'info');
      continue;
    }
    const p = x.p; if (!(p > 0)) continue;
    const chase = u.num(x.sig.chase) ? x.sig.chase : 0.5;
    if (p > x.A.close + chase * x.A.atr || p < x.A.close - 0.5 * x.A.atr) { ctx.log(bot, '⏭ ' + nome + ': segnale saltato, prezzo già lontano dalla candela del segnale', 'info'); occasione(ctx, sym, 'prezzo già lontano'); continue; }
    vivo(); await compra(ctx, bot, {sym, nome, mint: x.it.mint, dec: x.it.dec, tf: x.tf, sig: x.sig, atr: x.A.atr, tCandela: x.A.t, motivo: x.sig.motivo, ind: indDi(x.A, x.sig), liq: x.it.liq, reg: camDi(bot, x.A, S)}, p);
  }
}

// controlli comuni prima di un acquisto (budget, posizioni, anti-doppione, tetto, livelli coerenti) e invio alla macchina degli ordini
// limite non eseguito: conto e seguo nel tempo (avrebbe toccato il livello? come sarebbe finita?)
function limiteOmbra(ctx, bot, o, evento, p) {
  if (!BS.diagnosi) return; BS.diagnosi.limite(ctx.S, evento); occasione(ctx, o.sym, 'ordine limite ' + evento);
  const lv = X().livelliIniziali(bot.uscite, o.sig || {}, o.livello, o.atr); if (!lv) return;
  BS.diagnosi.ombra(ctx.S, {tipo: 'limite', cat: evento, b: bot.id, bn: bot.nome, sym: o.sym, nome: o.nome, tf: o.tf || bot.tf, s: (o.sig && o.sig.strategia) || bot.strategia,
    t: ctx.ora(), p: p > 0 ? p : o.livello, livello: o.livello, stop: lv.stop, ob: lv.obiettivo, atr: o.atr, costo: 2 * (ctx.S.impostazioni.costi.feePct + ctx.S.impostazioni.costi.slipPct)});
  // 📊 «e se avessi comprato a mercato?»: stessa operazione al prezzo del momento del segnale (solo per gli ordini scappati)
  const lvM = evento === 'scappati' && o.p0 > 0 ? X().livelliIniziali(bot.uscite, o.sig || {}, o.p0, o.atr) : null;
  if (lvM) BS.diagnosi.ombra(ctx.S, {tipo: 'limite', cat: 'scappati → a mercato', mercato: true, b: bot.id, bn: bot.nome, sym: o.sym, nome: o.nome, tf: o.tf || bot.tf, s: (o.sig && o.sig.strategia) || bot.strategia,
    t: ctx.ora(), p: o.p0, stop: lvM.stop, ob: lvM.obiettivo, atr: o.atr, costo: 2 * (ctx.S.impostazioni.costi.feePct + ctx.S.impostazioni.costi.slipPct)});
}
// ogni acquisto passa di qui: se il segnale viene SCARTATO lo seguo nel tempo (diagnosi: i filtri proteggono o fanno perdere occasioni?)
async function compra(ctx, bot, d, p) {
  const n0 = ctx.S.log.length, ok = await compraVero(ctx, bot, d, p);
  if (!ok && BS.diagnosi && p > 0 && d && d.sig) {
    const ult = ctx.S.log.slice(n0).reverse().find(l => /^⏭/.test(l.testo || '')), testo = ult ? ult.testo : 'esecuzione non riuscita';
    const cat = (CATEGORIE.find(([re]) => re.test(testo)) || [0, ult ? 'altro' : 'esecuzione'])[1], k = ctx.S.impostazioni.costi, att = p * (1 + k.slipPct / 100);
    const lv = X().livelliIniziali(bot.uscite, d.sig, att, d.atr);
    occasione(ctx, d.sym, cat);
    if (lv) BS.diagnosi.ombra(ctx.S, {tipo: 'segnale', cat, motivo: testo.slice(0, 120), b: bot.id, bn: bot.nome, sym: d.sym, nome: d.nome, tf: d.tf || bot.tf, s: (d.sig && d.sig.strategia) || bot.strategia,
      t: ctx.ora(), p: att, stop: lv.stop, ob: lv.obiettivo, atr: d.atr, costo: 2 * (k.feePct + k.slipPct)});
  }
  if (ok && d && BS.diagnosi && BS.diagnosi.occComprata) BS.diagnosi.occComprata(ctx.S, d.sym, ctx.ora());
  if (ok && bot.modo === 'sim' && d && d.mint && ctx.preventivo) {   // costo vero: preventivo Jupiter dello stesso acquisto (non compra niente)
    const pos = bot.posizioni[bot.posizioni.length - 1], usd = pos ? pos.costo : 0;
    ctx.preventivo(d.mint, d.dec, usd).then(r => { if (BS.diagnosi) BS.diagnosi.costo(ctx.S, r && r.eff > 0
      ? {t: ctx.ora(), nome: d.nome, usd: Math.round(usd * 100) / 100, costoPct: Math.round((r.eff / p - 1) * 1e4) / 100, impatto: Math.round(r.impatto * 1e3) / 1e3, feeBps: r.feeBps}
      : {t: ctx.ora(), nome: d.nome, usd, costoPct: null, errore: r && r.errore || 'nessuna risposta'}); }, () => {});
  }
  return ok;
}
async function compraVero(ctx, bot, d, p) {
  const S = ctx.S, lungo = lungoDi(bot), prof = BS.profili.perAcquisto(bot, d, S), sm = prof ? prof.smart : smartDi(bot), Uq = prof ? prof.uscite : bot.uscite;
  if (pieno(bot)) { ctx.log(bot, '⏭ ' + d.nome + ': ' + txtPieno(bot) + ' raggiunte', 'info'); return false; }
  const cf = conflitto(S, bot, d.sym, d.mint, d.tf); if (cf) { ctx.log(bot, '⏭ ' + cf, 'info'); return false; }
  const k = S.impostazioni.costi, att = p * (1 + k.slipPct / 100), lv = X().livelliIniziali(Uq, d.sig, att, d.atr);
  if (!lv) { ctx.log(bot, '⏭ ' + d.nome + ': segnale saltato, stop/obiettivo incoerenti col prezzo attuale (o stop troppo lontano)', 'info'); return false; }
  const cRT = 2 * (k.feePct + k.slipPct);   // costi di andata e ritorno in %
  if ((att - lv.stop) / att * 100 < 1.5 * cRT) { ctx.log(bot, '⏭ ' + d.nome + ': stop dentro i costi (' + ((att - lv.stop) / att * 100).toFixed(2).replace('.', ',') + '% contro costi ' + cRT.toFixed(2).replace('.', ',') + '% andata e ritorno)', 'info'); return false; }
  const esi = prof ? prof.v.esigenza : bot.profilo && bot.profilo.tipo === 'manopole' ? bot.profilo.m[1] : null;   // 🔍 esigenza del profilo, misurata rispetto alla strategia del segnale
  const rrMin = esi == null ? 0 : BS.profili.rrMin(esi, (d.sig && d.sig.strategia) || bot.strategia), rr = (lv.obiettivo - att) / (att - lv.stop);
  if (rrMin > 0 && rr < rrMin * 0.999) { ctx.log(bot, '⏭ ' + d.nome + ': esigenza del profilo, guadagno previsto ' + rr.toFixed(2).replace('.', ',') + '× il rischio (minimo ' + String(rrMin).replace('.', ',') + '×)', 'info'); return false; }
  const ani = prof ? ' · 🦎→' + BS.profili.ANIMALI[prof.id].ico + ' ' + BS.profili.ANIMALI[prof.id].nome + ': ' + prof.perche : '';
  let imp = importo(bot, att, lv.stop), ridotto = '';
  if (sm && sm.rischioPct > 0) {   // smart: importo dal rischio (perdita allo stop = rischio% del budget), mai oltre budget / posizioni max
    // e mai oltre l'importo fisso scelto da te: la smart può solo RIDURRE (prima poteva comprare 16,67 $ con «importo 10 $»)
    const dist = (att - lv.stop) / att, d0 = disponibile(bot), tetto = bot.soldi.importoModo === 'fisso' && bot.soldi.importo > 0 ? bot.soldi.importo : Infinity;
    imp = dist > 0 ? u.r6(Math.min(bot.soldi.budget * sm.rischioPct / 100 / dist, bot.soldi.budget / Math.max(1, bot.soldi.posMax), tetto, d0)) : null;
    if (!(imp >= 1)) imp = null;
  }
  const imp0 = imp, rid = [];   // per spiegare un importo diventato troppo piccolo
  if (imp != null && sm && sm.rischioPct > 0) rid.push('rischio ' + String(sm.rischioPct).replace('.', ',') + '%');
  if (imp != null && d.sig && d.sig.dimensione > 0 && d.sig.dimensione < 1) { imp = u.r6(imp * d.sig.dimensione); rid.push(d.sig.dimensione === 0.5 ? 'metà (capitolazione)' : '1 parte su 3'); }   // capitolazione: metà · rimbalzo lungo: 1 parte su 3
  const taglio = ribassoDi(bot, S) ? (sm ? sm.mercatoPct : lungo ? 50 : 0) : 0;
  if (imp != null && taglio > 0) {
    if (taglio >= 100) { contaSmart(ctx, bot, 'saltato', 'mercato in ribasso'); logUnaVolta(ctx, bot, 'smm', '⏭ smart: mercato in ribasso, nessun acquisto (taglio 100%)', 'info'); return false; }
    imp = u.r6(imp * (1 - taglio / 100)); ridotto = ' · importo −' + taglio + '% (BTC in ribasso)'; rid.push('−' + taglio + '% BTC in ribasso');
  }
  if (imp != null && !(imp >= 1)) { if (imp0 >= 1) { ctx.log(bot, '⏭ ' + d.nome + ': importo troppo piccolo dopo le riduzioni (' + u.usd(imp) + ': ' + rid.join(' × ') + ')', 'info'); return false; } imp = null; }
  if (imp != null && bot.modo === 'reale') {   // limiti del reale scritti nel codice + tetto per token delle nuove nate
    imp = Math.min(imp, u.r6(bot.soldi.budget * BS.reale.LIMITI.quotaOperazioneMax));
    if (bot.universo.tipo === 'nate') imp = Math.min(imp, S.impostazioni.tettoNate || 0);
    if (!(imp >= 1)) imp = null;
  }
  if (imp != null && bot.modo === 'reale' && S.impostazioni.reale && S.impostazioni.reale.protezioneJup && BS.protezione && imp < BS.protezione.MIN_USD) {
    // 🛡 sotto i 10,5 $ Jupiter non accetta la protezione: alzo fino a 10,5 $ solo se l'importo PRIMA delle riduzioni lo consentiva, altrimenti salto
    const M = BS.protezione.MIN_USD, tetto = Math.min(imp0 || 0, u.r6(bot.soldi.budget * BS.reale.LIMITI.quotaOperazioneMax), disponibile(bot), bot.universo.tipo === 'nate' ? (S.impostazioni.tettoNate || 0) : Infinity);
    if (tetto >= M) { ridotto += ' · alzato a ' + u.usd(M) + ' per la protezione Jupiter'; imp = M; }
    else { ctx.log(bot, '⏭ ' + d.nome + ': importo ' + u.usd(imp) + ' sotto i ' + u.usd(M) + ' minimi della protezione Jupiter (e non posso alzarlo: budget o rischio) → non compro senza protezione', 'info'); return false; }
  }
  if (imp == null) { ctx.log(bot, '⏭ ' + d.nome + ': segnale saltato, budget insufficiente (disponibile ' + u.usd(disponibile(bot)) + ')', 'info'); return false; }
  const tt = oltreTetto(S, bot, d.sym, imp); if (tt) { ctx.log(bot, '⏭ ' + d.nome + ': ' + tt, 'info'); return false; }
  if (sm && sm.impattoPct > 0 && d.liq > 0) {   // impatto stimato sul prezzo: importo / metà della liquidità del pool
    const imx = imp / (d.liq / 2) * 100;
    if (imx > sm.impattoPct) { contaSmart(ctx, bot, 'saltato', 'liquidità'); ctx.log(bot, '⏭ smart: ' + d.nome + ' saltata, il tuo ordine sposterebbe il prezzo di circa ' + imx.toFixed(2) + '% (max ' + sm.impattoPct + '%)', 'info'); return false; }
  }
  if (sm && sm.gruppoMax > 0 && bot.posizioni.length >= sm.gruppoMax) {   // non comprare troppe crypto che si muovono insieme
    const n = await simili(ctx, bot, d.sym);
    if (n >= sm.gruppoMax) { contaSmart(ctx, bot, 'saltato', 'crypto simili'); ctx.log(bot, '⏭ smart: ' + d.nome + ' saltata, si muove come ' + n + ' posizioni già aperte (max ' + sm.gruppoMax + ' simili)', 'info'); return false; }
  }
  const r = await O().esegui(ctx, bot, {lato: 'COMPRA', sym: d.sym, importo: imp, prezzoRif: p, motivo: d.motivo + ridotto + ani},
    {sig: d.sig, atr: d.atr, tCandela: d.tCandela, motivo: d.motivo + ridotto + ani, U: prof ? prof.uscite : null, animale: prof ? prof.id : (bot.profilo && bot.profilo.animale) || null, mint: d.mint, dec: d.dec, tf: d.tf || bot.tf, strategia: (d.sig && d.sig.strategia) || bot.strategia, stopPrevisto: lv.stop, obiettivoPrevisto: lv.obiettivo,
      ind: Object.assign({}, d.ind || {}, {rbL: !!(S.mercato || {}).btcRibassoLento, rbR: !!(S.mercato || {}).btcRibassoRapido, rbRegola: bot.regimeBtc || 'rapido'}), lungoGiorni: lungo ? (bot.lungo && bot.lungo.giorni) || 30 : null});
  if (r === 'confermato' && sm) { contaSmart(ctx, bot, 'comprati'); if (ridotto) contaSmart(ctx, bot, 'ridotti'); }
  return r === 'confermato';
}

BS.motore = {ribassoDi, crolloAttivo, contaSalto, correlazione, frenoGiorno, regimeBtc, giro, giroBot, compra, realeAperto, strategiaConfermata, freno, disponibile, impegnato, nonRealizzato, conflitto, oltreTetto, importo, occupati, alSicuro, pieno};
})(globalThis.BS = globalThis.BS || {});
