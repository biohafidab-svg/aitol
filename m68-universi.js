/* m68-universi.js — UNIVERSI che si aggiornano da soli e aggiunta di crypto per nome o indirizzo.
   - 🐸 MEME affermate: simboli noti risolti su Jupiter al token VERIFICATO con più liquidità → si salva l'indirizzo (mint);
   - 🤖 AUTOMATICO: classifica Jupiter «punteggio organico» 1h, filtrata (verificato o semaforo verde, liquidità, età), rinnovata ogni 6 ore;
   - 🐣 NUOVE NATE: token recenti con un minimo di liquidità; SOLO SIMULAZIONE salvo sblocco apposito con tetto per token;
   - il bot compra sempre e solo tramite indirizzo: il nome serve solo a cercarlo e a mostrarlo. */
(function (BS) {
'use strict';
const u = BS.u;
const MEME = ['BONK', 'WIF', 'POPCAT', 'MEW', 'BOME', 'PENGU', 'FARTCOIN', 'MOODENG', 'GIGA', 'PNUT'];
const OGNI = {auto: 6 * 3600e3, nate: 15 * 60e3, semaforo: 6 * 3600e3};
const FILTRI = {auto: {liqMin: 300000, etaGiorni: 7, max: 12}, nate: {liqMin: 20000, oreMin: 2, oreMax: 72, max: 10}};
const voce = t => { const sym = 'sol:' + t.mint; BS.nomi[sym] = t.simbolo || u.corto(t.mint); return {sym, nome: BS.nomi[sym], mint: t.mint, dec: t.dec, liq: t.liquidita > 0 ? Math.round(t.liquidita) : undefined}; };
// sceglie il token giusto per un simbolo: verificato, simbolo identico, liquidità massima
function scegli(lista, simbolo) {
  const L = lista.filter(t => t.verificato && String(t.simbolo).toUpperCase() === simbolo.toUpperCase() && !t.sus).sort((a, b) => b.liquidita - a.liquidita);
  return L[0] || null;
}
async function meme(tok) {
  const out = [];
  for (const s of MEME) { try { const t = scegli(await tok.cerca(s), s); if (t) out.push(voce(t)); } catch (e) { /* uno che manca non blocca gli altri */ } }
  return out;
}
// stablecoin (valgono ~1 $ e non si muovono): inutili da comprare per guadagnare
const stabile = t => /^(USDC|USDT|USDS|PYUSD|USD1|USDE|USDG|FDUSD|DAI|EURC|CASH|JUPUSD|USDH|USX|UXD)$/i.test(t.simbolo) || /usd/i.test(t.simbolo) && t.prezzo > 0.97 && t.prezzo < 1.03 || (t.prezzo > 0.985 && t.prezzo < 1.015 && t.ch24 != null && Math.abs(t.ch24) < 0.6);
function filtraAuto(lista, ora) {
  const F = FILTRI.auto; lista = lista.filter(t => !BS.dex.tokenizzata(t));
  return lista.filter(t => !t.sus && t.verificato && t.liquidita >= F.liqMin && t.nato && ora - t.nato >= F.etaGiorni * 864e5 && t.mint !== BS.reale.USDC && !stabile(t));
}
function filtraNate(lista, ora) {
  const F = FILTRI.nate;
  return lista.filter(t => !t.sus && t.liquidita >= F.liqMin && t.nato && ora - t.nato >= F.oreMin * 3600e3 && ora - t.nato <= F.oreMax * 3600e3 && t.audit && t.audit.mintAuthorityDisabled !== false && t.audit.freezeAuthorityDisabled !== false).slice(0, F.max);
}
// aggiorna la lista di un bot automatico / nuove nate tenendo le crypto con posizioni o ordini aperti; scrive nel log chi entra e chi esce
function sostituisciLista(ctx, bot, nuove) {
  const tieni = new Set(bot.posizioni.concat(bot.ordini, bot.inCorso).map(x => x.sym)), prima = new Set(bot.universo.lista.map(x => x.sym));
  const L = nuove.slice(); bot.universo.lista.forEach(x => { if (tieni.has(x.sym) && !L.some(y => y.sym === x.sym)) L.push(x); });
  const dopo = new Set(L.map(x => x.sym)), entra = L.filter(x => !prima.has(x.sym)).map(x => x.nome), esce = bot.universo.lista.filter(x => !dopo.has(x.sym)).map(x => x.nome);
  bot.universo.lista = L; bot.universo.aggiornato = ctx.ora();
  if (entra.length || esce.length) ctx.log(bot, '🔄 lista aggiornata' + (entra.length ? ' · entrano: ' + entra.join(', ') : '') + (esce.length ? ' · escono: ' + esce.join(', ') : ''), 'info');
}
// un passo di aggiornamento per giro (le fonti hanno limiti di richieste): deps = {tok, jup, rpc}
async function aggiorna(ctx, deps) {
  const S = ctx.S, now = ctx.ora(); S.semafori = S.semafori || {};
  for (const b of S.bots) {
    const tipo = b.universo.tipo; if (tipo !== 'auto' && tipo !== 'nate') continue;
    if (b.universo.aggiornato && now - b.universo.aggiornato < OGNI[tipo]) continue;
    try {
      let L = tipo === 'auto' ? filtraAuto(await deps.tok.categoria('toporganicscore', '1h'), now) : filtraNate(await deps.tok.recenti(), now).filter(t => !BS.dex.tokenizzata(t));
      if (tipo === 'auto') {   // 🤖 solo token che esistono anche su Binance (candele Binance), come nella vecchia app
        if (deps.fonte && deps.fonte.collega) await deps.fonte.collega(L.filter(t => !(S.binanceDi || {})[t.mint]), now);
        L = L.filter(t => BS.dex.binanceDi(t.mint)).slice(0, FILTRI.auto.max);
      }
      sostituisciLista(ctx, b, L.map(voce)); ctx.okRete && ctx.okRete('elenchi Jupiter'); }
    catch (e) { b.universo.aggiornato = now - OGNI[tipo] + 5 * 60e3; ctx.erroreRete && ctx.erroreRete('elenchi Jupiter', e); }
    return;   // al massimo un elenco per giro
  }
  // coppie Binance dei token Solana delle liste (non nuove nate): nuovi subito, gli altri ricontrollati ogni 7 giorni
  if (deps.fonte && deps.fonte.collega) {
    const B = S.binanceDi = S.binanceDi || {}, viste = new Map();
    S.bots.forEach(b => { if (b.universo.tipo !== 'nate') b.universo.lista.forEach(x => { if (x.mint && String(x.sym).startsWith('sol:')) viste.set(x.mint, {mint: x.mint, simbolo: x.nome}); }); });
    const da = Array.from(viste.values()).filter(v => !B[v.mint] || now - B[v.mint].t > 7 * 864e5).slice(0, 30);
    if (da.length) {
      try { await deps.fonte.collega(da, now); ctx.okRete && ctx.okRete('Binance · elenco coppie');
        da.forEach(v => { const m = B[v.mint]; if (m) ctx.log(null, m.s ? '🔗 ' + v.simbolo + ': candele da Binance (' + m.s + '), acquisto su Jupiter' : '⏭ ' + v.simbolo + ': non è su Binance, esclusa dai bot (GeckoTerminal solo per le nuove nate)', 'info'); }); }
      catch (e) { ctx.erroreRete && ctx.erroreRete('Binance · elenco coppie', e); }
    }
  }
  // semafori: al massimo 1 crypto per giro, prima quelle mai controllate
  const mints = new Set(); S.bots.forEach(b => b.universo.lista.concat(b.posizioni).forEach(x => { if (x.mint && String(x.sym).startsWith('sol:')) mints.add(x.mint); }));
  const daFare = Array.from(mints).filter(m => !S.semafori[m] || now - S.semafori[m].t > OGNI.semaforo).sort((a, b) => (S.semafori[a] ? S.semafori[a].t : 0) - (S.semafori[b] ? S.semafori[b].t : 0));
  if (daFare.length) {
    const m = daFare[0], v = await BS.antitruffa.controlla(deps, m, now), vecchio = S.semafori[m];
    S.semafori[m] = {livello: v.livello, motivi: v.motivi, t: now};
    if (!vecchio || vecchio.livello !== v.livello) ctx.log(null, BS.antitruffa.ICONA[v.livello] + ' ' + (BS.nomi['sol:' + m] || u.corto(m)) + ': semaforo ' + v.livello.toUpperCase() + (v.livello !== 'verde' ? ' · ' + v.motivi.filter(x => x.startsWith(v.livello === 'rosso' ? '🔴' : '🟡') && !/liquidità bloccata/.test(x)).slice(0, 2).join(' · ').replace(/[🔴🟡]\s?/gu, '') : ''), v.livello === 'rosso' ? 'avviso' : 'info');
  }
}
// regole del motore per le crypto solo-Solana (pure, testabili). Restituisce il motivo per NON comprare, oppure null.
function vietato(S, bot, it) {
  if (bot.modo === 'reale' && !it.mint) return 'in reale si compra solo tramite indirizzo (mint): ' + it.nome + ' non ne ha';
  if (bot.modo === 'reale' && !Number.isInteger(it.dec)) return 'decimali di ' + it.nome + ' sconosciuti';
  if (!String(it.sym).startsWith('sol:')) return null;
  if (bot.universo.tipo !== 'nate') {   // fuori dalle nuove nate: solo token con coppia Binance (GeckoTerminal solo per le nuove nate)
    const m = (S.binanceDi || {})[it.mint];
    if (!m) return it.nome + ': cerco la coppia su Binance';
    if (!m.s) return it.nome + ': non è su Binance, la salto (GeckoTerminal solo per le nuove nate)';
  }
  const s = (S.semafori || {})[it.mint];
  if (!s) return 'semaforo anti-truffa di ' + it.nome + ' non ancora controllato';
  if (s.livello === 'rosso') return '🔴 ' + it.nome + ' bloccata dal semaforo anti-truffa';
  if (bot.modo === 'reale' && bot.universo.tipo === 'nate' && !S.impostazioni.nateReale) return 'nuove nate: in reale servono lo sblocco apposito e il tetto per token';
  return null;
}
// ricerca per nome o indirizzo (aggiungi crypto)
async function cerca(tok, testo) {
  const t = String(testo || '').trim(); if (t.length < 2) return [];
  const L = await tok.cerca(t);
  return L.sort((a, b) => (b.verificato - a.verificato) || (b.liquidita - a.liquidita)).slice(0, 12);
}
BS.universi = {stabile, MEME, OGNI, FILTRI, meme, filtraAuto, filtraNate, sostituisciLista, aggiorna, vietato, cerca, voce, scegli};
})(globalThis.BS = globalThis.BS || {});
