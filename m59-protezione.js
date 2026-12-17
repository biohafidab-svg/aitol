/* m59-protezione.js — 🛡 PROTEZIONE SU JUPITER delle posizioni REALI (Trigger API V2, provata dal collaudo del 17/12).
   Dopo ogni acquisto reale da almeno 10 $ la posizione viene messa in un ordine OCO su Jupiter (stop + obiettivo): se il telefono
   perde la rete, lo stop resta attivo su Jupiter. Ogni giro:
   - lo stop su Jupiter segue lo stop della posizione (pareggio, trailing) — una richiesta, nessuna transazione;
   - se Jupiter ha eseguito stop o obiettivo, la posizione si chiude nel diario con l'importo vero;
   - se l'ordine è scaduto o è stato annullato fuori dall'app, i token sono tornati nel wallet e si rimette la protezione;
   - se la quantità cambia (parti 2–3 del Rimbalzo lungo) si toglie e si rimette con la quantità nuova.
   Prima che il BOT venda (regola, tempo, rotazione, vendita a mano) la protezione si toglie e i token tornano nel wallet (rilascia).
   Mentre la protezione è attiva i token stanno nel vault di Jupiter (custodito da Privy), non nel wallet: scelta accettata dall'utente. */
(function (BS) {
'use strict';
const u = BS.u, MIN_USD = 10.5, SL_BPS = 500, TP_BPS = 100, VITA = 30 * 864e5;
function creaProtezione({wallet, rpc, chiave, fetchFn, dorme = u.dorme, ora = Date.now}) {
  let T = null, Tw = null, ultimoGiro = 0;
  const cli = async () => { const w = wallet(); if (!w) throw new Error('wallet bloccato');
    if (!T || Tw !== w) { T = BS.collaudoTrigger.creaTrigger({chiave, fetchFn}); Tw = w; await T.accedi(w); } return T; };
  const attiva = S => S.impostazioni.reale.protezioneJup !== false && !!wallet() && !!chiave();
  const saldo = async mint => (await rpc.contiToken(wallet().pubkey)).filter(c => c.mint === mint).reduce((a, c) => a + c.raw, 0n);
  const lista = h => Array.isArray(h) ? h : (h && (h.orders || h.data || h.items || h.results)) || [];
  async function firmaControllata(b64, atteso) {
    const ck = await BS.reale.controlla({rpc, wallet: wallet(), b64, atteso});
    if (!ck.ok) throw new Error('⛔ transazione RIFIUTATA dal controllo, non firmata: ' + ck.motivi.join('; '));
    return (await BS.reale.firma(b64, wallet())).b64;
  }
  const livelli = (pos, p) => ({sl: +pos.stop.toPrecision(6), tp: +Math.max(pos.obLibero ? p * 10 : pos.obiettivo, p * 1.01).toPrecision(6)});

  async function proteggi(ctx, bot, pos, p) {
    if (!(pos.mint && pos.qtyRaw)) { pos.prot = {stato: 'nessuna', motivo: 'quantità esatta sconosciuta', t: ora()}; return; }
    const val = pos.qty * p;
    if (!(val >= MIN_USD)) { if (!pos.prot || pos.prot.stato !== 'nessuna') ctx.log(bot, '🛡 ' + pos.nome + ': senza protezione Jupiter (vale ' + u.usd(val) + ', servono almeno 10 $)', 'info'); pos.prot = {stato: 'nessuna', motivo: 'sotto 10 $', t: ora()}; return; }
    if (!(pos.stop > 0 && pos.stop < p)) { pos.prot = {stato: 'nessuna', motivo: 'stop già toccato: esce il bot', t: ora()}; return; }
    const L = livelli(pos, p), t = await cli(), w = wallet();
    pos.prot = {stato: 'creazione', t: ora()}; ctx.salva();
    try {
      const d = await t.deposito({inputMint: pos.mint, outputMint: BS.reale.USDC, userAddress: w.pubkey, amount: String(pos.qtyRaw), orderType: 'price', orderSubType: 'oco'});
      const sTx = await firmaControllata(d.transaction, {inMint: pos.mint, outMint: BS.reale.USDC, maxInRaw: BigInt(pos.qtyRaw), solMaxLamports: BigInt(15e6)});
      const scade = ora() + VITA;
      const o = await t.crea({orderType: 'oco', depositRequestId: d.requestId, depositSignedTx: sTx, userPubkey: w.pubkey, inputMint: pos.mint, inputAmount: String(pos.qtyRaw),
        outputMint: BS.reale.USDC, triggerMint: pos.mint, tpPriceUsd: L.tp, slPriceUsd: L.sl, tpSlippageBps: TP_BPS, slSlippageBps: SL_BPS, expiresAt: scade});
      pos.prot = {stato: 'attiva', id: o.id, sl: L.sl, tp: L.tp, qtyRaw: String(pos.qtyRaw), t: ora(), tUpd: ora(), scade};
      ctx.log(bot, '🛡 ' + pos.nome + ': protezione Jupiter attiva · stop ' + u.prezzo(L.sl) + ' · obiettivo ' + (pos.obLibero ? 'libero' : u.prezzo(L.tp)) + ' (resta attiva anche senza l\'app)', 'info');
    } catch (e) {
      pos.prot = {stato: 'errore', motivo: String(e && e.message || e).slice(0, 160), t: ora()};
      ctx.log(bot, '⚠️ ' + pos.nome + ': protezione Jupiter non attivata · ' + pos.prot.motivo + ' · riprovo tra 5 minuti', 'avviso');
    }
    ctx.salva();
  }
  // toglie la protezione e aspetta i token nel wallet. 'ok' | 'venduta' (Jupiter l'ha già eseguita) | 'errore: …'
  async function rilascia(ctx, bot, pos, motivo) {
    const P = pos.prot; if (!P || P.stato !== 'attiva') return 'ok';
    const t = await cli();
    let a;
    try { a = await t.annullaInizio(P.id); }
    catch (e) {
      const o = lista(await t.storia('past', pos.mint).catch(() => null)).find(x => x.id === P.id);
      if (o && o.orderState === 'filled') { chiudiDaJupiter(ctx, bot, pos, o); return 'venduta'; }
      if (o && (o.orderState === 'expired' || o.orderState === 'cancelled')) { pos.prot = null; ctx.salva(); return 'ok'; }
      return 'errore: ' + e.message;
    }
    try {
      const sTx = await firmaControllata(a.transaction, {inMint: pos.mint, outMint: pos.mint, maxInRaw: 0n, solMaxLamports: BigInt(10e6)});
      let ok = null, err = null;
      for (let k = 0; k < 3 && !ok; k++) { try { ok = await t.annullaConferma(P.id, sTx, a.requestId); } catch (e) { err = e; await dorme(3000); } }
      if (!ok) return 'errore: ritiro non confermato · ' + (err && err.message);
      const qa = BigInt(P.qtyRaw) * 99n / 100n;
      for (let k = 0; k < 15; k++) { if ((await saldo(pos.mint)) >= qa) { pos.prot = null; ctx.salva(); ctx.log(bot, '🛡 ' + pos.nome + ': protezione tolta' + (motivo ? ' (' + motivo + ')' : '') + ', token tornati nel wallet', 'info'); return 'ok'; } await dorme(2000); }
      pos.prot = {stato: 'ritiro', id: P.id, t: ora(), qtyRaw: P.qtyRaw};   // il ritiro è partito ma i token non risultano ancora: il prossimo giro ricontrolla
      ctx.salva(); return 'errore: i token non risultano ancora nel wallet';
    } catch (e) { return 'errore: ' + e.message; }
  }
  // Jupiter ha eseguito stop o obiettivo: chiudo la posizione con l'importo vero
  function chiudiDaJupiter(ctx, bot, pos, o) {
    const fill = (o.events || []).filter(e => e.type === 'fill');
    const out = Number(o.outputAmount || fill.reduce((a, e) => a + Number(e.outputAmount || e.amount || 0), 0) || 0) / 1e6;
    const ctxF = (fill[0] && fill[0].orderContext) || '', stimato = !(out > 0);
    const ricavo = stimato ? pos.qty * (ctxF === 'take_profit' ? pos.prot.tp : pos.prot.sl) * 0.995 : out;
    const motivo = (ctxF === 'take_profit' ? 'obiettivo' : BS.uscite.motivoStop ? BS.uscite.motivoStop(pos) : 'stop') + ' · eseguito da Jupiter' + (stimato ? ' (importo stimato)' : '');
    pos.prot = null;
    BS.ordini.chiudiPosizione(ctx, bot, pos, {ricavo, prezzo: ricavo / pos.qty, qty: pos.qty}, motivo);
  }
  async function giro(ctx, prezzi) {
    const S = ctx.S; if (!attiva(S)) return;
    const reali = S.bots.filter(b => b.modo === 'reale' && b.posizioni.length); if (!reali.length) return;
    const now = ora(); if (now - ultimoGiro < 20e3) return; ultimoGiro = now;
    const t = await cli(), mappa = new Map();
    for (const st of ['active', 'past']) lista(await t.storia(st)).forEach(o => mappa.set(o.id, o));
    let nuove = 0;
    for (const bot of reali) for (const pos of bot.posizioni.slice()) {
      if (O().bloccata(bot, pos.sym)) continue;
      const P = pos.prot, p = prezzi[pos.sym] || pos.ultimo;
      if (P && (P.stato === 'attiva' || P.stato === 'ritiro')) {
        const o = mappa.get(P.id);
        if (P.stato === 'ritiro') { if ((await saldo(pos.mint)) >= BigInt(P.qtyRaw) * 99n / 100n) { pos.prot = null; ctx.salva(); } continue; }
        if (o && o.orderState === 'filled') { chiudiDaJupiter(ctx, bot, pos, o); continue; }
        if (o && (o.orderState === 'expired' || o.orderState === 'cancelled')) { pos.prot = null; ctx.log(bot, '🛡 ' + pos.nome + ': protezione Jupiter ' + (o.orderState === 'expired' ? 'scaduta' : 'annullata fuori dall\'app') + ', la rimetto', 'info'); ctx.salva(); continue; }
        if (!o || o.orderState !== 'open') continue;
        if (String(P.qtyRaw) !== String(pos.qtyRaw) || P.scade - now < 2 * 864e5) { if (nuove < 2) { nuove++; const r = await rilascia(ctx, bot, pos, String(P.qtyRaw) !== String(pos.qtyRaw) ? 'quantità cambiata' : 'rinnovo'); if (r === 'ok') await proteggi(ctx, bot, pos, p); } continue; }
        const L = livelli(pos, p || P.sl * 1.05);
        if ((L.sl > P.sl * 1.001 || Math.abs(L.tp / P.tp - 1) > 0.005) && now - (P.tUpd || 0) > 15e3 && L.sl < (p || Infinity)) {
          try { await t.modifica(P.id, {orderType: 'oco', tpPriceUsd: L.tp, slPriceUsd: L.sl}); const su = L.sl > P.sl * 1.005;
            P.sl = L.sl; P.tp = L.tp; P.tUpd = now; ctx.salva(); if (su) ctx.log(bot, '🛡 ' + pos.nome + ': stop su Jupiter alzato a ' + u.prezzo(L.sl), 'info'); }
          catch (e) { ctx.log(bot, '⚠️ ' + pos.nome + ': stop su Jupiter non aggiornato · ' + e.message.slice(0, 120), 'avviso'); P.tUpd = now; }
        }
        continue;
      }
      // senza protezione: la metto (al massimo 2 per giro, per tenere il giro corto)
      if (nuove >= 2 || !(p > 0)) continue;
      if (P && P.stato === 'errore' && now - P.t < 5 * 60e3) continue;
      if (P && P.stato === 'nessuna' && P.motivo !== 'sotto 10 $' && now - P.t < 5 * 60e3) continue;
      if (P && P.stato === 'nessuna' && P.motivo === 'sotto 10 $' && pos.qty * p < MIN_USD) continue;
      if (P && P.stato === 'creazione') {   // l'app si è fermata a metà creazione: se l'ordine esiste su Jupiter lo riprendo
        const o = Array.from(mappa.values()).find(x => x.orderState === 'open' && x.inputMint === pos.mint && String(x.initialInputAmount) === String(pos.qtyRaw));
        if (o) { const L = livelli(pos, p); pos.prot = {stato: 'attiva', id: o.id, sl: Number(o.slPriceUsd || L.sl), tp: Number(o.tpPriceUsd || L.tp), qtyRaw: String(pos.qtyRaw), t: now, tUpd: 0, scade: Number(o.expiresAt) || now + VITA}; ctx.salva(); continue; }
        if (now - P.t < 5 * 60e3) continue;
      }
      nuove++; await proteggi(ctx, bot, pos, p);
    }
  }
  return {giro, rilascia, proteggi, attiva};
}
const O = () => BS.ordini;
BS.protezione = {crea: creaProtezione, MIN_USD};
})(globalThis.BS = globalThis.BS || {});
