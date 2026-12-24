/* m65-dati.js — FONTE PREZZI della fase 1: Binance dal browser (stessa API pubblica usata da SR Radar, nessuna chiave).
   - ora del SERVER Binance (correzione 8: un orologio del telefono sbagliato non fa prendere la candela in corso per chiusa);
   - solo candele CHIUSE (closeTime < ora del server); cache fino alla prossima chiusura;
   - limiti di richieste: su 429/418 si ferma per il tempo indicato da Binance; due indirizzi di riserva. */
(function (BS) {
'use strict';
const BASI = ['https://api.binance.com'];   // data-api.binance.vision falliva sempre (diagnosi 17/12): toglieva solo tempo
const STABILI = new Set(['USDC', 'FDUSD', 'TUSD', 'USDP', 'DAI', 'BUSD', 'USDD', 'AEUR', 'EUR', 'EURI', 'GBP', 'TRY', 'BRL', 'ARS', 'UAH', 'PLN', 'RON', 'CZK', 'JPY', 'MXN', 'USD1', 'XUSD', 'RLUSD', 'USDE', 'BFUSD', 'PYUSD']);

function creaFonteBinance({fetchFn = (typeof fetch !== 'undefined' ? fetch.bind(globalThis) : null), oraLocale = Date.now} = {}) {
  let base = 0, fermoFino = 0, offset = 0, offsetT = 0, simboliOk = null, btc = null;
  const KC = {};
  const ora = () => oraLocale() + offset;
  let lento = {c: null, n: 0};   // richieste senza risposta nel giro attuale
  async function bget(p, lab) {
    const G = lab ? null : BS.u.giro && BS.u.giro.c;   // il Lab non dipende dal «Binance non risponde» di un giro
    if (G && lento.c === G && lento.n >= 3) throw new Error('Binance non risponde in questo giro: salto le altre richieste');   // giri più corti con la rete lenta
    if (oraLocale() < fermoFino) throw new Error('Binance: troppe richieste, riprendo tra ' + Math.ceil((fermoFino - oraLocale()) / 1000) + ' s');
    let ult = null;
    for (let k = 0; k < BASI.length; k++) {
      const b = BASI[(base + k) % BASI.length];
      try {
        const r = await fetchFn(b + p, {signal: BS.u.segnale(12000), cache: 'no-store'});
        if (r.status === 429 || r.status === 418) { fermoFino = oraLocale() + (parseInt(r.headers.get('Retry-After'), 10) || 60) * 1000; throw new Error('Binance: troppe richieste (HTTP ' + r.status + ')'); }
        if (r.status === 400) { const e = new Error('Binance: richiesta non valida'); e.code = 400; throw e; }
        if (!r.ok) throw new Error('HTTP ' + r.status);
        base = (base + k) % BASI.length; return await r.json();
      } catch (e) { ult = e; if (G && /nessuna risposta|Failed to fetch|network/i.test(String(e && e.message))) { if (lento.c !== G) lento = {c: G, n: 0}; lento.n++; } if (e.code === 400 || oraLocale() < fermoFino) break; }
    }
    throw ult || new Error('rete non disponibile');
  }
  async function sincOra(forza) {
    if (!forza && offsetT && oraLocale() - offsetT < 30 * 60e3) return offset;
    const t0 = oraLocale(), j = await bget('/api/v3/time'), t1 = oraLocale();
    if (j && j.serverTime > 0) { offset = j.serverTime - (t0 + t1) / 2; offsetT = t1; }
    return offset;
  }
  const attesa = (tf, now) => Math.floor(now / BS.TF[tf]) * BS.TF[tf] - BS.TF[tf];
  const mappa = (j, now) => j.map(k => ({t: +k[0], o: +k[1], h: +k[2], l: +k[3], c: +k[4], v: +k[5], ct: +k[6]})).filter(k => k.ct < now && isFinite(k.c) && k.c > 0);
  async function candele(sym, tf, n = 300) {
    await sincOra().catch(() => {});
    const now = ora(), key = sym + '|' + tf + '|' + n, h = KC[key];
    if (h && h.length && h[h.length - 1].t >= attesa(tf, now)) return h;
    const c = mappa(await bget('/api/v3/klines?symbol=' + encodeURIComponent(sym) + '&interval=' + tf + '&limit=' + n), now);
    if (c.length && c[c.length - 1].t >= attesa(tf, now)) KC[key] = c;
    return c;
  }
  async function prezzi(syms) {
    if (!syms.length) return {};
    const out = {}, metti = arr => arr.forEach(x => { const p = +x.price; if (p > 0) out[x.symbol] = p; });
    try { metti(await bget('/api/v3/ticker/price?symbols=' + encodeURIComponent(JSON.stringify(syms)))); }
    catch (e) {
      if (e.code !== 400) throw e;
      for (const s of syms) { try { const x = await bget('/api/v3/ticker/price?symbol=' + encodeURIComponent(s)); metti([x]); } catch (e2) { if (e2.code !== 400) throw e2; } }   // un simbolo non valido non blocca gli altri
    }
    return out;
  }
  async function btc24h() {
    if (btc && oraLocale() - btc.t < 5 * 60e3) return btc.v;
    const j = await bget('/api/v3/ticker/24hr?symbol=BTCUSDT'), v = +j.priceChangePercent;
    if (!isFinite(v)) throw new Error('variazione BTC non disponibile');
    btc = {t: oraLocale(), v}; return v;
  }
  // 📈 variazione 24h di tutte le coppie USDT (una volta al giorno, per la diagnosi «occasioni»): versione MINI, più leggera
  async function variazioni24h() {
    const j = await bget('/api/v3/ticker/24hr?type=MINI');
    return (Array.isArray(j) ? j : []).filter(x => typeof x.symbol === 'string' && x.symbol.endsWith('USDT') && +x.openPrice > 0 && +x.lastPrice > 0)
      .map(x => ({sym: x.symbol, nome: x.symbol.slice(0, -4), pct: (+x.lastPrice / +x.openPrice - 1) * 100, volUsd: +x.quoteVolume || 0}))
      .filter(x => /^[A-Z0-9]{2,12}$/.test(x.nome) && !STABILI.has(x.nome));
  }
  // elenco delle coppie USDT di Binance per "aggiungi crypto" (in cache 24 h)
  async function elencoSimboli() {
    if (simboliOk && oraLocale() - simboliOk.t < 86400e3) return simboliOk.lista;
    const j = await bget('/api/v3/ticker/price');
    const lista = j.filter(x => typeof x.symbol === 'string' && x.symbol.endsWith('USDT')).map(x => ({sym: x.symbol, nome: x.symbol.slice(0, -4), prezzo: +x.price}))
      .filter(x => /^[A-Z0-9]{2,12}$/.test(x.nome) && !STABILI.has(x.nome) && x.prezzo > 0);
    simboliOk = {t: oraLocale(), lista}; return lista;
  }
  // storia lunga per il Lab: più pagine da 1000 candele all'indietro (con 1000 candele le strategie fanno troppe poche operazioni per un giudizio)
  async function storia(sym, tf, n = 5000) {
    await sincOra().catch(() => {});
    const now = ora(); let fine = null, tutte = [];
    for (let k = 0; k < Math.ceil(n / 1000) && tutte.length < n; k++) {
      const grezze = await bget('/api/v3/klines?symbol=' + encodeURIComponent(sym) + '&interval=' + tf + '&limit=1000' + (fine ? '&endTime=' + fine : ''), true);
      const c = mappa(grezze, now);   // la candela ancora aperta viene scartata: la fine della storia si capisce dalla pagina GREZZA
      if (!c.length) break; tutte = c.concat(tutte.filter(x => x.t > c[c.length - 1].t)); fine = c[0].t - 1; if (grezze.length < 1000) break;
    }
    return tutte.slice(-n);
  }
  // prova veloce della rete (6 s): risponde Binance?
  async function ping() { const r = await fetchFn(BASI[base] + '/api/v3/ping', {signal: BS.u.segnale(6000), cache: 'no-store'}); if (!r.ok) throw new Error('HTTP ' + r.status); return true; }
  return {ora, sincOra, candele, storia, prezzi, btc24h, variazioni24h, elencoSimboli, ping, offset: () => offset};
}
BS.dati = {creaFonteBinance};
})(globalThis.BS = globalThis.BS || {});
