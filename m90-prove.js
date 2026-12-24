/* m90-prove.js — PROVE RIPETIBILI con dati e rete FINTI (nessun soldo, nessuna rete vera).
   Girano nell'app (pagina Prove, pulsante) e su GitHub Actions a ogni caricamento: se una prova fallisce, la pagina NON viene pubblicata. */
(function (BS) {
'use strict';
const H = 3600e3, u = BS.u;
const atteso = (cond, msg) => { if (!cond) throw new Error(msg); };

// ---------- dati finti ----------
function serie(n, seed, p0 = 100) {
  const r = u.rng(seed), c = []; let p = p0, drift = 0;
  for (let i = 0; i < n; i++) {
    if (i % 60 === 0) drift = (r() - 0.45) * 0.006;
    const o = p; p *= 1 + drift + (r() - 0.5) * 0.02;
    const h = Math.max(o, p) * (1 + r() * 0.006), l = Math.min(o, p) * (1 - r() * 0.006);
    c.push({t: i * H, o, h, l, c: p, v: 100 + r() * 200 * (r() < 0.1 ? 4 : 1), ct: i * H + H - 1});
  }
  return c;
}
const piatte = (n, px = 100) => Array.from({length: n}, (_, i) => ({t: i * H, o: px, h: px * 1.004, l: px * 0.996, c: px, v: 100, ct: i * H + H - 1}));
function fonteFinta(o) {
  return {ora: () => o.t, candele: async (sym) => (o.candele[sym] || []).filter(k => k.ct < o.t), prezzi: async () => Object.assign({}, o.prezzi), btc24h: async () => o.btc || 0};
}
function ambiente(opz = {}) {
  const S = BS.stato.nuovoStato(0), mem = {}, storage = {getItem: k => mem[k] || null, setItem: (k, v) => { mem[k] = v; }};
  S.impostazioni.costi = {feePct: 0, slipPct: 0, prioUsd: 0};
  const F = {t: opz.t || 200 * H + 5000, candele: opz.candele || {}, prezzi: opz.prezzi || {}, btc: opz.btc || 0};
  const ctx = BS.creaCtx({S, fonte: fonteFinta(F), storage, esecutori: opz.esecutori});
  return {S, F, ctx, mem, storage};
}
function bot(S, o = {}) {
  const b = BS.config.nuovoBot(Object.assign({acceso: true, universo: 'mia'}, o));
  b.id = S.seq++; b.nome = o.nome || ('B' + b.id); b.modo = o.modo || 'sim';
  b.universo.lista = (o.lista || ['SOLUSDT']).map(s => ({sym: s, nome: u.nome(s), mint: o.mint || null}));
  b.uscite.regola = false; b.uscite.scadenzaCandele = 0;
  S.bots.push(b); return b;
}
function posizione(S, b, o) {
  const p = Object.assign({id: S.seq++, sym: 'SOLUSDT', nome: 'SOL', mint: null, tf: b.tf, strategia: b.strategia, qty: 1, entry: 100, costo: 100, t: 150 * H, tCandela: 149 * H, lastCandleT: 199 * H,
    stop: 97, stop0: 97, obiettivo: 110, high: 100, candele: 0, pareggioFatto: false, trailingAttivo: false, ultimo: 100}, o);
  b.posizioni.push(p); return p;
}
const vendite = S => S.log.filter(l => /venduto/.test(l.testo)).length;
const acquisti = S => S.log.filter(l => /comprato/.test(l.testo)).length;
// cerca nella serie una candela con un segnale della strategia (per provare il percorso completo segnale → acquisto)
function conSegnale(id, seedDa) {
  for (let s = seedDa; s < seedDa + 400; s++) {
    const c = serie(400, s), A0 = BS.ind.analyze(c), P = BS.strategie.parametri(id);
    for (let i = 260; i < c.length; i++) { const sig = BS.strategie.segnale(id, BS.strategie.vista(A0, c, i), P); if (sig) return {c: c.slice(0, i + 1), sig, i}; }
  }
  return null;
}

const PROVE = [
  {nome: 'Niente dati dal futuro (3 strategie, serie intera contro serie tagliata)', async fn() {
    let conf = 0, sig = 0, diff = 0;
    for (const seed of [3, 11]) {
      const c = serie(420, seed), full = BS.ind.analyze(c);
      for (const id of Object.keys(BS.strategie.ELENCO)) {
        const P = BS.strategie.parametri(id);
        for (let i = 230; i < c.length - 1; i += 2) {
          const a = BS.strategie.segnale(id, BS.strategie.vista(full, c, i), P);
          const cut = c.slice(0, i + 1), b = BS.strategie.segnale(id, BS.strategie.vista(BS.ind.analyze(cut), cut, i), P);
          conf++; if (a || b) sig++; if (JSON.stringify(a) !== JSON.stringify(b)) diff++;
        }
      }
    }
    atteso(diff === 0, diff + ' differenze: una strategia usa dati del futuro');
    return conf + ' confronti, ' + sig + ' con segnale, 0 differenze';
  }},
  {nome: 'Stessa candela tocca stop e obiettivo → vince lo stop', async fn() {
    const b = BS.config.nuovoBot(), pos = {entry: 100, stop: 97, obiettivo: 106, high: 100};
    const r = BS.uscite.suCandela(pos, {o: 100, h: 107, l: 96, c: 101}, b.uscite, false);
    atteso(r && r.motivo === 'stop' && r.px === 97, 'atteso stop a 97, ottenuto ' + JSON.stringify(r));
    return 'stop a 97';
  }},
  {nome: 'Lo stop sale soltanto (pareggio e trailing, 200 posizioni casuali)', async fn() {
    const b = BS.config.nuovoBot(), r = u.rng(5); let scesi = 0, saliti = 0;
    for (let k = 0; k < 200; k++) {
      const pos = {entry: 100, stop: 97, obiettivo: 1e9, high: 100, pareggioFatto: false, trailingAttivo: false}; let p = 100, prev = pos.stop;
      for (let j = 0; j < 60; j++) { p *= 1 + (r() - 0.45) * 0.02; const x = BS.uscite.suPrezzo(pos, p, b.uscite); if (pos.stop < prev - 1e-12) scesi++; if (pos.stop > prev) saliti++; prev = pos.stop; if (x) break; }
    }
    atteso(scesi === 0, 'lo stop è sceso ' + scesi + ' volte');
    return 'salito ' + saliti + ' volte, sceso 0';
  }},
  {nome: 'Pareggio: a +1,5% lo stop sale a +0,3%', async fn() {
    const b = BS.config.nuovoBot(); b.uscite.prot = 'pct'; b.uscite.pareggio.livelloPct = 0.3; b.uscite.trailing.attivo = false;
    const pos = {entry: 100, stop: 97, obiettivo: 110, high: 100};
    BS.uscite.suPrezzo(pos, 101.4, b.uscite); atteso(pos.stop === 97, 'a +1,4% non deve muoversi');
    BS.uscite.suPrezzo(pos, 101.5, b.uscite); atteso(Math.abs(pos.stop - 100.3) < 1e-9 && pos.pareggioFatto, 'atteso stop 100,3, ottenuto ' + pos.stop);
    return 'stop 97 → 100,3';
  }},
  {nome: 'Limite onesto: toccato 99,40 ma prezzo 103 → NON compra; a 99,50 compra', async fn() {
    const c = piatte(200); c[199] = Object.assign({}, c[199], {l: 99.0});
    const E = ambiente({candele: {SOLUSDT: c}, prezzi: {SOLUSDT: 103}}), b = bot(E.S, {ordine: 'limite'});
    b.ultimaCandela.SOLUSDT = 1e15;
    b.ordini.push({id: 900, sym: 'SOLUSDT', nome: 'SOL', livello: 99.4, t0: 195 * H, scade: E.F.t + 10 * H, toccato: false, sig: {livelli: {tipo: 'atr', slK: 1.5, tpK: 3}}, atr: 1, tCandela: 194 * H, motivo: 'prova'});
    E.F.prezzi.SOLUSDT = 99.9; await BS.motore.giro(E.ctx);   // toccato, prezzo sopra la tolleranza ma meno di 1 ATR sopra il limite: aspetta
    atteso(b.posizioni.length === 0 && b.ordini.length === 1 && b.ordini[0].toccato, 'non doveva comprare a 99,90');
    E.F.prezzi.SOLUSDT = 99.5; await BS.motore.giro(E.ctx);
    atteso(b.posizioni.length === 1 && Math.abs(b.posizioni[0].entry - 99.5) < 1e-9, 'doveva comprare a 99,50 (dentro la tolleranza 0,2%)');
    // toccato e poi risalito di oltre 1 ATR sopra il limite (103 > 99,4 + 1): ordine annullato come «scappato», posto libero
    const E2 = ambiente({candele: {SOLUSDT: c}, prezzi: {SOLUSDT: 103}}), b2 = bot(E2.S, {ordine: 'limite'}); b2.ultimaCandela.SOLUSDT = 1e15;
    b2.ordini.push({id: 901, sym: 'SOLUSDT', nome: 'SOL', livello: 99.4, t0: 195 * H, scade: E2.F.t + 10 * H, toccato: false, sig: {livelli: {tipo: 'atr', slK: 1.5, tpK: 3}}, atr: 1, tCandela: 194 * H, motivo: 'prova'});
    await BS.motore.giro(E2.ctx);
    atteso(b2.posizioni.length === 0 && b2.ordini.length === 0 && E2.S.log.some(l => /scappato.*limite toccato/.test(l.testo)), 'toccato e scappato: doveva annullare');
    return 'a 99,90 aspetta, a 99,50 compra · toccato e scappato di 1 ATR: annullato';
  }},
  {nome: 'Limite: le candele PRIMA dell\'ordine non contano', async fn() {
    const c = piatte(200); c[190] = Object.assign({}, c[190], {l: 98});   // minimo vecchio sotto il limite
    const E = ambiente({candele: {SOLUSDT: c}, prezzi: {SOLUSDT: 100.2}}), b = bot(E.S, {ordine: 'limite'});
    b.ultimaCandela.SOLUSDT = 1e15;
    b.ordini.push({id: 901, sym: 'SOLUSDT', nome: 'SOL', livello: 99.4, t0: 195 * H, scade: E.F.t + 10 * H, toccato: false, sig: {livelli: {tipo: 'atr', slK: 1.5, tpK: 3}}, atr: 1, tCandela: 194 * H, motivo: 'prova'});
    await BS.motore.giro(E.ctx);
    atteso(!b.ordini[0].toccato && !b.posizioni.length, 'una candela precedente all\'ordine ha fatto scattare il limite');
    return 'ordine non toccato';
  }},
  {nome: 'Prova rapida = bot: limite non comprato sopra la tolleranza e candela di riempimento al caso peggiore', async fn() {
    // la candela 61 sale a 106 e POI scende al limite: l'obiettivo non può contare
    const c = piatte(90); c[61] = {t: 61 * H, o: 100, h: 106, l: 98.9, c: 99.2, v: 100, ct: 61 * H + H - 1};
    const b = BS.config.nuovoBot({strategia: 'trend'}); b.ordine.tipo = 'limite'; b.uscite.pareggio.attivo = false; b.uscite.trailing.attivo = false; b.uscite.regola = false;
    const vero = BS.strategie.ELENCO.trend.segnale;
    BS.strategie.ELENCO.trend.segnale = A => A.i === 60 ? {score: 1, livello: 99.4, livelli: {tipo: 'atr', slK: 1.5, tpK: 3}} : null;
    let r; try { r = BS.prova.provaRapida(c, {strategia: 'trend', param: BS.strategie.parametri('trend'), ordine: b.ordine, uscite: b.uscite, costi: {feePct: 0, slipPct: 0}}); }
    finally { BS.strategie.ELENCO.trend.segnale = vero; }
    atteso(!r.trade.some(t => t.motivo === 'obiettivo' && t.tOut === c[61].ct), 'contato un obiettivo raggiunto prima dell\'acquisto');
    return r.trade.length ? 'trade: ' + r.trade.map(t => t.motivo + ' ' + u.pct(t.pnlPct)).join(', ') : 'nessun guadagno finto';
  }},
  {nome: 'Anti-doppione in simulazione: stesso timeframe NO, timeframe diverso SÌ', async fn() {
    const E = ambiente(), A = bot(E.S, {nome: 'A', tf: '1h'}), B = bot(E.S, {nome: 'B', tf: '1h'}), C = bot(E.S, {nome: 'C', tf: '4h'});
    posizione(E.S, A, {});
    const mB = BS.motore.conflitto(E.S, B, 'SOLUSDT'), mC = BS.motore.conflitto(E.S, C, 'SOLUSDT');
    atteso(mB && /bot «A» su 1h/.test(mB), 'B doveva saltare SOL'); atteso(!mC, 'C (4h) doveva poter comprare');
    return mB;
  }},
  {nome: 'Anti-doppione: conta il timeframe della POSIZIONE, non quello attuale del bot', async fn() {
    const E = ambiente(), A = bot(E.S, {nome: 'A', tf: '1h'}), B = bot(E.S, {nome: 'B', tf: '1h'}), C = bot(E.S, {nome: 'C', tf: '4h'});
    posizione(E.S, A, {tf: '1h'}); A.tf = '4h';                  // A ha comprato SOL su 1h, poi è passato a 4h
    const mB = BS.motore.conflitto(E.S, B, 'SOLUSDT'), mC = BS.motore.conflitto(E.S, C, 'SOLUSDT');
    atteso(mB && /su 1h/.test(mB), 'B (1h) doveva saltare SOL: la posizione di A è su 1h');
    atteso(!mC, 'C (4h) doveva poter comprare: A non ha posizioni su 4h');
    A.ordini.push({id: 77, sym: 'JUPUSDT', nome: 'JUP', tf: '4h', livello: 1}); A.inCorso.push({id: 78, lato: 'COMPRA', sym: 'RAYUSDT', nome: 'RAY', tf: '1h', stato: 'incerto'});
    atteso(BS.motore.conflitto(E.S, C, 'JUPUSDT') && !BS.motore.conflitto(E.S, B, 'JUPUSDT'), 'ordine limite: conta il suo timeframe (4h)');
    atteso(BS.motore.conflitto(E.S, B, 'RAYUSDT') && !BS.motore.conflitto(E.S, C, 'RAYUSDT'), 'ordine in verifica: conta il suo timeframe (1h)');
    return mB;
  }},
  {nome: 'Reale: una sola posizione per crypto su tutto il wallet', async fn() {
    const E = ambiente(), A = bot(E.S, {nome: 'A', tf: '1h', modo: 'reale'}), B = bot(E.S, {nome: 'B', tf: '4h', modo: 'reale'}), C = bot(E.S, {nome: 'C', tf: '4h', modo: 'sim'});
    posizione(E.S, A, {mint: 'So11111111111111111111111111111111111111112'});
    atteso(BS.motore.conflitto(E.S, B, 'SOLUSDT', 'So11111111111111111111111111111111111111112'), 'B reale doveva saltare SOL anche su 4h');
    atteso(!BS.motore.conflitto(E.S, C, 'SOLUSDT'), 'la simulazione non deve essere bloccata dal reale');
    return 'bloccato su ogni timeframe in reale';
  }},
  {nome: 'Tetto per crypto in simulazione (somma di tutti i bot)', async fn() {
    const E = ambiente(), A = bot(E.S, {tf: '1h'}), B = bot(E.S, {tf: '4h'}); E.S.impostazioni.tettoCryptoSim = 30;
    posizione(E.S, A, {costo: 25});
    atteso(BS.motore.oltreTetto(E.S, B, 'SOLUSDT', 10), 'doveva superare il tetto (25 + 10 > 30)');
    atteso(!BS.motore.oltreTetto(E.S, B, 'SOLUSDT', 5), '25 + 5 = 30 deve passare');
    return '25 + 10 > 30 bloccato, 25 + 5 ok';
  }},
  {nome: 'Freno di perdita: niente nuovi acquisti, le uscite continuano', async fn() {
    const s = conSegnale('trend', 1); atteso(s, 'nessun segnale trovato nei dati finti');
    const last = s.c[s.c.length - 1], E = ambiente({t: last.ct + 5000, candele: {SOLUSDT: s.c, JUPUSDT: piatte(s.c.length)}, prezzi: {SOLUSDT: last.c, JUPUSDT: 90}});
    const b = bot(E.S, {lista: ['SOLUSDT']}); b.soldi.frenoUsd = 15; b.pnl = -20;
    posizione(E.S, b, {sym: 'JUPUSDT', nome: 'JUP', entry: 100, stop: 95, obiettivo: 120, costo: 10, qty: 0.1, t: last.t + 1, lastCandleT: last.t});
    await BS.motore.giro(E.ctx);
    atteso(!b.posizioni.some(p => p.sym === 'SOLUSDT'), 'con il freno ha comprato');
    atteso(!b.posizioni.some(p => p.sym === 'JUPUSDT'), 'con il freno non ha venduto JUP sotto lo stop');
    return 'nessun acquisto, JUP venduto';
  }},
  {nome: 'Pausa se BTC crolla: niente nuovi acquisti, le uscite continuano', async fn() {
    const s = conSegnale('trend', 1), last = s.c[s.c.length - 1];
    const E = ambiente({t: last.ct + 5000, candele: {SOLUSDT: s.c, JUPUSDT: piatte(s.c.length)}, prezzi: {SOLUSDT: last.c, JUPUSDT: 90}, btc: -3.5});
    const b = bot(E.S, {lista: ['SOLUSDT']});
    posizione(E.S, b, {sym: 'JUPUSDT', nome: 'JUP', stop: 95, costo: 10, qty: 0.1, t: last.t + 1, lastCandleT: last.t});
    await BS.motore.giro(E.ctx);
    atteso(!b.posizioni.some(p => p.sym === 'SOLUSDT'), 'in pausa BTC ha comprato');
    atteso(!b.posizioni.some(p => p.sym === 'JUPUSDT'), 'in pausa BTC non ha venduto JUP');
    E.F.btc = -1; E.S.bots[0].ultimaCandela = {}; await BS.motore.giro(E.ctx);
    atteso(b.posizioni.some(p => p.sym === 'SOLUSDT'), 'finita la pausa doveva comprare');
    return 'fermo a −3,5%, compra a −1%';
  }},
  {nome: 'Segnale → acquisto a mercato (percorso completo) e una sola posizione per crypto', async fn() {
    const s = conSegnale('trend', 40), last = s.c[s.c.length - 1];
    const E = ambiente({t: last.ct + 5000, candele: {SOLUSDT: s.c}, prezzi: {SOLUSDT: last.c}}), b = bot(E.S, {});
    await BS.motore.giro(E.ctx); await BS.motore.giro(E.ctx);
    atteso(b.posizioni.length === 1 && acquisti(E.S) === 1, 'attesa 1 posizione, trovate ' + b.posizioni.length);
    const p = b.posizioni[0]; atteso(p.stop < p.entry && p.obiettivo > p.entry, 'livelli incoerenti');
    return 'comprato a ' + u.prezzo(p.entry) + ', stop ' + u.prezzo(p.stop) + ', obiettivo ' + u.prezzo(p.obiettivo);
  }},
  {nome: 'Esito incerto: blocca solo quella crypto, l\'altra crolla e viene venduta, nessun doppio acquisto', async fn() {
    const s = conSegnale('trend', 40), last = s.c[s.c.length - 1];
    let invii = 0, risposta = 'incerto';
    const finto = {reale: false, invia: async r => { if (r.lato === 'COMPRA') { invii++; return {stato: 'incerto', firma: 'F1', errore: 'timeout'}; } return {stato: 'confermato', firma: 'V', fill: {prezzo: r.prezzoRif, qty: r.qty, ricavo: r.qty * r.prezzoRif}}; },
      verifica: async () => risposta === 'incerto' ? {stato: 'incerto'} : risposta === 'ok' ? {stato: 'confermato', fill: {prezzo: last.c, qty: 0.1, costo: 10}} : {stato: 'non_eseguito'}};
    const E = ambiente({t: last.ct + 5000, candele: {SOLUSDT: s.c, JUPUSDT: piatte(s.c.length)}, prezzi: {SOLUSDT: last.c, JUPUSDT: 100}, esecutori: {sim: finto}});
    const b = bot(E.S, {lista: ['SOLUSDT']});
    posizione(E.S, b, {sym: 'JUPUSDT', nome: 'JUP', stop: 95, costo: 10, qty: 0.1, t: last.t + 1, lastCandleT: last.t});
    await BS.motore.giro(E.ctx);                                                     // SOL: acquisto con esito incerto
    atteso(b.inCorso.length === 1 && b.inCorso[0].stato === 'incerto' && b.inCorso[0].firma === 'F1', 'ordine incerto non registrato');
    E.F.prezzi.JUPUSDT = 90; E.F.t += 70e3; b.ultimaCandela = {};                    // 70 s dopo: JUP crolla sotto lo stop
    await BS.motore.giro(E.ctx);
    atteso(!b.posizioni.some(p => p.sym === 'JUPUSDT'), 'JUP non venduto durante l\'esito incerto di SOL');
    atteso(invii === 1, 'doppio acquisto: ' + invii + ' invii');
    risposta = 'ok'; await BS.motore.giro(E.ctx);                                   // la conferma arriva in ritardo
    atteso(b.inCorso.length === 0 && b.posizioni.filter(p => p.sym === 'SOLUSDT').length === 1, 'conferma in ritardo non registrata come posizione');
    atteso(invii === 1, 'doppio acquisto dopo la conferma');
    return 'JUP venduto, SOL comprato una volta sola (conferma dopo 70 s)';
  }},
  {nome: 'Esito incerto mai confermato → "non eseguito" solo quando lo dice la verifica; poi la crypto si sblocca', async fn() {
    let n = 0;
    const finto = {reale: false, invia: async () => ({stato: 'incerto', firma: 'F2'}), verifica: async () => (++n < 3 ? {stato: 'incerto'} : {stato: 'non_eseguito'})};
    const E = ambiente({esecutori: {sim: finto}}), b = bot(E.S, {});
    await BS.ordini.esegui(E.ctx, b, {lato: 'COMPRA', sym: 'SOLUSDT', importo: 10, prezzoRif: 100}, {sig: {livelli: {tipo: 'atr', slK: 1, tpK: 2}}, atr: 1, tCandela: 0});
    await BS.ordini.risolvi(E.ctx, b); await BS.ordini.risolvi(E.ctx, b);
    atteso(b.inCorso.length === 1, 'dichiarato chiuso prima che la verifica lo dicesse');
    await BS.ordini.risolvi(E.ctx, b);
    atteso(b.inCorso.length === 0 && !b.posizioni.length && !BS.ordini.bloccata(b, 'SOLUSDT'), 'non eseguito: deve sbloccare senza creare posizioni');
    return 'incerto ×2, poi non eseguito';
  }},
  {nome: 'Riavvio dell\'app durante l\'attesa: l\'ordine incerto riprende; un ordine mai inviato si annulla', async fn() {
    const finto = {reale: false, invia: async () => ({stato: 'incerto', firma: 'F3'}), verifica: async () => ({stato: 'confermato', fill: {prezzo: 100, qty: 0.1, costo: 10}})};
    const E = ambiente({esecutori: {sim: {reale: false, invia: async () => ({stato: 'incerto', firma: 'F3'}), verifica: async () => ({stato: 'incerto'})}}}), b = bot(E.S, {});
    await BS.ordini.esegui(E.ctx, b, {lato: 'COMPRA', sym: 'SOLUSDT', importo: 10, prezzoRif: 100}, {sig: {livelli: {tipo: 'atr', slK: 1, tpK: 2}}, atr: 1, tCandela: 0});
    b.inCorso.push({id: 999, lato: 'COMPRA', sym: 'JUPUSDT', nome: 'JUP', importo: 10, stato: 'preparato', t: 0, piano: null});
    E.ctx.salva();
    const r = BS.stato.carica(E.storage, 0); atteso(!r.avviso, r.avviso);         // "riapro l'app"
    const ctx2 = BS.creaCtx({S: r.S, fonte: E.ctx.fonte, storage: E.storage, esecutori: {sim: finto}}), b2 = r.S.bots[0];
    await BS.ordini.risolvi(ctx2, b2);
    atteso(b2.posizioni.length === 1 && b2.posizioni[0].firma === 'F3', 'dopo il riavvio la conferma non ha creato la posizione');
    atteso(!b2.inCorso.length, 'ordine mai inviato non annullato');
    return 'ripreso dopo il riavvio, nessun doppio';
  }},
  {nome: 'Orologio del telefono avanti di 10 minuti: la candela in corso NON è presa per chiusa', async fn() {
    const T = 500 * H + 20 * 60e3;   // ora vera del server: 20 minuti dentro la candela 500
    const fetchFinto = async url => {
      const ok = j => ({ok: true, status: 200, headers: {get: () => null}, json: async () => j});
      if (/\/time/.test(url)) return ok({serverTime: T});
      if (/klines/.test(url)) return ok(Array.from({length: 501}, (_, i) => [i * H, '1', '1', '1', '1', '1', i * H + H - 1]));
      return ok({});
    };
    const F = BS.dati.creaFonteBinance({fetchFn: fetchFinto, oraLocale: () => T + 50 * 60e3});   // telefono 50 min avanti: oltre la chiusura della candela 500
    const c = await F.candele('SOLUSDT', '1h');
    atteso(c[c.length - 1].t === 499 * H, 'presa la candela in corso: ultima ' + c[c.length - 1].t / H);
    return 'ultima candela chiusa: n. 499 (corretto)';
  }},
  {nome: 'Budget: i profitti non aumentano l\'esposizione; importo a rischio %', async fn() {
    const E = ambiente(), b = bot(E.S, {}); b.soldi.budget = 100; b.pnl = 50;
    atteso(BS.motore.disponibile(b) === 100, 'con +50 di profitto il disponibile deve restare 100');
    b.pnl = -20; atteso(BS.motore.disponibile(b) === 80, 'con −20 il disponibile deve essere 80');
    b.pnl = 0; b.soldi.importoModo = 'rischio'; b.soldi.rischioPct = 1;
    const x = BS.motore.importo(b, 100, 98);   // rischio 1% di 100 = 1 $, stop al 2% → 50 $
    atteso(Math.abs(x - 50) < 1e-6, 'importo a rischio atteso 50, ottenuto ' + x);
    return 'disponibile 100/80, importo a rischio 50 $';
  }},
  {nome: 'Nomi presi da fuori mostrati senza eseguire codice', async fn() {
    const t = u.esc('<img src=x onerror=alert(1)>"\'&');
    atteso(!/[<>"']/.test(t.replace(/&(lt|gt|quot|#39|amp);/g, '')), 'testo non ripulito: ' + t);
    return t;
  }},
  {nome: 'Stato illeggibile → ripristino dalla copia di riserva, nulla cancellato', async fn() {
    const mem = {}, st = {getItem: k => mem[k] || null, setItem: (k, v) => { mem[k] = v; }}, S = BS.stato.nuovoStato(0);
    S.bots.push(BS.config.nuovoBot({nome: 'X'}));
    BS.stato.salva(st, S, 1); mem[BS.stato.CHIAVE] = '{rotto';
    const r = BS.stato.carica(st, 2);
    atteso(r.S.bots.length === 1 && /riserva/.test(r.avviso), 'copia di riserva non usata');
    return r.avviso;
  }},
  {nome: 'Controllo impostazioni del bot: valori assurdi rifiutati', async fn() {
    const b = BS.config.nuovoBot(); b.uscite.prot = 'pct'; b.soldi.importo = 500; b.uscite.pareggio.livelloPct = 2; b.uscite.pareggio.attivaPct = 1;
    const e = BS.config.controllaBot(b);
    atteso(e.length >= 2, 'attesi almeno 2 errori, trovati: ' + e.join('; '));
    return e.join(' · ');
  }},
  {nome: 'Numeri coerenti: il bot dal vivo (candela per candela) fa gli stessi trade della prova rapida (ordine a mercato)', async fn() {
    const righe = [];
    for (const [id, seed] of [['trend', 7], ['rimbalzo', 4], ['rottura', 9]]) {
      const c = serie(700, seed), b = BS.config.nuovoBot({strategia: id, acceso: true, universo: 'mia'});
      b.id = 1; b.nome = 'X'; b.universo.lista = [{sym: 'SOLUSDT', nome: 'SOL'}]; b.ordine.tipo = 'mercato';
      b.uscite.cooldownCandele = 0; b.soldi.posMax = 1; b.soldi.budget = 1e6; b.soldi.frenoUsd = 1e9;
      const bt = BS.prova.provaRapida(c, {strategia: id, param: BS.strategie.parametri(id), ordine: b.ordine, uscite: b.uscite, costi: {feePct: 0, slipPct: 0}}).trade.filter(t => t.tIn > c[300].ct);
      const S = BS.stato.nuovoStato(0); S.impostazioni.costi = {feePct: 0, slipPct: 0, prioUsd: 0}; S.impostazioni.pausaBtc.attiva = false; S.bots.push(b);
      const F = {t: 0, p: 0}, ctx = BS.creaCtx({S, fonte: {ora: () => F.t, candele: async () => c.filter(k => k.ct < F.t), prezzi: async () => ({SOLUSDT: F.p}), btc24h: async () => 0}});
      for (let j = 300; j < c.length - 1; j++) { F.t = c[j].ct + 1; F.p = c[j + 1].o; S.ultimoGiro = F.t; await BS.motore.giro(ctx); }
      const vivo = S.log.filter(l => /comprato/.test(l.testo)).map(l => l.testo.match(/a ([\d.,]+)/)[1]);
      const prova = bt.map(t => u.prezzo(t.entry));
      atteso(vivo.length >= prova.length && prova.every((x, k) => x === vivo[k]), id + ': ingressi diversi\n bot ' + vivo.join(' ') + '\n prova ' + prova.join(' '));
      righe.push(id + ' ' + prova.length + ' trade');
    }
    return righe.join(' · ') + ' (identici)';
  }},
  {nome: 'Strategie incluse: parametri dentro i limiti, livelli coerenti', async fn() {
    let n = 0;
    for (const id of Object.keys(BS.strategie.ELENCO)) {
      const s = BS.strategie.ELENCO[id];
      for (const k in s.parametri) { const d = s.parametri[k]; atteso(d.def >= d.min && d.def <= d.max, id + '.' + k + ' fuori dai limiti'); n++; }
      const P = BS.strategie.parametri(id, {slK: 999}); if ('slK' in P) atteso(P.slK === s.parametri.slK.max, 'limite massimo non applicato');
    }
    return n + ' parametri controllati';
  }}
];

async function esegui(suRiga) {
  const out = [];
  for (const p of PROVE) {
    let r; try { r = {nome: p.nome, ok: true, dettaglio: String(await p.fn())}; } catch (e) { r = {nome: p.nome, ok: false, dettaglio: String(e && e.message || e)}; }
    out.push(r); if (suRiga) suRiga(r);
  }
  return out;
}
BS.prove = {ELENCO: PROVE, esegui, serie, ambiente, bot, piatte, posizione};
})(globalThis.BS = globalThis.BS || {});
