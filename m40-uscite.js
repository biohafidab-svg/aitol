/* m40-uscite.js — USCITE E PROTEZIONE: una sola funzione usata sia dal bot dal vivo sia dalla prova rapida (stesse regole ovunque).
   Regole fisse (revisione 1, da non perdere):
   - nella stessa candela, se tocca sia lo stop sia l'obiettivo, vince lo STOP (caso peggiore);
   - lo stop può solo salire (pareggio e trailing non lo abbassano mai);
   - le protezioni si aggiornano DOPO il controllo dello stop, con il massimo raggiunto. */
(function (BS) {
'use strict';
const u = BS.u;

// LIMITI DI BUON SENSO sui livelli dati dalla strategia (misurati in ATR, cioè nel movimento tipico di quella crypto su quel timeframe):
// stop più lontano di 3 ATR = segnale scartato (rischio troppo grande); obiettivo oltre 5 ATR = riportato a 5 ATR
// (una resistenza lontanissima dava obiettivi come +211%, irraggiungibili prima che pareggio, trailing o tempo massimo chiudano).
const LIM = {stopMaxAtr: 3, obMaxAtr: 5};
// stop e obiettivo all'ingresso: dalla strategia, oppure in % se l'utente lo ha scelto. null = livelli incoerenti (non si entra)
function livelliIniziali(U, sig, fill, atr) {
  const L = sig.livelli || {tipo: 'atr', slK: 1.5, tpK: 3};
  let stop = L.tipo === 'prezzo' ? L.stop : fill - L.slK * atr, ob = L.tipo === 'prezzo' ? L.obiettivo : fill + L.tpK * atr;
  const M = Object.assign({}, LIM, sig.limiti || {});
  if (atr > 0 && U.stop.modo !== 'pct' && fill - stop > M.stopMaxAtr * atr) return null;
  if (atr > 0 && U.obiettivo.modo !== 'pct') ob = Math.min(ob, fill + M.obMaxAtr * atr);
  if (U.stop.modo === 'pct') stop = fill * (1 - U.stop.pct / 100);
  if (U.obiettivo.modo === 'pct') ob = fill * (1 + U.obiettivo.pct / 100);
  if (!(u.num(stop) && u.num(ob) && stop > 0 && stop < fill && ob > fill)) return null;
  // se i livelli vengono dalla strategia con un rischio/rendimento minimo, il prezzo reale di ingresso deve ancora rispettarlo
  if (sig.rrMin && U.stop.modo !== 'pct' && U.obiettivo.modo !== 'pct' && (ob - fill) / (fill - stop) < sig.rrMin * 0.999) return null;
  return {stop, obiettivo: ob};
}
function motivoStop(pos) { return pos.trailingAttivo ? 'trailing' : pos.pareggioFatto ? 'pareggio' : 'stop'; }
// pareggio e trailing: usano il massimo raggiunto; lo stop sale soltanto.
// Modo ATR (base): soglie e distanza nel movimento tipico della crypto (si adattano a volatilità e timeframe) e il pareggio
// mette lo stop SOPRA i costi di entrata e uscita, così un'uscita «in pareggio» non è una piccola perdita.
// Modo %: valori fissi scelti dall'utente (come prima).
function aggiorna(pos, alto, U) {
  if (u.num(alto) && alto > pos.high) pos.high = alto;
  if (U.prot === 'atr' && pos.atr0 > 0) {
    const g = (pos.high - pos.entry) / pos.atr0 + 1e-9;
    if (U.pareggio.attivo && g >= (U.pareggio.attivaAtr || 1)) {
      const s = pos.entry * (1 + ((pos.costoPct != null ? pos.costoPct : 0.4) + 0.05) / 100);
      if (s > pos.stop && s < pos.high) { pos.stop = s; pos.pareggioFatto = true; }
    }
    if (U.trailing.attivo && g >= (U.trailing.attivaAtr || 2)) {
      const s = pos.high - (U.trailing.distAtr || 1.5) * pos.atr0;
      if (s > pos.stop) { pos.stop = s; pos.trailingAttivo = true; }
    }
    if (pos.trailingAttivo && U.trailing.libero) pos.obLibero = true;   // obiettivo libero: da qui decide solo il trailing
    return;
  }
  const gain = (pos.high / pos.entry - 1) * 100 + 1e-9;   // 1e-9: evita che +1,5% diventi 1,4999999 per gli arrotondamenti
  if (U.pareggio.attivo && gain >= U.pareggio.attivaPct) {
    const s = pos.entry * (1 + U.pareggio.livelloPct / 100);
    if (s > pos.stop) { pos.stop = s; pos.pareggioFatto = true; }
  }
  if (U.trailing.attivo && gain >= U.trailing.attivaPct) {
    const s = pos.high * (1 - U.trailing.distPct / 100);
    if (s > pos.stop) { pos.stop = s; pos.trailingAttivo = true; }
  }
  if (pos.trailingAttivo && U.trailing.libero) pos.obLibero = true;
}
// candela chiusa dopo l'ingresso. soloBasso = candela in cui è avvenuto l'acquisto con limite: il massimo può essere PRIMA dell'acquisto,
// quindi conta solo il minimo (per lo stop) e la chiusura (per le protezioni) → caso peggiore (revisione 1, punto 6)
// rif (solo dal vivo) = lo stop com'era all'INIZIO di questa candela {stop, motivo}: pareggio e trailing alzati DURANTE la candela dai prezzi
// dal vivo non si confrontano col minimo della stessa candela, perché quel minimo può essere venuto PRIMA del rialzo (uscita fantasma).
// I minimi dopo il rialzo li controlla già suPrezzo, prezzo per prezzo.
function suCandela(pos, k, U, soloBasso, rif) {
  if (u.num(k.l)) pos.minP = Math.min(pos.minP || pos.entry, k.l);   // per la diagnosi: quanto è sceso al massimo
  if (rif && u.num(rif.stop) && rif.stop < pos.stop) { if (k.l <= rif.stop) return {motivo: rif.motivo || 'stop', px: Math.min(rif.stop, k.o)}; }
  else if (k.l <= pos.stop) return {motivo: motivoStop(pos), px: Math.min(pos.stop, k.o)};
  if (!soloBasso && !pos.obLibero && k.h >= pos.obiettivo) return {motivo: 'obiettivo', px: Math.max(pos.obiettivo, k.o)};
  aggiorna(pos, soloBasso ? k.c : k.h, U);
  return null;
}
// prezzo dal vivo
function suPrezzo(pos, p, U) {
  if (!(p > 0)) return null;
  pos.minP = Math.min(pos.minP || pos.entry, p);
  if (p <= pos.stop) return {motivo: motivoStop(pos), px: p};
  if (!pos.obLibero && p >= pos.obiettivo) return {motivo: 'obiettivo', px: p};
  aggiorna(pos, p, U);
  return null;
}
// tempo massimo: dopo N candele esce, a meno che il trailing stia già proteggendo un guadagno.
// Orizzonte (Rimbalzo lungo): alla fine esce comunque.
function scaduta(pos, U) { if (pos.maxCandele > 0) return pos.candele >= pos.maxCandele;   // con un orizzonte comanda solo l'orizzonte
  return U.scadenzaCandele > 0 && pos.candele >= U.scadenzaCandele && !pos.trailingAttivo; }

BS.uscite = {LIM, livelliIniziali, aggiorna, suCandela, suPrezzo, scaduta, motivoStop};
})(globalThis.BS = globalThis.BS || {});
