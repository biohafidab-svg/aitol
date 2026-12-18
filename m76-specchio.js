/* m76-specchio.js — STATO A SPECCHIO tra il motore (nel servizio Android, Node.js) e la pagina (la dashboard).
   Il motore è il padrone dello stato e lo manda alla pagina. La pagina, quando cambi qualcosa (impostazioni, bot, Lab),
   NON rimanda tutto: calcola solo le differenze («operazioni») e il motore le applica sul suo stato, senza cancellare
   quello che ha fatto nel frattempo (nuove posizioni, vendite, log).
   Regole: gli elenchi di oggetti con «id» (bot, posizioni, ordini…) si confrontano voce per voce; gli elenchi che crescono
   solo in coda (diario…) mandano solo le righe nuove; «log» non passa di qui (la pagina manda le sue righe a parte);
   «seq» (il contatore degli id) può solo salire. */
(function (BS) {
'use strict';
const ESCLUSI = new Set(['log', 'tSalvato']);
const ogg = x => x !== null && typeof x === 'object';
const conId = a => Array.isArray(a) && a.every(x => ogg(x) && !Array.isArray(x) && x.id != null);
const uguali = (a, b) => { if (a === b) return true; if (!ogg(a) || !ogg(b)) return a !== a && b !== b; try { return JSON.stringify(a) === JSON.stringify(b); } catch (e) { return false; } };

// differenze tra a (com'era) e b (com'è adesso), come elenco di operazioni
function diff(a, b, p = [], ops = []) {
  if (a === b) return ops;
  if (ogg(a) && ogg(b) && !Array.isArray(a) && !Array.isArray(b)) {
    for (const k of Object.keys(b)) {
      if (!p.length && ESCLUSI.has(k)) continue;
      if (!(k in a)) ops.push({p: p.concat(k), v: b[k]}); else diff(a[k], b[k], p.concat(k), ops);
    }
    for (const k of Object.keys(a)) if (!(k in b) && !(!p.length && ESCLUSI.has(k))) ops.push({p: p.concat(k), d: 1});
    return ops;
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    if (conId(a) && conId(b) && (a.length || b.length)) {
      const ma = new Map(a.map(x => [x.id, x])), mb = new Set(b.map(x => x.id));
      for (const x of b) { if (ma.has(x.id)) diff(ma.get(x.id), x, p.concat({id: x.id}), ops); else ops.push({p, agg: x}); }
      for (const x of a) if (!mb.has(x.id)) ops.push({p, tog: x.id});
      const oa = a.filter(x => mb.has(x.id)).map(x => x.id), ob = b.filter(x => ma.has(x.id)).map(x => x.id);
      if (oa.join(',') !== ob.join(',')) ops.push({p, ordine: b.map(x => x.id)});
      return ops;
    }
    if (b.length > a.length && uguali(a, b.slice(0, a.length))) { ops.push({p, app: b.slice(a.length)}); return ops; }   // cresciuto solo in coda
    if (!uguali(a, b)) ops.push({p, v: b});
    return ops;
  }
  if (!uguali(a, b)) ops.push({p, v: b});
  return ops;
}

// applica le operazioni sullo stato del motore (un'operazione che non trova più il suo posto viene saltata)
function applica(S, ops) {
  let fatte = 0;
  for (const o of ops || []) {
    try {
      const p = o.p || []; if (!p.length) continue;
      if (p.length === 1 && p[0] === 'seq' && o.v != null) { S.seq = Math.max(+S.seq || 0, +o.v || 0); fatte++; continue; }
      if (p.length === 1 && ESCLUSI.has(p[0])) continue;
      const fine = 'agg' in o || 'tog' in o || 'ordine' in o || 'app' in o;
      const passi = fine ? p : p.slice(0, -1), ultimo = fine ? null : p[p.length - 1];
      let c = S;
      for (const s of passi) { c = ogg(s) ? (Array.isArray(c) ? c.find(x => x && x.id === s.id) : undefined) : (c ? c[s] : undefined); if (c === undefined) break; }
      if (c === undefined || c === null) continue;
      if ('agg' in o) { if (Array.isArray(c) && !c.some(x => x && x.id === o.agg.id)) { c.push(o.agg); fatte++; } continue; }
      if ('tog' in o) { if (Array.isArray(c)) { const i = c.findIndex(x => x && x.id === o.tog); if (i >= 0) { c.splice(i, 1); fatte++; } } continue; }
      if ('ordine' in o) { if (Array.isArray(c)) { const pos = new Map(o.ordine.map((id, i) => [id, i])); const dentro = c.filter(x => pos.has(x.id)).sort((x, y) => pos.get(x.id) - pos.get(y.id)), fuori = c.filter(x => !pos.has(x.id)); c.splice(0, c.length, ...dentro, ...fuori); fatte++; } continue; }
      if ('app' in o) { if (Array.isArray(c)) { c.push(...o.app); fatte++; } continue; }
      if (ogg(ultimo)) {   // sostituisce una voce intera di un elenco con id
        if (!Array.isArray(c)) continue; const i = c.findIndex(x => x && x.id === ultimo.id); if (i < 0) continue;
        if (o.d) c.splice(i, 1); else c[i] = o.v; fatte++; continue;
      }
      if (o.d) { if (ogg(c)) { delete c[ultimo]; fatte++; } continue; }
      c[ultimo] = o.v; fatte++;
    } catch (e) { /* operazione saltata */ }
  }
  return fatte;
}

// dopo un cambio di stato: rimette in linea le parti del motore che leggono lo stato (strategie, mappe, iniettate)
function riallinea(S) {
  if (BS.strategie) { BS.strategie.mod = S.impostazioni.paramStrategie; BS.strategie.impostaSpente(S.impostazioni.strategieSpente); }
  S.binanceDi = S.binanceDi || {}; if (BS.dex) BS.dex.MAPPA = S.binanceDi;
  if (BS.iniettate) try { BS.iniettate.carica(S); } catch (e) { /* niente */ }
}

BS.specchio = {diff, applica, riallinea, ESCLUSI};
})(globalThis.BS = globalThis.BS || {});
