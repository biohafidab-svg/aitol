/* m77-diagnosi.js — 📋 DIAGNOSI PER CLAUDE: un file compatto con i numeri che servono per capire PERCHÉ una strategia va male
   (operazioni con fin dove è salito/sceso, mercato all'ingresso, costi veri, segnali saltati per motivo, Lab, sottofondo, ultime righe del log).
   Mai chiavi, password o dati del wallet: si tolgono per nome del campo prima di scrivere il file. */
(function (BS) {
'use strict';
const VIETATI = /key|chiave|password|passw|segret|secret|privat|mnemon|seed|wallet|firma|qtyRaw|keystore|cifrat/i;
function pulito(x) {
  if (Array.isArray(x)) return x.map(pulito);
  if (x && typeof x === 'object') { const o = {}; for (const k in x) { if (VIETATI.test(k)) continue; o[k] = pulito(x[k]); } return o; }
  return x;
}
const r2 = x => typeof x === 'number' && isFinite(x) ? Math.round(x * 100) / 100 : null;
const media = L => L.length ? r2(L.reduce((s, x) => s + x, 0) / L.length) : null;

// riepilogo per strategia (e per strategia scelta dall'Opportunista), dalle operazioni chiuse
function riepilogo(diario) {
  const G = {};
  for (const d of diario) {
    const k = d.s + (d.sub && d.sub !== d.s ? ' › ' + d.sub : '') + ' · ' + d.tf + ' · ' + d.modo, g = G[k] = G[k] || {n: 0, vinte: 0, pnl: 0, pct: [], mfe: [], mae: [], slip: [], motivi: {}};
    g.n++; if (d.pnl > 0) g.vinte++; g.pnl += d.pnl || 0; g.pct.push(d.pnlPct);
    if (typeof d.mfe === 'number') g.mfe.push(d.mfe); if (typeof d.mae === 'number') g.mae.push(d.mae);
    if (d.i && typeof d.i.slipPct === 'number') g.slip.push(d.i.slipPct);
    const m = String(d.m || '—').replace(/\(.*\)/, '').trim(); g.motivi[m] = (g.motivi[m] || 0) + 1;
  }
  const out = {};
  for (const k in G) { const g = G[k];
    out[k] = {operazioni: g.n, vincentiPct: r2(g.vinte / g.n * 100), pnlUsd: r2(g.pnl), mediaPct: media(g.pct), peggiorePct: r2(Math.min(...g.pct)), migliorePct: r2(Math.max(...g.pct)),
      salitoMedioPct: media(g.mfe), scesoMedioPct: media(g.mae), slippageIngressoMedioPct: media(g.slip), uscite: g.motivi}; }
  return out;
}
// ---------- registrazioni per la diagnosi (tutte leggere, salvate nello stato) ----------
const pad = n => String(n).padStart(2, '0');
const oraK = t => { const d = new Date(t); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()); };
// 3) cronologia ora per ora: giri, giri saltati (rete assente), interrotti, durata, app davanti/dietro, errori per fonte, richieste per sito
function cron(S, t) {
  const C = S.cronologia = S.cronologia || []; let c = C[C.length - 1];
  if (!c || c.h !== oraK(t)) { c = {h: oraK(t), giri: 0, saltati: 0, interrotti: 0, msMax: 0, msTot: 0, dietro: 0, err: {}, rich: {}}; C.push(c); if (C.length > 72) C.splice(0, C.length - 72); }
  return c;
}
function errore(S, chi, t) { const c = cron(S, t || Date.now()); c.err[chi] = (c.err[chi] || 0) + 1; }
function segnaGiro(S, g) {
  const c = cron(S, g.t); if (g.esito === 'saltato') c.saltati++; else if (g.esito === 'interrotto') c.interrotti++; else if (g.esito === 'abbandonato') c.abbandonati = (c.abbandonati || 0) + 1; else c.giri++;
  if (g.motore) c.motore = g.motore;
  c.msMax = Math.max(c.msMax, g.ms || 0); c.msTot += g.ms || 0; if (g.dietro) c.dietro++; if (g.rete) c.rete = g.rete;
}
function richiesta(host, ms, ok) {
  const S = BS.app && BS.app.S; if (!S) return;
  const c = cron(S, Date.now()), r = c.rich[host] = c.rich[host] || {n: 0, ko: 0, msTot: 0, msMax: 0};
  r.n++; if (!ok) r.ko++; r.msTot += ms; r.msMax = Math.max(r.msMax, ms);
}
// misura ogni richiesta di rete dell'app (sito, durata, esito)
// Con l'app DIETRO (schermo spento) e dentro l'APK, la richiesta parte da Android invece che dalla pagina web (prova: la pagina
// sembra restare senza rete in sottofondo). Nella cronologia della diagnosi queste richieste sono segnate «· Android».
let nativoOk = true;
async function viaAndroid(url, init) {
  const sig = init && init.signal; if (sig && sig.aborted) throw sig.reason || new Error('interrotto');
  const h = {}, H = init && init.headers;
  if (H) { if (typeof H.forEach === 'function' && !Array.isArray(H)) H.forEach((v, k) => { h[k] = v; }); else Object.assign(h, H); }
  const p = BS.nativo.richiesta({url, metodo: (init && init.method) || 'GET', intestazioni: h, corpo: init && init.body != null ? String(init.body) : null, timeoutMs: 20000});
  const r = await (sig ? Promise.race([p, new Promise((_, rej) => sig.addEventListener('abort', () => rej(sig.reason || new Error('interrotto')), {once: true}))]) : p);
  const st = r.status || 0; if (!(st >= 200 && st <= 599)) throw new Error('rete (Android): risposta ' + st);
  return new Response([101, 204, 205, 304].includes(st) ? null : r.testo, {status: st, headers: r.intestazioni || {}});
}
const apk = () => nativoOk && BS.nativo && BS.nativo.presente && BS.nativo.presente();
// il nodo Solana (RPC) dalla pagina web dell'APK non risponde mai ("Failed to fetch"); la vecchia app lo leggeva da Node.js, fuori dal browser:
// nell'APK le richieste al nodo partono SEMPRE da Android
const nodoSolana = u0 => { try { const r = BS.app && BS.app.S.impostazioni.reale.rpc; return !!r && new URL(u0).host === new URL(r).host; } catch (e) { return false; } };
const dietroNativo = u0 => apk() && /^https?:/.test(u0) && ((typeof document !== 'undefined' && document.visibilityState === 'hidden') || nodoSolana(u0));
if (typeof globalThis.fetch === 'function' && !globalThis.fetch.__aitol) {
  const f0 = globalThis.fetch, w = function (...a) {
    const t0 = Date.now(), u0 = String(a[0] && a[0].url || a[0]); let host = '?'; try { host = new URL(u0).host; } catch (e) { /* niente */ }
    if (dietroNativo(u0)) return viaAndroid(u0, a[1]).then(r => { richiesta(host + ' · Android', Date.now() - t0, r.ok); return r; },
      e => { richiesta(host + ' · Android', Date.now() - t0, false); if (/not implemented|non raggiungibile|solo nell/i.test(String(e && e.message))) nativoOk = false; throw e; });
    // nell'APK: se la pagina non riesce a fare la richiesta («Failed to fetch»), riprovo UNA volta dal lato Android
    const riprova = e => { if (!(apk() && /^https?:/.test(u0) && e instanceof TypeError)) throw e; const t1 = Date.now(); richiesta(host, Date.now() - t0, false);
      return viaAndroid(u0, a[1]).then(r => { richiesta(host + ' · Android', Date.now() - t1, r.ok); return r; }, e2 => { richiesta(host + ' · Android', Date.now() - t1, false); throw e2; }); };
    return f0.apply(this, a).catch(riprova).then(r => { richiesta(host, Date.now() - t0, r.ok); return r; }, e => { richiesta(host, Date.now() - t0, false); throw e; });
  };
  w.__aitol = true; globalThis.fetch = w;
}
// 1) e 4) SEGNALI SCARTATI e ORDINI LIMITE non eseguiti, seguiti nel tempo: cosa sarebbe successo con le stesse uscite del bot
function ombra(S, o) {
  const O = S.ombre = S.ombre || [];
  if (O.filter(x => !x.esito).length >= 200) return;
  const ms = BS.TF[o.tf] || 3600e3;
  if (O.some(x => x.b === o.b && x.sym === o.sym && x.tf === o.tf && x.tipo === o.tipo && x.cat === o.cat && Math.floor(x.t0 / ms) === Math.floor(o.t / ms))) return;   // una per candela
  O.push(Object.assign({}, o, {t0: o.t, attiva: o.tipo !== 'limite' || !!o.mercato, maxDopo: o.p, minDopo: o.p, esito: null}));
}
function seguiOmbre(S, prezzi, now) {
  const O = S.ombre || []; if (!O.length) return;
  for (const o of O) {
    if (o.esito) continue;
    const px = prezzi[o.sym], ms = BS.TF[o.tf] || 3600e3; if (!(px > 0)) continue;
    o.maxDopo = Math.max(o.maxDopo, px); o.minDopo = Math.min(o.minDopo, px);
    const b = (S.bots || []).find(x => x.id === o.b), U = b ? b.uscite : BS.config.nuovoBot().uscite;
    if (!o.attiva) {   // ordine limite annullato: avrebbe mai toccato il livello?
      if (px <= o.livello) { o.attiva = true; o.t = now; o.pos = null; }
      else if (now - o.t0 > 48 * ms) { o.esito = 'mai toccato'; o.tFine = now; continue; } else continue;
    }
    if (!o.pos) o.pos = {entry: o.livello || o.p, stop: o.stop, obiettivo: o.ob, high: o.livello || o.p, atr0: o.atr || null, costoPct: o.costo || 0.4, candele: 0, pareggioFatto: false, trailingAttivo: false};
    const P = o.pos; P.candele = Math.floor((now - o.t) / ms);
    let r = BS.uscite.suPrezzo(P, px, U);
    if (!r && BS.uscite.scaduta(P, U)) r = {motivo: 'tempo massimo', px};
    if (r) { o.esito = r.motivo; o.tFine = now; o.pnlPct = Math.round(((r.px / P.entry - 1) * 100 - P.costoPct) * 100) / 100; o.mfe = Math.round((P.high / P.entry - 1) * 1e4) / 100; o.mae = Math.round(((P.minP || P.entry) / P.entry - 1) * 1e4) / 100; delete o.pos; }
  }
  const chiuse = O.filter(x => x.esito); if (chiuse.length > 400) S.ombre = O.filter(x => !x.esito || chiuse.indexOf(x) >= chiuse.length - 400);
}
function riepilogoOmbre(O) {
  const G = {};
  (O || []).filter(o => o.esito).forEach(o => { const k = o.tipo + ' · ' + o.cat, g = G[k] = G[k] || {n: 0, avrebbeGuadagnato: 0, pct: [], maiToccato: 0};
    if (o.esito === 'mai toccato') { g.maiToccato++; return; } g.n++; if (o.pnlPct > 0) g.avrebbeGuadagnato++; g.pct.push(o.pnlPct); });
  const out = {}; for (const k in G) { const g = G[k]; out[k] = {seguiti: g.n, avrebberoGuadagnatoPct: g.n ? r2(g.avrebbeGuadagnato / g.n * 100) : null, mediaPct: media(g.pct), maiToccato: g.maiToccato || undefined}; }
  return out;
}
function limite(S, evento) { const L = S.limStat = S.limStat || {creati: 0, eseguiti: 0, scaduti: 0, sottoStop: 0, scappati: 0}; L[evento] = (L[evento] || 0) + 1; }
// 2) costi veri: preventivo Jupiter (senza comprare) a ogni acquisto simulato
function costo(S, c) { const L = S.costiVeri = S.costiVeri || []; L.push(c); if (L.length > 200) L.splice(0, L.length - 200); }
// 5) qualità dei dati: differenza di prezzo Binance/Jupiter per i token collegati, candele mancanti o ferme
function qualita(S, chiave, q) {
  const Q = S.qualita = S.qualita || {diff: {}, candele: {}}, now = q.t;
  if (q.diffPct != null) { const d = Q.diff[chiave] = Q.diff[chiave] || {n: 0, somma: 0, max: 0}; d.n++; d.somma += Math.abs(q.diffPct); d.max = Math.max(d.max, Math.abs(q.diffPct)); d.ultima = r2(q.diffPct); }
  if (q.buchi != null) { const c = Q.candele[chiave] = Q.candele[chiave] || {controlli: 0, conBuchi: 0, ferme: 0}; c.controlli++; if (q.buchi) c.conBuchi++; if (q.ferma) c.ferme++; c.t = now; }
}

// 🔎 OCCASIONI: per ogni crypto delle liste dei bot accesi, quanto è salita nel giorno (UTC) e perché nessun bot l'ha comprata
const occG = t => new Date(t).toISOString().slice(0, 10);
const OCC_SALITA = 3, OCC_MAX = 5, OCC_GIORNI = 14;
function occOggi(S, now) {
  const g = occG(now); if (!S.occ || S.occ.g !== g) S.occ = {g, t0: now, x: {}, bl: {}};
  return S.occ;
}
function occPerche(v) {
  if (v.c) return 'comprata ' + v.c + (v.c > 1 ? ' volte' : ' volta');
  const m = Object.entries(v.m || {}).sort((a, b) => b[1] - a[1]);
  if (m.length) return m.map(([k, n]) => k + ' ' + n).join(', ');
  return v.nb ? 'nessun segnale delle strategie' : 'nessun bot acceso la guarda';
}
function occChiudi(S, O, fuori) {
  const sal = Object.entries(O.x).map(([sym, v]) => ({sym, v, pct: (v.u / v.p0 - 1) * 100, maxPct: (v.max / v.p0 - 1) * 100}))
    .filter(r => r.pct >= OCC_SALITA || r.maxPct >= OCC_MAX).sort((a, b) => b.maxPct - a.maxPct).slice(0, 25)
    .map(r => ({crypto: BS.u.nome(r.sym), chiusuraPct: r2(r.pct), massimoPct: r2(r.maxPct), bot: r.v.nb, comprati: r.v.c || 0, perche: occPerche(r.v)}));
  const G = S.occGiorni = S.occGiorni || [];
  G.push({giorno: O.g, daOre: new Date(O.t0).toISOString().slice(11, 16), salite: sal, blocchi: Object.keys(O.bl).length ? O.bl : undefined, fuoriDalleListe: fuori || undefined});
  if (G.length > OCC_GIORNI) G.splice(0, G.length - OCC_GIORNI);
}
// a ogni giro: prezzi delle crypto guardate dai bot accesi (nb = quanti bot accesi la guardano)
async function occGiro(S, prezzi, now, fonte) {
  const g = occG(now);
  if (S.occ && S.occ.g !== g) {   // giorno finito: chiudo il riassunto (+ le crypto salite di più su Binance che nessun bot guarda)
    const O = S.occ, liste = new Set(); (S.bots || []).forEach(b => b.universo.lista.forEach(x => { liste.add(BS.u.nome(x.sym)); }));
    let fuori = null;
    if (fonte && fonte.variazioni24h) { try { fuori = (await fonte.variazioni24h()).filter(x => x.volUsd >= 5e6 && x.pct >= 5 && !liste.has(x.nome)).sort((a, b) => b.pct - a.pct).slice(0, 10).map(x => x.nome + ' ' + (x.pct > 0 ? '+' : '') + r2(x.pct) + '%'); } catch (e) { fuori = null; } }
    occChiudi(S, O, fuori);
  }
  const O = occOggi(S, now), nb = {};
  (S.bots || []).forEach(b => { if (b.acceso) b.universo.lista.forEach(x => { nb[x.sym] = (nb[x.sym] || 0) + 1; }); });
  for (const sym in nb) {
    const p = prezzi[sym]; if (!(p > 0)) continue;
    const v = O.x[sym] = O.x[sym] || {p0: p, max: p, min: p, u: p, c: 0, m: {}, nb: 0};
    v.max = Math.max(v.max, p); v.min = Math.min(v.min, p); v.u = p; v.nb = nb[sym];
  }
}
// un segnale per questa crypto non è diventato un acquisto (motivo per categoria) · una volta per bot e candela basta (lo decide chi chiama)
function occasione(S, sym, cat, now) { const O = occOggi(S, now || Date.now()), v = O.x[sym]; if (!v) return; v.m[cat] = (v.m[cat] || 0) + 1; }
function occComprata(S, sym, now) { const O = occOggi(S, now || Date.now()), v = O.x[sym]; if (v) v.c++; }
function occBlocco(S, bot, motivo, now) { const O = occOggi(S, now || Date.now()); if (motivo && motivo !== 'bot spento') O.bl[bot.nome] = String(motivo).slice(0, 90); }
function occRapporto(S, now) {
  const O = S.occ, oggi = O ? Object.entries(O.x).map(([sym, v]) => ({sym, v, pct: (v.u / v.p0 - 1) * 100, maxPct: (v.max / v.p0 - 1) * 100})).filter(r => r.pct >= OCC_SALITA || r.maxPct >= OCC_MAX)
    .sort((a, b) => b.maxPct - a.maxPct).slice(0, 25).map(r => ({crypto: BS.u.nome(r.sym), finoraPct: r2(r.pct), massimoPct: r2(r.maxPct), bot: r.v.nb, comprati: r.v.c || 0, perche: occPerche(r.v)})) : [];
  return {leggimi: 'giorni UTC. Salite = crypto delle liste dei bot accesi con chiusura ≥ +' + OCC_SALITA + '% o massimo ≥ +' + OCC_MAX + '% dal primo prezzo visto nel giorno (daOre: da che ora l\'app guardava). perche: comprata / motivi per cui i segnali sono stati scartati (con quante volte) / nessun segnale delle strategie. blocchi: bot che quel giorno avevano gli acquisti fermi (pausa, freno). fuoriDalleListe: le più salite su Binance in 24h (volume ≥ 5 M$) che nessun bot guarda.',
    oggi: O ? {giorno: O.g, daOre: new Date(O.t0).toISOString().slice(11, 16), salite: oggi, blocchi: Object.keys(O.bl).length ? O.bl : undefined} : null, giorni: (S.occGiorni || []).slice().reverse()};
}

function crea(S, extra) {
  extra = extra || {};
  const D = S.diario || [];
  const o = {
    app: 'AITOL · diagnosi per Claude', versione: extra.apk && extra.apk.versione || BS.VERSIONE, creato: new Date(extra.ora || Date.now()).toISOString(), apk: extra.apk || null,
    leggimi: 'pnlPct/mfe/mae in % dall\'ingresso (mfe = fin dove è salito, mae = fin dove è sceso); i = mercato all\'ingresso (rsi, vol = volume × media, distE20 = distanza dalla media 20 in ATR, atrPct, adx, regime, score, slipPct); so = slippage di uscita %; c = candele; dur = ms.',
    mercato: S.mercato || {}, rete: extra.rete || null, sottofondo: extra.sottofondo || null, motore: extra.motore || null,
    impostazioni: S.impostazioni,
    bots: (S.bots || []).map(b => ({id: b.id, nome: b.nome, pacchetto: b.pacchetto || null, modo: b.modo, acceso: b.acceso, strategia: b.strategia, tf: b.tf, filtroBtc: b.filtroBtc !== false, opp: b.opp, lungo: b.lungo, smart: b.smart,
      profilo: b.profilo ? Object.assign({}, b.profilo, {animale: BS.profili ? BS.profili.vicino(b.profilo.m || []).id : null, personalizzato: BS.profili ? BS.profili.personalizzato(b) : null}) : null,
      ordine: b.ordine, uscite: b.uscite, soldi: b.soldi, universo: {tipo: b.universo.tipo, crypto: b.universo.lista.map(x => x.nome)},
      pnl: b.pnl, operazioni: b.nOp, vinte: b.vinte, blocco: b.blocco || '', smartOggi: b.sc || null, saltatiOggi: b.salti || null,
      posizioni: b.posizioni, ordiniLimite: b.ordini.map(x => ({nome: x.nome, tf: x.tf, livello: x.livello, t0: x.t0, scade: x.scade, toccato: x.toccato, stopP: x.stopP})), inVerifica: b.inCorso.length})),
    riepilogo: riepilogo(D),
    occasioni: occRapporto(S, extra.ora || Date.now()),
    quasiCrolli: (S.quasiCrolli || []).slice(-40).map(q => ({quando: new Date(q.t).toISOString().slice(0, 16), crypto: BS.u.nome(q.sym), tf: q.tf, discesaAtr: q.giu, scartata: q.motivo})),
    pacchetti: BS.pacchetto ? (S.pacchetti || []).map(P => BS.pacchetto.rapporto(S, P, extra.ora)) : null,
    operazioni: D.slice(-300).map(d => Object.assign({}, d, {nome: BS.u.nome(d.sym)})),
    // tutte le prove in forma compatta, dalla migliore (t della verifica); campi: s strategia, tf, u uscite, g giudizio,
    // nS/mS operazioni e media % nello studio, nV/mV/tV nella verifica, nVivo/mVivo dal vivo, x crypto usate, nota
    lab: S.lab ? {t: S.lab.t, prove: (S.lab.righe || []).length, rifatte: S.lab.rifatte || null, conservate: S.lab.tenute || 0, doppie: S.lab.doppie || null, m: S.lab.m || null, varianti: S.lab.varianti || null, migliore: S.lab.migliore || null, soglie: S.lab.soglie || null,
      senzaStoria: S.lab.senzaStoria || null, falliti: S.lab.falliti || null, errori: S.lab.errori || null, opMedie: S.lab.opMedie || null,
      righe: (S.lab.righe || []).slice().sort((a, b) => (a.label === 'pochi dati') - (b.label === 'pochi dati') || (b.tV ?? -99) - (a.tV ?? -99)).map(r => {   // le prove con pochi dati in fondo (t non significativo)
        const o = {s: r.strat, tf: r.tf, u: r.varNome || r.variante || 'uscite di base', g: r.label, nS: r.nS, mS: r2(r.mS), nV: r.nV, mV: r2(r.mV), tV: r2(r.tV), x: r.nSym};
        if (r.nVivo) { o.nVivo = r.nVivo; o.mVivo = r2(r.mVivo); } if (r.nota) o.nota = r.nota; if (r.tLab && r.tLab !== S.lab.t) { o.giro = new Date(r.tLab).toISOString().slice(0, 16); o.proveGiro = r.mLab; } return o; }),
      confrontoUscite: BS.lab.confrontoUscite ? BS.lab.confrontoUscite(S.lab).map(g => ({s: g.strat, tf: g.tf, uscite: g.v.slice().sort((a, b) => (b.mV || -99) - (a.mV || -99)).map(x => x.nome + ' ' + (x.nV ? (x.mV > 0 ? '+' : '') + r2(x.mV) + '% su ' + x.nV + ' (t ' + r2(x.tV) + ', ' + x.label + ')' : '—'))})) : null} : null,
    cronologia: (S.cronologia || []).slice(-48).map(c => Object.assign({}, c, {msMedio: (c.giri + c.interrotti) ? Math.round(c.msTot / (c.giri + c.interrotti)) : null,
      rich: Object.fromEntries(Object.entries(c.rich || {}).map(([h, r]) => [h, {n: r.n, falliti: r.ko, msMedio: Math.round(r.msTot / r.n), msMax: r.msMax}]))})),
    segnaliScartati: {riepilogo: riepilogoOmbre((S.ombre || []).filter(o => o.tipo === 'segnale')), aperti: (S.ombre || []).filter(o => !o.esito && o.tipo === 'segnale').length,
      ultimi: (S.ombre || []).filter(o => o.esito && o.tipo === 'segnale').slice(-80).map(({pos, ...o}) => o)},
    ordiniLimite: {conteggi: S.limStat || null, nonEseguitiSeguiti: riepilogoOmbre((S.ombre || []).filter(o => o.tipo === 'limite')),
      ultimi: (S.ombre || []).filter(o => o.tipo === 'limite').slice(-40).map(({pos, ...o}) => o)},
    costiVeri: (() => { const L = S.costiVeri || [], ok = L.filter(c => c.costoPct != null);
      return {preventivi: L.length, falliti: L.length - ok.length, costoIngressoMedioPct: media(ok.map(c => c.costoPct)), impattoMedioPct: media(ok.map(c => c.impatto)),
        simulatoPerLatoPct: S.impostazioni && S.impostazioni.costi ? r2(S.impostazioni.costi.feePct + S.impostazioni.costi.slipPct) : null, ultimi: L.slice(-40)}; })(),
    collaudoJupiter: S.collaudo || null,
    semafori: Object.fromEntries(Object.entries(S.semafori || {}).map(([m, v]) => [(BS.nomi['sol:' + m] || m.slice(0, 6)) + ' ' + m.slice(0, 6), {livello: v.livello, motivi: v.motivi, t: v.t}])),
    fermi: Object.fromEntries((S.bots || []).filter(b => b.fermi && Object.keys(b.fermi).length).map(b => [b.nome, Object.keys(b.fermi).map(BS.u.nome)])),
    qualitaDati: S.qualita ? {binanceVsJupiter: Object.fromEntries(Object.entries(S.qualita.diff).map(([k, d]) => [k, {controlli: d.n, mediaPct: r2(d.somma / d.n), maxPct: r2(d.max), ultimaPct: d.ultima}])),
      candele: S.qualita.candele} : null,
    log: (S.log || []).slice(-250).map(l => [new Date(l.t).toISOString().slice(5, 19), l.bot, l.tipo, l.testo])
  };
  return JSON.stringify(pulito(o), (k, v) => typeof v === 'bigint' ? v.toString() : v);
}
BS.diagnosi = {crea, riepilogo, pulito, errore, segnaGiro, richiesta, ombra, seguiOmbre, riepilogoOmbre, limite, costo, qualita, occGiro, occasione, occComprata, occBlocco, occRapporto};
})(globalThis.BS = globalThis.BS || {});
