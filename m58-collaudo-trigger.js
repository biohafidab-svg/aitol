/* m58-collaudo-trigger.js — 🧪 COLLAUDO DEGLI ORDINI DI PROTEZIONE JUPITER (Trigger API V2), in REALE con circa 12 $.
   Serve a sapere, prima di usarli nei bot, se stop/obiettivo/trailing su Jupiter funzionano davvero anche a telefono spento,
   quanto costano e quali errori restituiscono. Ogni passaggio finisce nel resoconto con ✅ / ❌ / ⚠️, il messaggio di Jupiter,
   i tempi e i costi. Regole di sicurezza:
   - ogni transazione da firmare (deposito nel vault, ritiro) passa prima dal CONTROLLO con simulazione (m51): esce solo il token previsto;
   - se un passaggio fallisce o premi STOP: annullo gli ordini aperti, ritiro i token, rivendo in USDC (RECUPERO);
   - alla fine confronto saldo iniziale e finale (costo totale vero).
   Fonti: documentazione Jupiter Trigger API V2 (auth challenge/verify, vault, deposit/craft, orders/price, cancel in due passi, history). */
(function (BS) {
'use strict';
const u = BS.u, TB = 'https://api.jup.ag/trigger/v2';
const JUP = 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN', JUP_DEC = 6;

// ---------- client Trigger V2 ----------
function creaTrigger({chiave, fetchFn = (...a) => globalThis.fetch(...a)}) {
  let tok = null, ref = null, scade = 0, wallet = null;
  const H = auth => Object.assign({'Content-Type': 'application/json', 'x-api-key': chiave() || ''}, auth && tok ? {Authorization: 'Bearer ' + tok} : {});
  async function req(metodo, path, corpo, auth = true) {
    if (auth) await assicura();
    const r = await fetchFn(TB + path, {method: metodo, headers: H(auth), body: corpo ? JSON.stringify(corpo) : undefined, signal: u.segnale(25000)});
    const t = await r.text(); let j = null; try { j = t ? JSON.parse(t) : null; } catch (e) { j = {testo: t}; }
    if (!r.ok) { const m = j && (j.error || j.message || j.msg || j.testo) || ''; const e = new Error('HTTP ' + r.status + (m ? ': ' + String(typeof m === 'string' ? m : JSON.stringify(m)).slice(0, 220) : '')); e.status = r.status; e.corpo = j; throw e; }
    return j;
  }
  async function accedi(w) {
    wallet = w || wallet;
    const c = await req('POST', '/auth/challenge', {walletPubkey: wallet.pubkey, type: 'message'}, false);
    const sig = await wallet.firma(new TextEncoder().encode(c.challenge));
    const v = await req('POST', '/auth/verify', {type: 'message', walletPubkey: wallet.pubkey, signature: u.b58enc(sig), authMode: 'access_refresh'}, false);
    tok = v.accessToken || v.token; ref = v.refreshToken || null; scade = Date.parse(v.expiresAt) || Date.now() + 14 * 60e3;
    if (!tok) throw new Error('Jupiter non ha dato il permesso (token mancante)');
    return v;
  }
  async function assicura() {
    if (tok && Date.now() < scade - 60e3) return;
    if (ref) { try { const v = await req('POST', '/auth/refresh', {refreshToken: ref}, false); tok = v.accessToken; ref = v.refreshToken; scade = Date.parse(v.expiresAt) || Date.now() + 14 * 60e3; return; } catch (e) { /* rifaccio l'accesso */ } }
    if (!wallet) throw new Error('serve l\'accesso a Jupiter'); await accedi();
  }
  return {
    accedi, req,
    vault: async () => { try { return await req('GET', '/vault'); } catch (e) { if (e.status === 404 || e.status === 400) return req('GET', '/vault/register'); throw e; } },
    deposito: (o) => req('POST', '/deposit/craft', o),
    crea: corpo => req('POST', '/orders/price', corpo),
    modifica: (id, corpo) => req('PATCH', '/orders/price/' + id, corpo),
    annullaInizio: id => req('POST', '/orders/price/cancel/' + id),
    annullaConferma: (id, signedTransaction, cancelRequestId) => req('POST', '/orders/price/confirm-cancel/' + id, {signedTransaction, cancelRequestId}),
    storia: (state, mint) => req('GET', '/orders/history?state=' + state + '&limit=50' + (mint ? '&mint=' + mint : ''))
  };
}

// ---------- collaudo ----------
const IMPORTO = 12;   // $: sopra il minimo di 10 $ di Jupiter anche dopo costi e piccole oscillazioni
function creaCollaudo({wallet, rpc, esecutore, tok, chiave, log, avanzamento, fetchFn, dorme = u.dorme, ora = Date.now, attesaSpento = 120e3, scadenzaTrailing = 180e3}) {
  const T = creaTrigger({chiave, fetchFn}), passi = [], stato = {stop: false, ordini: new Set()};
  const R = {inizio: ora(), passi, conclusione: '', costi: {}};
  const segna = (n, titolo, esito, dettaglio, extra) => { const p = Object.assign({n, titolo, esito, dettaglio: String(dettaglio || '').slice(0, 400), t: ora()}, extra || {}); passi.push(p); try { avanzamento && avanzamento(R); } catch (e) { /* un errore della schermata non deve fermare il collaudo */ } log && log((esito === 'ok' ? '✅' : esito === 'avviso' ? '⚠️' : esito === 'info' ? 'ℹ️' : '❌') + ' collaudo ' + n + ' · ' + titolo + (dettaglio ? ': ' + String(dettaglio).slice(0, 160) : '')); return p; };
  const fermo = () => { if (stato.stop) throw Object.assign(new Error('collaudo fermato da te'), {fermato: true}); };
  const prezzo = async () => { const p = (await tok.prezzi([JUP]))[JUP]; if (!(p > 0)) throw new Error('prezzo di JUP non disponibile'); return p; };
  const saldoJup = async () => (await rpc.contiToken(wallet.pubkey)).filter(c => c.mint === JUP).reduce((a, c) => a + c.raw, 0n);
  async function firmaControllata(b64, atteso) {
    const ck = await BS.reale.controlla({rpc, wallet, b64, atteso});
    if (!ck.ok) throw new Error('⛔ transazione RIFIUTATA dal controllo, non firmata: ' + ck.motivi.join('; '));
    return (await BS.reale.firma(b64, wallet)).b64;
  }
  // protezione: deposito nel vault + ordine. inRaw = quantità di JUP (stringa, unità minime)
  async function proteggi(tipo, inRaw, corpo) {
    const d = await T.deposito({inputMint: JUP, outputMint: BS.reale.USDC, userAddress: wallet.pubkey, amount: String(inRaw), orderType: 'price', orderSubType: tipo});
    const sTx = await firmaControllata(d.transaction, {inMint: JUP, outMint: BS.reale.USDC, maxInRaw: BigInt(inRaw), solMaxLamports: BigInt(15e6)});
    const o = await T.crea(Object.assign({orderType: tipo, depositRequestId: d.requestId, depositSignedTx: sTx, userPubkey: wallet.pubkey, inputMint: JUP, inputAmount: String(inRaw), outputMint: BS.reale.USDC, triggerMint: JUP}, corpo));
    if (o && o.id) stato.ordini.add(o.id);
    return o;
  }
  async function annulla(id) {
    const a = await T.annullaInizio(id);
    const sTx = await firmaControllata(a.transaction, {inMint: JUP, outMint: JUP, maxInRaw: 0n, solMaxLamports: BigInt(10e6)});
    let c = null, err = null;
    for (let k = 0; k < 3; k++) { try { c = await T.annullaConferma(id, sTx, a.requestId); break; } catch (e) { err = e; await dorme(4000); } }
    if (!c) throw err || new Error('ritiro non confermato');
    stato.ordini.delete(id); return c;
  }
  const lista = h => Array.isArray(h) ? h : (h && (h.orders || h.data || h.items || h.results)) || [];
  async function trova(id, state) { return lista(await T.storia(state || 'active', JUP)).find(o => o.id === id) || null; }
  async function attendi(cond, maxMs, passo = 5000) { const t0 = ora(); for (;;) { fermo(); const v = await cond(); if (v) return v; if (ora() - t0 > maxMs) return null; await dorme(passo); } }
  async function errAtteso(n, titolo, fn) {
    try { await fn(); segna(n, titolo, 'avviso', 'Jupiter lo ha ACCETTATO: non rifiuta questo errore (da sapere prima di usarlo nei bot)'); }
    catch (e) { if (e.fermato) throw e; segna(n, titolo, e.status >= 400 && e.status < 500 ? 'ok' : 'avviso', 'rifiutato come previsto · ' + e.message); }
  }
  async function recupero() {
    const fatti = [];
    try { const h = await T.storia('active', JUP); for (const o of lista(h)) { if (o.userPubkey && o.userPubkey !== wallet.pubkey) continue; try { await annulla(o.id); fatti.push('annullato ' + o.id.slice(0, 6)); } catch (e) { fatti.push('annullo ' + o.id.slice(0, 6) + ' non riuscito: ' + e.message); } } }
    catch (e) { fatti.push('elenco ordini non leggibile: ' + e.message); }
    try {
      await dorme(5000); const j = await saldoJup();
      if (j > 0n) { const p = await prezzo().catch(() => 0); const r = await esecutore.invia({lato: 'VENDI', mint: JUP, dec: JUP_DEC, qtyRaw: j.toString(), qty: Number(j) / 1e6, prezzoRif: p || undefined, nome: 'JUP'});
        fatti.push(r.stato === 'confermato' ? 'rivenduti ' + (Number(j) / 1e6).toFixed(4) + ' JUP' : 'vendita JUP: ' + r.stato + ' ' + (r.errore || '')); }
    } catch (e) { fatti.push('vendita finale non riuscita: ' + e.message); }
    return fatti;
  }

  async function avvia() {
    let s0 = null;
    try {
      if ((BS.app && BS.app.S.bots || []).some(b => b.modo === 'reale' && b.posizioni.some(p => p.mint === JUP))) { segna(0, 'controllo iniziale', 'errore', 'un bot reale ha una posizione aperta su JUP: il collaudo potrebbe toccarla. Riprova quando è chiusa'); throw new Error('stop'); }
      // ---- FASE 1: controlli senza soldi ----
      if (!chiave()) { segna(1, 'chiave API di Jupiter', 'errore', 'manca: mettila in Impostazioni → Reale'); throw new Error('stop'); }
      segna(1, 'chiave API di Jupiter', 'ok', 'presente');
      try { const t0 = ora(); await T.accedi(wallet); segna(2, 'accesso al vault (firma del wallet)', 'ok', 'permesso ottenuto in ' + (ora() - t0) + ' ms'); }
      catch (e) { segna(2, 'accesso al vault (firma del wallet)', 'errore', e.message); throw new Error('stop'); }
      try { const g = await rpc.genesi(); if (g !== BS.reale.GENESIS) throw new Error('il nodo non è Solana mainnet'); segna('1b', 'nodo Solana raggiungibile', 'ok', 'mainnet'); }
      catch (e) { segna('1b', 'nodo Solana raggiungibile', 'errore', e.message + ' · senza il nodo l\'app non legge i saldi né controlla le transazioni: prova un altro nodo in Impostazioni → Reale'); throw new Error('stop'); }
      try { s0 = await esecutore.saldi(); } catch (e) { segna(3, 'saldo del wallet', 'errore', 'non leggibile: ' + e.message); throw new Error('stop'); }
      R.costi.inizio = {usdc: s0.usdc, sol: s0.sol};   // solo numeri (i conti hanno BigInt)
      if (s0.usdc < IMPORTO + 0.5 || s0.sol < 0.01) { segna(3, 'saldo del wallet', 'errore', 'servono almeno ' + (IMPORTO + 0.5) + ' USDC e 0,01 SOL (ci sono ' + s0.usdc.toFixed(2) + ' USDC e ' + s0.sol.toFixed(4) + ' SOL)'); throw new Error('stop'); }
      segna(3, 'saldo del wallet', 'ok', s0.usdc.toFixed(2) + ' USDC · ' + s0.sol.toFixed(4) + ' SOL');
      try { const v = await T.vault(); segna(4, 'vault Jupiter e rete', 'ok', 'vault ' + u.corto(v.vaultPubkey || '?') + (BS.nativo && BS.nativo.presente && BS.nativo.presente() ? ' · APK' : '')); }
      catch (e) { segna(4, 'vault Jupiter e rete', 'errore', e.message); throw new Error('stop'); }
      fermo();
      // ---- FASE 2: prova con soldi veri ----
      let p = await prezzo(); const t5 = ora();
      const c = await esecutore.invia({lato: 'COMPRA', mint: JUP, dec: JUP_DEC, importo: IMPORTO, prezzoRif: p, nome: 'JUP'});
      if (c.stato !== 'confermato') { segna(5, 'acquisto di JUP', 'errore', c.stato + ' · ' + (c.errore || '')); throw new Error('stop'); }
      const qRaw = c.fill.qtyRaw; R.costi.acquisto = {usd: c.fill.costo, prezzo: c.fill.prezzo, rif: p, slippagePct: Math.round((c.fill.prezzo / p - 1) * 1e4) / 100};
      segna(5, 'acquisto di JUP', 'ok', (Number(qRaw) / 1e6).toFixed(4) + ' JUP a ' + u.prezzo(c.fill.prezzo) + ' (riferimento ' + u.prezzo(p) + ', ' + R.costi.acquisto.slippagePct + '%) in ' + Math.round((ora() - t5) / 1000) + ' s');
      fermo();
      // 6 protezione stop + obiettivo
      p = await prezzo(); let t6 = ora(), oco = null;
      try { oco = await proteggi('oco', qRaw, {tpPriceUsd: +(p * 1.5).toPrecision(6), slPriceUsd: +(p * 0.8).toPrecision(6), tpSlippageBps: 100, slSlippageBps: 300, expiresAt: ora() + 3600e3}); }
      catch (e) { segna(6, 'protezione stop + obiettivo (OCO)', 'errore', e.message); throw new Error('stop'); }
      const ap = await attendi(async () => { const o = await trova(oco.id); return o && o.orderState === 'open' ? o : null; }, 90e3);
      segna(6, 'protezione stop + obiettivo (OCO)', ap ? 'ok' : 'avviso', ap ? 'attiva in ' + Math.round((ora() - t6) / 1000) + ' s · stop ' + u.prezzo(p * 0.8) + ' · obiettivo ' + u.prezzo(p * 1.5) : 'creata ma non risulta «open» dopo 90 s (depositConfirmed ' + oco.depositConfirmed + ')');
      // 7 spostamento dello stop (trailing fatto dall'app)
      try { const t7 = ora(); await T.modifica(oco.id, {orderType: 'oco', tpPriceUsd: +(p * 1.5).toPrecision(6), slPriceUsd: +(p * 0.9).toPrecision(6)}); segna(7, 'spostamento dello stop', 'ok', 'stop alzato a ' + u.prezzo(p * 0.9) + ' in ' + (ora() - t7) + ' ms, senza ricreare l\'ordine'); }
      catch (e) { segna(7, 'spostamento dello stop', 'errore', e.message); }
      // 8 errori voluti (nessun rischio)
      await errAtteso('8a', 'errore voluto: obiettivo sotto lo stop', () => T.modifica(oco.id, {orderType: 'oco', tpPriceUsd: +(p * 0.85).toPrecision(6), slPriceUsd: +(p * 0.9).toPrecision(6)}));
      await errAtteso('8b', 'errore voluto: trasformare in trailing', () => T.modifica(oco.id, {orderType: 'single', trailingBps: 300, slippageBps: 300}));
      await errAtteso('8c', 'errore voluto: deposito sotto i 10 $', () => T.deposito({inputMint: JUP, outputMint: BS.reale.USDC, userAddress: wallet.pubkey, amount: String(Math.round(5 / p * 1e6)), orderType: 'price', orderSubType: 'oco'}));
      fermo();
      // 9 app «spenta»: nessuna chiamata per 2 minuti, poi l'ordine deve essere ancora attivo su Jupiter
      segna('…', 'app «spenta» per ' + Math.round(attesaSpento / 60e3) + ' minuti', 'info', 'attendo senza controllare…');
      await dorme(attesaSpento); fermo();
      const ap9 = await trova(oco.id);
      segna(9, 'ordine ancora attivo senza l\'app', ap9 && ap9.orderState === 'open' ? 'ok' : 'errore', ap9 ? 'stato ' + ap9.orderState + ' (' + (ap9.rawState || '') + ')' : 'ordine non trovato tra gli attivi');
      // 13 vendita con protezione attiva (quello che farà il bot): annullo + ritiro → JUP di nuovo nel wallet
      try { const t13 = ora(); await annulla(oco.id);
        const back = await attendi(async () => (await saldoJup()) >= BigInt(qRaw) * 99n / 100n, 90e3);
        segna(13, 'uscita con protezione attiva (annulla + ritira)', back ? 'ok' : 'avviso', back ? 'JUP tornati nel wallet in ' + Math.round((ora() - t13) / 1000) + ' s: il bot potrà poi vendere' : 'ritiro firmato ma i JUP non risultano ancora nel wallet dopo 90 s'); }
      catch (e) { segna(13, 'uscita con protezione attiva (annulla + ritira)', 'errore', e.message); throw new Error('stop'); }
      await errAtteso('8d', 'errore voluto: annullare un ordine già annullato', () => T.annullaInizio(oco.id));
      fermo();
      // 10 + 11 trailing di Jupiter con scadenza breve: deve essere accettato, poi scadere e restituire i JUP da solo
      const qTr = (await saldoJup()).toString(); let tr = null; const t10 = ora();
      try { tr = await proteggi('single', qTr, {triggerCondition: 'below', trailingBps: 300, slippageBps: 300, expiresAt: ora() + scadenzaTrailing}); }
      catch (e) { segna(10, 'trailing automatico di Jupiter (3%)', 'errore', e.message); }
      if (tr) {
        const o10 = await attendi(async () => { const o = await trova(tr.id); return o && o.orderState === 'open' ? o : null; }, 90e3);
        segna(10, 'trailing automatico di Jupiter (3%)', o10 ? 'ok' : 'avviso', o10 ? 'accettato · soglia attuale ' + u.prezzo(o10.triggerPriceUsd || 0) + ' · massimo seguito ' + u.prezzo(o10.highWatermark || 0) : 'creato ma non risulta attivo');
        const fine = await attendi(async () => { const o = await trova(tr.id, 'past'); return o ? o : null; }, scadenzaTrailing + 240e3, 10000);
        const back = await attendi(async () => (await saldoJup()) > 0n, 120e3);
        if (fine) stato.ordini.delete(tr.id);
        segna(11, 'scadenza: i token tornano da soli', fine && fine.orderState === 'expired' && back ? 'ok' : fine && fine.orderState === 'filled' ? 'avviso' : 'errore',
          fine ? 'stato finale ' + fine.orderState + (fine.orderState === 'filled' ? ' (il trailing è scattato prima della scadenza: ha venduto)' : '') + ' · JUP nel wallet: ' + (back ? 'sì' : 'no') + ' · ' + Math.round((ora() - t10) / 1000) + ' s' : 'non è scaduto entro il tempo previsto');
      }
      fermo();
      // 12 esecuzione vera: obiettivo appena sotto il prezzo → deve vendere subito
      const qEx = await saldoJup();
      if (qEx > 0n) {
        p = await prezzo(); let ex = null; const t12 = ora();
        try { ex = await proteggi('oco', qEx.toString(), {tpPriceUsd: +(p * 0.995).toPrecision(6), slPriceUsd: +(p * 0.7).toPrecision(6), tpSlippageBps: 100, slSlippageBps: 300, expiresAt: ora() + 900e3}); }
        catch (e) { segna(12, 'esecuzione vera di un ordine Jupiter', 'errore', e.message); }
        if (ex) {
          const f = await attendi(async () => { const o = await trova(ex.id, 'past'); return o ? o : null; }, 300e3, 8000);
          if (f) stato.ordini.delete(ex.id);
          const fe = f ? (f.events || []).filter(e => e.type === 'fill') : [], out = f && (Number(f.outputAmount || fe.reduce((a, e) => a + Number(e.outputAmount || e.amount || 0), 0) || 0) / 1e6), valore = Number(qEx) / 1e6 * p;
          R.costi.esecuzione = f ? {stato: f.orderState, usdcRicevuti: out, valoreAlPrezzo: valore, costoPct: out ? Math.round((1 - out / valore) * 1e4) / 100 : null, secondi: Math.round((ora() - t12) / 1000)} : null;
          segna(12, 'esecuzione vera di un ordine Jupiter', f && f.orderState === 'filled' ? 'ok' : 'errore',
            f ? 'stato ' + f.orderState + (out ? ' · ricevuti ' + out.toFixed(4) + ' USDC per ' + valore.toFixed(4) + ' $ di JUP (costo ' + R.costi.esecuzione.costoPct + '%)' : '') + ' · ' + R.costi.esecuzione.secondi + ' s' : 'non eseguito entro 5 minuti');
        }
      } else segna(12, 'esecuzione vera di un ordine Jupiter', 'info', 'saltata: i JUP erano già stati venduti dal trailing');
    } catch (e) {
      if (e.message !== 'stop') segna('!', e.fermato ? 'fermato da te' : 'errore imprevisto', e.fermato ? 'info' : 'errore', e.message);
    } finally {
      if (s0) {
        const f = await recupero(); if (f.length) segna('R', 'recupero', 'info', f.join(' · '));
        try { const s1 = await esecutore.saldi(); R.costi.fine = {usdc: s1.usdc, sol: s1.sol}; R.costi.totale = {usdc: Math.round((s0.usdc - s1.usdc) * 1e4) / 1e4, sol: Math.round((s0.sol - s1.sol) * 1e6) / 1e6};
          segna('$', 'costo totale del collaudo', 'info', (R.costi.totale.usdc).toFixed(4) + ' USDC + ' + R.costi.totale.sol.toFixed(6) + ' SOL (saldo iniziale meno finale, movimento del prezzo incluso)'); }
        catch (e) { segna('$', 'costo totale del collaudo', 'avviso', 'saldi finali non leggibili: ' + e.message); }
      }
      const N = k => passi.find(x => String(x.n) === String(k)), ok = k => N(k) && N(k).esito === 'ok';
      R.conclusione = !ok(6) ? 'NO: la protezione su Jupiter non si è attivata' : !ok(9) ? 'NO: l\'ordine non è rimasto attivo senza l\'app' : !ok(13) ? 'CON LIMITI: protezione attiva, ma l\'uscita del bot (annulla + ritira) non è affidabile'
        : ok(12) && ok(7) ? 'SÌ: protezione attiva anche senza l\'app, stop spostabile, uscita del bot ed esecuzione funzionano' + (ok(10) ? ' · anche il trailing di Jupiter' : ' · trailing di Jupiter da rivedere') : 'CON LIMITI: vedi i passaggi con ❌ o ⚠️';
      R.fine = ora(); try { avanzamento && avanzamento(R); } catch (e) { /* niente */ }
    }
    return R;
  }
  return {avvia, ferma: () => { stato.stop = true; }, R, trigger: T};
}
BS.collaudoTrigger = {creaTrigger, creaCollaudo, JUP, IMPORTO};
})(globalThis.BS = globalThis.BS || {});
