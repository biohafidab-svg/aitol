/* m66-dex.js — FONTE DEX + elenco token di Jupiter.
   - candele delle crypto solo-Solana ('sol:<mint>') da GeckoTerminal (gratis, ~30 richieste/minuto: coda con pausa e cache);
   - prezzi e dati dei token (verificato, autorità, liquidità, età…) da Jupiter Tokens V2 (senza chiave 0,5 richieste/secondo);
   - fonte unica per il motore: le crypto Binance passano da Binance, quelle 'sol:' dal DEX. Esecuzione SEMPRE tramite mint su Jupiter. */
(function (BS) {
'use strict';
const u = BS.u, GT = 'https://api.geckoterminal.com/api/v2/networks/solana', JT = 'https://api.jup.ag/tokens/v2';
const GT_TF = {'5m': ['minute', 5], '15m': ['minute', 15], '1h': ['hour', 1], '4h': ['hour', 4], '1d': ['day', 1]};
// GeckoTerminal non ha 30m e 2h: si costruiscono unendo due candele consecutive da 15m / 1h (apertura della prima, chiusura della seconda)
const GT_AGG = {'30m': '15m', '2h': '1h'};
const DEX_TF = Object.assign({}, GT_TF, GT_AGG);
function unisci(L, tf) {
  const ms = BS.TF[tf], G = new Map();
  for (const k of L) { const t = Math.floor(k.t / ms) * ms, g = G.get(t);
    if (!g) G.set(t, {t, o: k.o, h: k.h, l: k.l, c: k.c, v: k.v, ct: t + ms - 1, n: 1}); else { g.h = Math.max(g.h, k.h); g.l = Math.min(g.l, k.l); g.c = k.c; g.v += k.v; g.n++; } }
  return Array.from(G.values()).filter(g => g.n === 2).map(({n, ...k}) => k).sort((a, b) => a.t - b.t);   // solo candele complete
}
// token Solana che esistono anche su Binance: candele da Binance (stesso asset, controllato col prezzo), acquisto sempre su Jupiter per mint
const ALIAS = {WBTC: 'BTC', CBBTC: 'BTC', WETH: 'ETH', WSOL: 'SOL'};
// azioni tokenizzate e quote di società: non sono crypto
const tokenizzata = t => /^[A-Z]{1,6}x$/.test(String(t.simbolo || '')) || /\b(xstock|tokenized|prestock|pre-ipo)\b/i.test(String(t.nome || '') + ' ' + (t.tags || []).join(' ')) ||
  ['OPENAI', 'ANTHROPIC', 'SPCX', 'SPACEX', 'XAI', 'STRIPE', 'DATABRICKS', 'NEURALINK', 'ANTHRO'].includes(String(t.simbolo || '').toUpperCase());
// coda con pausa tra le richieste. ERRORE CORRETTO (diagnosi 17/12): prima, dopo il primo fallimento la catena restava «rotta»
// e TUTTE le richieste successive fallivano con lo stesso errore fino al riavvio. Ora ogni richiesta è indipendente.
// Se il giro viene interrotto, le richieste ancora in coda si fermano subito.
function coda(pausaMs) {
  let ult = 0, cat = Promise.resolve();
  return f => { const p = cat.then(async () => { const w = ult + pausaMs - Date.now(); if (w > 0) await u.dorme(w);
      const g = u.giro && u.giro.c; if (g && g.signal.aborted) throw new Error('giro interrotto'); ult = Date.now(); return f(); });
    cat = p.catch(() => {}); return p; };
}

function creaJupTokens({fetchFn = (...a) => globalThis.fetch(...a), chiave = () => ''} = {}) {
  const q = coda(2100), cache = {};
  const get = path => q(async () => { const r = await fetchFn(JT + path, {headers: chiave() ? {'x-api-key': chiave()} : {}, signal: BS.u.segnale(15000)}); if (!r.ok) throw new Error('Jupiter token HTTP ' + r.status); return r.json(); });
  const norm = t => ({mint: t.id, simbolo: String(t.symbol || '').slice(0, 20), nome: String(t.name || '').slice(0, 40), dec: t.decimals, prezzo: +t.usdPrice || null, liquidita: +t.liquidity || 0, mcap: +t.mcap || 0,
    verificato: !!t.isVerified, prog: t.tokenProgram || '', nato: Date.parse((t.firstPool && t.firstPool.createdAt) || t.createdAt || '') || null,
    audit: t.audit || {}, vol24: t.stats24h ? (+t.stats24h.buyVolume || 0) + (+t.stats24h.sellVolume || 0) : 0, ch24: t.stats24h ? +t.stats24h.priceChange || 0 : null, organic: +t.organicScore || 0, sus: !!(t.audit && t.audit.isSus), tags: t.tags || []});
  return {
    async cerca(testo) { const j = await get('/search?query=' + encodeURIComponent(testo)); return (Array.isArray(j) ? j : []).map(norm); },
    async perMint(mint) { const c = cache[mint]; if (c && Date.now() - c.t < 600e3) return c.v; const L = await this.cerca(mint), v = L.find(x => x.mint === mint) || null; cache[mint] = {t: Date.now(), v}; return v; },
    async prezzi(mints) { const out = {}; for (let i = 0; i < mints.length; i += 100) { const L = await this.cerca(mints.slice(i, i + 100).join(',')); L.forEach(t => { if (t.prezzo) out[t.mint] = t.prezzo; cache[t.mint] = {t: Date.now(), v: t}; }); } return out; },
    async categoria(cat, intervallo) { const j = await get('/' + cat + '/' + intervallo + '?limit=100'); return (Array.isArray(j) ? j : []).map(norm); },
    async recenti() { const j = await get('/recent'); return (Array.isArray(j) ? j : []).map(norm); }
  };
}

function creaGecko({fetchFn = (...a) => globalThis.fetch(...a), ora = Date.now} = {}) {
  const q = coda(3000), pool = {}, KC = {}; let fermoFino = 0;
  const get = path => q(async () => {
    if (Date.now() < fermoFino) throw new Error('GeckoTerminal in pausa per troppe richieste, riprendo tra ' + Math.ceil((fermoFino - Date.now()) / 1000) + ' s');
    let r; try { r = await fetchFn(GT + path, {headers: {Accept: 'application/json'}, signal: BS.u.segnale(15000)}); } catch (e) { fermoFino = Date.now() + 60e3; throw new Error('GeckoTerminal non risponde (probabile limite di richieste): pausa di 1 minuto'); }
    if (r.status === 429) { fermoFino = Date.now() + 60e3; throw new Error('GeckoTerminal: troppe richieste, pausa di 1 minuto'); }
    if (!r.ok) throw new Error('GeckoTerminal HTTP ' + r.status); return r.json(); });
  async function poolPrincipale(mint) {   // il pool con più liquidità
    const c = pool[mint]; if (c && ora() - c.t < 3600e3) return c.p;
    const j = await get('/tokens/' + mint + '/pools?page=1'), L = (j.data || []).map(d => ({id: d.attributes.address, liq: +d.attributes.reserve_in_usd || 0})).sort((a, b) => b.liq - a.liq);
    if (!L.length) throw new Error('nessun pool trovato su GeckoTerminal');
    pool[mint] = {t: ora(), p: L[0].id}; return L[0].id;
  }
  async function candele(mint, tf, n = 300) {
    if (GT_AGG[tf]) return unisci(await candele(mint, GT_AGG[tf], Math.min(1000, n * 2 + 2)), tf).slice(-n);
    const T = GT_TF[tf]; if (!T) throw new Error('timeframe ' + tf + ' non disponibile per le candele DEX (usa 5m, 15m, 1h, 4h o 1d)');
    const ms = BS.TF[tf], now = ora(), key = mint + '|' + tf + '|' + n, h = KC[key], attesa = Math.floor(now / ms) * ms - ms;
    if (h && h.length && h[h.length - 1].t >= attesa) return h;
    const p = await poolPrincipale(mint), j = await get('/pools/' + p + '/ohlcv/' + T[0] + '?aggregate=' + T[1] + '&limit=' + Math.min(1000, n) + '&currency=usd&token=' + mint);
    const L = ((j.data && j.data.attributes && j.data.attributes.ohlcv_list) || []).map(k => ({t: k[0] * 1000, o: +k[1], h: +k[2], l: +k[3], c: +k[4], v: +k[5], ct: k[0] * 1000 + ms - 1}))
      .filter(k => k.ct < now && k.c > 0).sort((a, b) => a.t - b.t);
    if (L.length && L[L.length - 1].t >= attesa) KC[key] = L;
    return L;
  }
  async function storia(mint, tf, n = 3000) {   // più pagine all'indietro (before_timestamp), solo per il Lab
    if (GT_AGG[tf]) return unisci(await storia(mint, GT_AGG[tf], n * 2 + 2), tf).slice(-n);
    const T = GT_TF[tf]; if (!T) throw new Error('timeframe ' + tf + ' non disponibile per le candele DEX');
    const ms = BS.TF[tf], now = ora(), p = await poolPrincipale(mint); let prima = null, tutte = [];
    for (let k = 0; k < Math.ceil(n / 1000); k++) {
      const j = await get('/pools/' + p + '/ohlcv/' + T[0] + '?aggregate=' + T[1] + '&limit=1000&currency=usd&token=' + mint + (prima ? '&before_timestamp=' + prima : ''));
      const G = (j.data && j.data.attributes && j.data.attributes.ohlcv_list) || [];
      const L = G.map(x => ({t: x[0] * 1000, o: +x[1], h: +x[2], l: +x[3], c: +x[4], v: +x[5], ct: x[0] * 1000 + ms - 1})).filter(x => x.ct < now && x.c > 0).sort((a, b) => a.t - b.t);
      if (!L.length) break; tutte = L.concat(tutte.filter(x => x.t > L[L.length - 1].t)); prima = Math.floor(L[0].t / 1000); if (G.length < 1000) break;
    }
    return tutte.slice(-n);
  }
  async function nuoviPool() {
    const j = await get('/new_pools?page=1');
    return (j.data || []).map(d => { const a = d.attributes, b = d.relationships && d.relationships.base_token && d.relationships.base_token.data && d.relationships.base_token.data.id; return {mint: b ? String(b).replace(/^solana_/, '') : null, nome: String(a.name || '').slice(0, 40), nato: Date.parse(a.pool_created_at) || null, liq: +a.reserve_in_usd || 0, vol24: a.volume_usd ? +a.volume_usd.h24 || 0 : 0}; }).filter(x => x.mint && u.MINT_RE.test(x.mint));
  }
  return {candele, storia, nuoviPool, poolPrincipale};
}

// fonte unica per motore e grafica: stessa interfaccia della fonte Binance
// MAPPA: mint → {s: 'JUPUSDT' | null, t}. Sta nello stato (S.binanceDi): m99 la collega all'avvio.
const binanceDi = mint => { const m = (BS.dex.MAPPA || {})[mint]; return m && m.s ? m.s : null; };
function creaFonte({binance, gecko, jup}) {
  return {
    ora: binance.ora, sincOra: binance.sincOra, offset: binance.offset, btc24h: binance.btc24h, variazioni24h: binance.variazioni24h, elencoSimboli: binance.elencoSimboli,
    // la rete c'è se risponde Binance oppure Jupiter
    async ping() { return Promise.any([binance.ping(), jup.prezzi([BS.reale.SOL || 'So11111111111111111111111111111111111111112'])]).then(() => true); },
    // token Solana con coppia Binance → candele Binance; gli altri (nuove nate) → GeckoTerminal
    async candele(sym, tf, n) { if (!String(sym).startsWith('sol:')) return binance.candele(sym, tf, n); const b = binanceDi(sym.slice(4)); return b ? binance.candele(b, tf, n) : gecko.candele(sym.slice(4), tf, n); },
    async storia(sym, tf, n) { if (!String(sym).startsWith('sol:')) return binance.storia(sym, tf, n); const b = binanceDi(sym.slice(4)); return b ? binance.storia(b, tf, n) : gecko.storia(sym.slice(4), tf, Math.min(n, 3000)); },
    // cerca la coppia Binance di ogni token: simbolo (o alias) + USDT e prezzo uguale a quello di Jupiter entro il 3% (evita omonimi)
    async collega(voci, ora) {
      const M = BS.dex.MAPPA, lista = await binance.elencoSimboli(), per = new Map(lista.map(x => [x.nome, x])), da = voci.filter(v => v && v.mint);
      if (!da.length) return M;
      const pj = await jup.prezzi(da.map(v => v.mint));
      for (const v of da) {
        const sim = String(v.simbolo || v.nome || '').toUpperCase(), x = per.get(ALIAS[sim] || sim), p = pj[v.mint] || v.prezzo;
        if (!p) continue;   // senza prezzo Jupiter non si può controllare: si riprova al prossimo giro
        M[v.mint] = {s: x && Math.abs(x.prezzo / p - 1) < 0.03 && !tokenizzata(v) ? x.sym : null, t: ora};
      }
      return M;
    },
    async prezzi(syms) {
      const bn = syms.filter(s => !String(s).startsWith('sol:')), dx = syms.filter(s => String(s).startsWith('sol:')), out = {};
      if (bn.length) Object.assign(out, await binance.prezzi(bn));
      if (dx.length) { try { const p = await jup.prezzi(dx.map(s => s.slice(4))); dx.forEach(s => { if (p[s.slice(4)]) out[s] = p[s.slice(4)]; }); } catch (e) { if (!bn.length) throw e; } }
      return out;
    }
  };
}
BS.dex = {coda, creaJupTokens, creaGecko, creaFonte, GT_TF, DEX_TF, unisci, tokenizzata, binanceDi, MAPPA: {}};
})(globalThis.BS = globalThis.BS || {});
