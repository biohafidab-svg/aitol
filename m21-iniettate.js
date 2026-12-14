/* m21-iniettate.js — STRATEGIE INIETTATE come REGOLE JSON (nessun codice esterno viene mai eseguito).
   Stesso linguaggio del Lab di aioiii (validaStrategia / compila): condizioni «a op b» su indicatori di candele CHIUSE.
   Esempio:
   {"id":"rsi_rimbalzo","nome":"RSI basso + sopra media 200",
    "entra":[{"a":"rsi","op":"<","b":30},{"a":"close","op":">","b":"ema200"},{"a":"vol_ratio","op":">","b":1.5}],
    "esci":[{"a":"rsi","op":">","b":60}],
    "parametri":{"slK":1.5,"tpK":3,"chase":0.5,"minAtrPct":0.2}}
   Indicatori: close open high low rsi ema20 ema50 ema200 adx bb_up bb_lo bb_mid bb_width vol_ratio atr_pct,
   oppure {"ind":"hh","n":20} (massimo delle n candele PRECEDENTI), {"ind":"ll","n":20}, {"ind":"roc","n":10} (variazione % su n candele). */
(function (BS) {
'use strict';
const IND = ['close', 'open', 'high', 'low', 'rsi', 'ema20', 'ema50', 'ema200', 'adx', 'bb_up', 'bb_lo', 'bb_mid', 'bb_width', 'vol_ratio', 'atr_pct'];
const INDN = {hh: [2, 300], ll: [2, 300], roc: [1, 300]};
const PKEYS = {slK: [0.3, 10, 1.5, 'stop (ATR)'], tpK: [0.5, 30, 3, 'obiettivo (ATR)'], chase: [0.1, 5, 0.6, 'inseguimento max (ATR)'], minAtrPct: [0, 5, 0.2, 'movimento minimo %']};
const MAX_TESTO = 20000;

function opnd(x) {
  if (typeof x === 'number') return isFinite(x) && Math.abs(x) < 1e6 ? {num: x} : null;
  if (typeof x === 'string') return IND.includes(x) ? {k: x} : null;
  if (x && typeof x === 'object' && typeof x.ind === 'string') {
    if (INDN[x.ind]) { const r = INDN[x.ind], n = Math.round(+x.n); return isFinite(n) && n >= r[0] && n <= r[1] ? {k: x.ind, n} : null; }
    return IND.includes(x.ind) ? {k: x.ind} : null;
  }
  return null;
}
// controlla un testo JSON: {ok, errori[], s (definizione pulita)}
function valida(testo) {
  const er = [];
  if (typeof testo !== 'string' || !testo.trim()) return {ok: false, errori: ['testo vuoto'], s: null};
  if (testo.length > MAX_TESTO) return {ok: false, errori: ['testo troppo lungo (max ' + MAX_TESTO + ' caratteri)'], s: null};
  let o; try { o = JSON.parse(testo); } catch (e) { return {ok: false, errori: ['non è JSON valido: ' + e.message.slice(0, 80)], s: null}; }
  if (!o || typeof o !== 'object' || Array.isArray(o)) return {ok: false, errori: ['serve un oggetto JSON { … }'], s: null};
  if (typeof o.id !== 'string' || !/^[a-z0-9_]{2,24}$/.test(o.id)) er.push('«id»: 2-24 caratteri, solo minuscole, numeri e _');
  if (typeof o.nome !== 'string' || !o.nome.trim() || o.nome.length > 60) er.push('«nome»: testo da 1 a 60 caratteri');
  const cond = (arr, nome, min, max) => {
    if (!Array.isArray(arr) || arr.length < min || arr.length > max) { er.push('«' + nome + '»: elenco di ' + (min ? min + '-' : 'al massimo ') + max + ' condizioni'); return []; }
    const out = [];
    arr.forEach((c, i) => {
      const a = opnd(c && c.a), b = opnd(c && c.b);
      if (!c || !['>', '<', '>=', '<='].includes(c.op)) er.push(nome + ' #' + (i + 1) + ': «op» deve essere > < >= <=');
      else if (!a || a.num != null) er.push(nome + ' #' + (i + 1) + ': «a» deve essere un indicatore (' + IND.join(', ') + ', oppure {"ind":"hh|ll|roc","n":numero})');
      else if (!b) er.push(nome + ' #' + (i + 1) + ': «b» deve essere un numero o un indicatore');
      else out.push({a, op: c.op, b});
    });
    return out;
  };
  const entra = cond(o.entra, 'entra', 1, 8), esci = o.esci == null ? [] : cond(o.esci, 'esci', 0, 4);
  // parametri: formato nuovo «parametri» oppure formato Lab «profili» (si usa il profilo 2, altrimenti l'1)
  const src = o.parametri || (o.profili && (o.profili[2] || o.profili['2'] || o.profili[1] || o.profili['1'])) || {}, par = {};
  if (typeof src !== 'object' || Array.isArray(src)) er.push('«parametri»: oggetto');
  else for (const k of Object.keys(PKEYS)) {
    const L = PKEYS[k], v = src[k];
    if (v == null) par[k] = L[2];
    else if (typeof v !== 'number' || !isFinite(v) || v < L[0] || v > L[1]) er.push('«' + k + '» deve essere un numero tra ' + L[0] + ' e ' + L[1]);
    else par[k] = v;
  }
  if (er.length) return {ok: false, errori: er.slice(0, 8), s: null};
  return {ok: true, errori: [], s: {id: o.id, nome: o.nome.trim(), entra, esci, par}};
}
function valore(A, q) {
  const i = A.i;
  switch (q.k) {
    case 'close': return A.cl[i]; case 'open': return A.op[i]; case 'high': return A.hi[i]; case 'low': return A.lo[i];
    case 'rsi': return A.r[i]; case 'ema20': return A.e20[i]; case 'ema50': return A.e50[i]; case 'ema200': return A.e200[i]; case 'adx': return A.adx[i];
    case 'bb_up': return A.bbm[i] + 2 * A.bbs[i]; case 'bb_lo': return A.bbm[i] - 2 * A.bbs[i]; case 'bb_mid': return A.bbm[i]; case 'bb_width': return A.bw[i];
    case 'vol_ratio': return A.volRatio; case 'atr_pct': return A.atr / A.close * 100;
    case 'hh': case 'll': { if (i - q.n < 0) return NaN; let v = q.k === 'hh' ? -Infinity : Infinity; for (let k = i - q.n; k < i; k++) v = q.k === 'hh' ? Math.max(v, A.hi[k]) : Math.min(v, A.lo[k]); return v; }
    case 'roc': return i - q.n < 0 ? NaN : (A.cl[i] / A.cl[i - q.n] - 1) * 100;
  }
  return NaN;
}
function vera(A, c) {
  const x = valore(A, c.a), y = c.b.num != null ? c.b.num : valore(A, c.b);
  if (!isFinite(x) || !isFinite(y)) return false;
  return c.op === '>' ? x > y : c.op === '<' ? x < y : c.op === '>=' ? x >= y : x <= y;
}
// definizione → strategia del registro (id «u_<id>»)
function compila(s) {
  let minI = 60; s.entra.concat(s.esci).forEach(c => [c.a, c.b].forEach(q => { if (q.n) minI = Math.max(minI, q.n + 2); if (q.k === 'ema200') minI = Math.max(minI, 210); if (q.k === 'adx') minI = Math.max(minI, 40); }));
  const leggi = q => q.num != null ? String(q.num) : q.n ? q.k + '(' + q.n + ')' : q.k, txt = c => leggi(c.a) + ' ' + c.op + ' ' + leggi(c.b);
  const parametri = {};
  for (const k of Object.keys(PKEYS)) { const L = PKEYS[k]; parametri[k] = {def: s.par[k], min: L[0], max: L[1], passo: 0.1, nome: L[3], aiuto: ''}; }
  const prep = A => { if (A._0) { BS.ind.estendi(A._0); ['bbm', 'bbs', 'e200', 'adx', 'bw'].forEach(k => { A[k] = A._0[k]; }); } else BS.ind.estendi(A); return A; };
  return {id: 'u_' + s.id, nome: s.nome, iniettata: true, ordineConsigliato: 'mercato', parametri,
    descr: 'regole: ' + s.entra.map(txt).join(' e ') + (s.esci.length ? ' · esce se ' + s.esci.map(txt).join(' o ') : ''),
    aiuto: 'Strategia iniettata (regole JSON, nessun codice). Entra quando: ' + s.entra.map(txt).join(' E ') + '. ' + (s.esci.length ? 'Esce anche quando: ' + s.esci.map(txt).join(' O ') + '. ' : '') + 'Stop e obiettivo in ATR come le altre strategie.',
    segnale(A, P) {
      if (A.i < minI) return null; prep(A);
      if (P.minAtrPct && A.atr / A.close * 100 < P.minAtrPct) return null;
      for (const c of s.entra) if (!vera(A, c)) return null;
      return {score: A.volRatio, livelli: {tipo: 'atr', slK: P.slK, tpK: P.tpK}, chase: P.chase, motivo: s.nome};
    },
    esci: s.esci.length ? A => { prep(A); for (const c of s.esci) if (vera(A, c)) return 'regola'; return null; } : null};
}
// registra nel registro tutte le iniettate salvate nello stato (all'avvio e dopo ogni modifica)
function carica(S) {
  Object.keys(BS.strategie.ELENCO).filter(k => k.startsWith('u_')).forEach(k => BS.strategie.rimuovi(k));
  const errori = [];
  (S.impostazioni.iniettate || []).forEach(x => { const v = valida(x.testo); if (v.ok) BS.strategie.registra(compila(v.s)); else errori.push(x.id + ': ' + v.errori[0]); });
  return errori;
}
// impronta del testo (per riconoscere se un link cambia contenuto)
async function impronta(testo) {
  const d = new TextEncoder().encode(testo);
  if (globalThis.crypto && crypto.subtle) return BS.u.hex(new Uint8Array(await crypto.subtle.digest('SHA-256', d))).slice(0, 16);
  return String(testo.length);
}
BS.iniettate = {IND, valida, compila, carica, impronta};
})(globalThis.BS = globalThis.BS || {});
