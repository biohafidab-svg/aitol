/* m45-prova-rapida.js — PROVA RAPIDA di una strategia sul passato (non è il Lab: niente studio/verifica, niente giudizio; arriva in fase 2).
   Stesse regole del bot dal vivo: segnale su candela chiusa, ingresso alla candela dopo (mercato) oppure limite onesto,
   uscite con BS.uscite (stop prima dell'obiettivo, candela di riempimento del limite al caso peggiore), costi per lato. */
(function (BS) {
'use strict';
const u = BS.u;

function stat(pnl) {
  const n = pnl.length; if (!n) return {n: 0, vintePct: 0, media: 0, totale: 0, ddMax: 0, pf: 0};
  let g = 0, l = 0, w = 0, cum = 0, pk = 0, dd = 0;
  pnl.forEach(x => { if (x > 0) { g += x; w++; } else l -= x; cum += x; pk = Math.max(pk, cum); dd = Math.max(dd, pk - cum); });
  return {n, vintePct: w / n * 100, media: cum / n, totale: cum, ddMax: dd, pf: l > 0 ? g / l : (g > 0 ? 99 : 0)};
}

// c = candele CHIUSE in ordine di tempo; o = {strategia, param, ordine, uscite, costi}
function provaRapida(c, o) {
  const A0 = BS.ind.analyze(c); if (!A0) return {errore: 'servono almeno 60 candele', trade: [], stat: stat([])};
  const S = BS.strategie, U = o.uscite, O = o.ordine, fee = o.costi.feePct / 100, slip = o.costi.slipPct / 100, n = c.length, trade = [];
  let libero = 0;
  for (let i = 60; i < n - 1; i++) {
    if (i < libero) continue;
    const A = S.vista(A0, c, i, o.rif); if (!(A.atr > 0)) continue;
    const sig = S.segnale(o.strategia, A, o.param); if (!sig) continue;
    let j0 = -1, base, soloBasso = false;
    const tipoO = o.strategia === 'opportunista' && sig.strategia ? (S.ELENCO[sig.strategia] || {}).ordineConsigliato || O.tipo : O.tipo;   // 🧭 ordine consigliato da ogni strategia
    if (tipoO === 'mercato') {
      j0 = i + 1; const op = c[j0].o, chase = u.num(sig.chase) ? sig.chase : 0.5;
      if (op > A.close + chase * A.atr || op < A.close - 0.5 * A.atr) continue;   // stesso filtro "prezzo scappato" del bot
      base = op;
    } else {
      const lim = u.num(sig.livello) ? sig.livello : A.close - O.distAtr * A.atr; if (!(lim > 0)) continue;
      // scadenza in ore (mai meno di una candela; «mai» = fino alla fine dei dati). Prima del riempimento: annullo se il prezzo
      // scappa di +1 ATR sopra il limite (solo con scadenza) o se la candela apre sotto lo stop previsto (sempre): come il bot dal vivo
      const ms = c[1].t - c[0].t, sm = O.scadenzaOre ? Math.max(O.scadenzaOre * 3600e3, ms) : (O.scadenzaOre === 0 ? Infinity : (O.scadenzaCandele || 6) * ms);
      const nScad = sm === Infinity ? n : Math.max(1, Math.ceil(sm / ms)), lvL = BS.uscite.livelliIniziali(U, sig, lim, A.atr), stopP = lvL ? lvL.stop : 0;
      for (let x = i + 1; x <= Math.min(n - 1, i + nScad); x++) {   // solo candele DOPO l'ordine
        if (stopP > 0 && c[x].o < stopP) break;
        if (c[x].l <= lim) { j0 = x; break; }
        if (O.scadenzaOre && c[x].h > lim + A.atr) break;
      }
      if (j0 < 0) continue;
      base = Math.min(lim, c[j0].o);          // aperta sotto il limite → compra all'apertura (prezzo ≤ limite)
      soloBasso = c[j0].o > lim;              // riempito dentro la candela: il suo massimo può essere prima dell'acquisto
    }
    const fill = base * (1 + slip), lv = BS.uscite.livelliIniziali(U, sig, fill, A.atr); if (!lv) continue;
    const rrM = o.esigenza != null ? BS.profili.rrMin(o.esigenza, sig.strategia || o.strategia) : o.rrMin || 0;   // 🔍 esigenza del profilo (rispetto alla strategia)
    if (rrM > 0 && (lv.obiettivo - fill) / (fill - lv.stop) < rrM * 0.999) continue;
    if ((fill - lv.stop) / fill < 1.5 * 2 * (fee + slip)) continue;   // stop dentro i costi: come il bot dal vivo
    const ss = sig.strategia || o.strategia, pp = sig.strategia ? S.parametri(ss, (S.mod || {})[ss]) : o.param;   // 🧭 esce con la strategia scelta
    const pos = {entry: fill, stop: lv.stop, obiettivo: lv.obiettivo, high: fill, candele: 0, pareggioFatto: false, trailingAttivo: false, atr0: A.atr, costoPct: 2 * (o.costi.feePct + o.costi.slipPct), maxCandele: sig.maxCandele || 0};
    let ex = null, motivo = '', jx = -1;
    for (let j = j0; j < n; j++) {
      const r = BS.uscite.suCandela(pos, c[j], U, j === j0 && soloBasso);
      if (r) { ex = r.px; motivo = r.motivo; jx = j; break; }
      pos.candele++;
      if (BS.uscite.scaduta(pos, U)) { ex = c[j].c; motivo = 'tempo'; jx = j; break; }
      if (U.regola) { const m = S.esci(ss, S.vista(A0, c, j), pp); if (m) { ex = c[j].c; motivo = m; jx = j; break; } }
    }
    if (ex == null) break;                    // ancora aperta alla fine dei dati: non si conta
    const costo = fill * (1 + fee), ricavo = ex * (1 - slip) * (1 - fee), pnlPct = (ricavo / costo - 1) * 100;
    trade.push({tIn: c[j0].t, tOut: c[jx].ct, entry: fill, exit: ex * (1 - slip), pnlPct, motivo, strategia: ss});
    libero = jx + (U.cooldownCandele || 0) + 1;
  }
  return {trade, stat: stat(trade.map(t => t.pnlPct))};
}
BS.prova = {provaRapida, stat};
})(globalThis.BS = globalThis.BS || {});
