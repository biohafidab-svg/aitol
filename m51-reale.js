/* m51-reale.js — SOLDI VERI: RPC Solana, Jupiter Swap V2 (/order + /execute), CONTROLLO DELLA TRANSAZIONE prima della firma,
   esecutore reale con la stessa interfaccia del simulato (m50).
   Regole (dalle correzioni della revisione 1):
   - la firma (= id della transazione) si conosce PRIMA dell'invio e viene salvata con l'intento (rich.prima);
   - dopo l'invio NIENTE è «fallito definitivo»: errori, timeout, risposte strane = INCERTO;
   - «non eseguito» solo se la firma non esiste e il blockhash della transazione è SCADUTO (isBlockhashValid = false), oppure se
     la transazione è finita on-chain con errore;
   - prima di firmare: simulazione della transazione con lo stato di TUTTI i conti del wallet: esce solo la valuta prevista (≤ importo),
     il SOL solo per le commissioni (≤ tetto), nessun altro conto toccato, nessun cambio di proprietario o permesso a terzi → altrimenti NON firma. */
(function (BS) {
'use strict';
const u = BS.u;
const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', WSOL = 'So11111111111111111111111111111111111111112';
const TOKEN = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA', TOKEN22 = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb';
const GENESIS = '5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d';
// limiti scritti nel codice (come src/limiti.js di aioiii): valgono solo in REALE, non si superano da impostazioni
const LIMITI = Object.freeze({budgetMax: 1000, quotaOperazioneMax: 0.5, slippageMaxPct: 2, impattoMaxPct: 2, divergenzaMaxPct: 5, solCommissioniMax: 0.01});
const fetchG = (...a) => globalThis.fetch(...a);

// ---------- RPC ----------
function creaRpc({url, fetchFn = fetchG}) {
  let id = 1;
  async function chiama(metodo, params) {
    let ult;
    for (let t = 0; t < 2; t++) {
      try {
        const r = await fetchFn(url, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({jsonrpc: '2.0', id: id++, method: metodo, params}), signal: AbortSignal.timeout(15000)});
        if (!r.ok) throw new Error('RPC HTTP ' + r.status);
        const j = await r.json(); if (j.error) throw new Error('RPC: ' + (j.error.message || JSON.stringify(j.error)).slice(0, 120));
        return j.result;
      } catch (e) { ult = e; await u.dorme(400 * (t + 1)); }
    }
    throw ult;
  }
  const contiToken = async owner => {
    const L = [];
    for (const prog of [TOKEN, TOKEN22]) {
      const r = await chiama('getTokenAccountsByOwner', [owner, {programId: prog}, {encoding: 'jsonParsed', commitment: 'confirmed'}]);
      (r.value || []).forEach(a => { const i = a.account.data.parsed.info; L.push({conto: a.pubkey, mint: i.mint, raw: BigInt(i.tokenAmount.amount), dec: i.tokenAmount.decimals, owner: i.owner, delegate: i.delegate || null, prog}); });
    }
    return L;
  };
  return {
    url, chiama, contiToken,
    saldoSol: async owner => BigInt((await chiama('getBalance', [owner, {commitment: 'confirmed'}])).value),
    genesi: () => chiama('getGenesisHash', []),
    statoFirma: async sig => (await chiama('getSignatureStatuses', [[sig], {searchTransactionHistory: true}])).value[0],
    blockhashValido: async bh => (await chiama('isBlockhashValid', [bh, {commitment: 'processed'}])).value,
    simula: (b64, indirizzi) => chiama('simulateTransaction', [b64, {encoding: 'base64', sigVerify: false, replaceRecentBlockhash: false, commitment: 'processed', accounts: {encoding: 'jsonParsed', addresses: indirizzi}}]),
    transazione: sig => chiama('getTransaction', [sig, {encoding: 'jsonParsed', maxSupportedTransactionVersion: 0, commitment: 'confirmed'}]),
    infoConto: a => chiama('getAccountInfo', [a, {encoding: 'jsonParsed', commitment: 'confirmed'}])
  };
}

// ---------- transazione Solana (v0 o legacy): lettura minima ----------
function cu16(b, o) { let v = 0, s = 0; for (let k = 0; k < 3; k++) { const x = b[o + k]; if (x === undefined) throw new Error('transazione troncata'); v |= (x & 0x7f) << s; if (!(x & 0x80)) return [v, o + k + 1]; s += 7; } throw new Error('compact-u16 non valido'); }
function analizza(buf) {
  const [nSig, s0] = cu16(buf, 0), m0 = s0 + nSig * 64; if (nSig < 1 || m0 >= buf.length) throw new Error('transazione non valida');
  const msg = buf.subarray(m0); let p = 0, versione = 'legacy';
  if (msg[0] & 0x80) { if ((msg[0] & 0x7f) !== 0) throw new Error('versione transazione non supportata'); versione = 0; p = 1; }
  const nReq = msg[p]; p += 3; const [nK, k0] = cu16(msg, p);
  if (nReq !== nSig || nReq > nK || k0 + nK * 32 + 32 > msg.length) throw new Error('transazione non valida (conti)');
  const chiavi = []; for (let i = 0; i < nK; i++) chiavi.push(u.b58enc(msg.subarray(k0 + i * 32, k0 + (i + 1) * 32)));
  const blockhash = u.b58enc(msg.subarray(k0 + nK * 32, k0 + nK * 32 + 32));
  return {nSig, s0, msg, chiavi, firmatari: chiavi.slice(0, nReq), blockhash, versione};
}
async function firma(b64, wallet) {
  const buf = u.b64dec(b64), t = analizza(buf), idx = t.firmatari.indexOf(wallet.pubkey);
  if (idx < 0) throw new Error('il wallet del bot non è tra i firmatari: non firmo');
  const sig = await wallet.firma(t.msg); if (!(sig && sig.length === 64)) throw new Error('firma non riuscita');
  buf.set(sig, t.s0 + idx * 64);
  return {b64: u.b64enc(buf), firma: u.b58enc(sig), blockhash: t.blockhash, pagatore: t.firmatari[0]};
}

// ---------- CONTROLLO PRIMA DI FIRMARE ----------
// atteso = {inMint, outMint, maxInRaw (BigInt), solMaxLamports (BigInt)}
async function controlla({rpc, wallet, b64, atteso}) {
  const motivi = [], conti = await rpc.contiToken(wallet.pubkey), solPre = await rpc.saldoSol(wallet.pubkey);
  const indirizzi = [wallet.pubkey].concat(conti.map(c => c.conto));
  const sim = await rpc.simula(b64, indirizzi), v = sim && sim.value;
  if (!v) return {ok: false, motivi: ['simulazione non disponibile'], dettaglio: null};
  if (v.err) return {ok: false, motivi: ['la simulazione fallisce: ' + JSON.stringify(v.err).slice(0, 100)], dettaglio: null};
  const post = v.accounts || [];
  const dett = {esce: 0n, entra: 0n, sol: 0n, mintEsce: atteso.inMint, mintEntra: atteso.outMint};
  // SOL nativo del wallet
  const ps = post[0], solPost = ps ? BigInt(ps.lamports) : solPre, dSol = solPost - solPre; dett.sol = dSol;
  let solConsentito = atteso.solMaxLamports; if (atteso.inMint === WSOL) solConsentito += atteso.maxInRaw;
  if (atteso.outMint !== WSOL && -dSol > solConsentito) motivi.push('esce troppo SOL: ' + (Number(-dSol) / 1e9).toFixed(6) + ' (max ' + (Number(solConsentito) / 1e9).toFixed(6) + ')');
  if (atteso.inMint === WSOL) dett.esce += -dSol > 0n ? -dSol : 0n; if (atteso.outMint === WSOL && dSol > 0n) dett.entra += dSol;
  // ogni conto token del wallet
  conti.forEach((c, i) => {
    const a = post[i + 1];
    if (!a) { if (c.raw > 0n && c.mint !== atteso.inMint) motivi.push('il conto ' + u.corto(c.conto) + ' (' + u.corto(c.mint) + ') verrebbe chiuso'); else if (c.mint === atteso.inMint) dett.esce += c.raw; return; }
    const inf = a.data && a.data.parsed && a.data.parsed.info; if (!inf) { motivi.push('conto ' + u.corto(c.conto) + ' non leggibile dopo la simulazione'); return; }
    if (inf.owner !== wallet.pubkey) motivi.push('cambio di proprietario del conto ' + u.corto(c.conto));
    if (inf.delegate && inf.delegate !== c.delegate) motivi.push('permesso a terzi sul conto ' + u.corto(c.conto));
    if (inf.closeAuthority && inf.closeAuthority !== wallet.pubkey) motivi.push('autorizzazione di chiusura data a terzi');
    const d = BigInt(inf.tokenAmount.amount) - c.raw;
    if (c.mint === atteso.inMint) { if (d < 0n) dett.esce += -d; }
    else if (c.mint === atteso.outMint) { if (d > 0n) dett.entra += d; }
    else if (d < 0n) motivi.push('esce una crypto non prevista (' + u.corto(c.mint) + ')');
  });
  if (dett.esce > atteso.maxInRaw) motivi.push('esce più del previsto: ' + dett.esce + ' > ' + atteso.maxInRaw);
  return {ok: !motivi.length, motivi, dettaglio: dett};
}

// ---------- Jupiter Swap V2 ----------
function creaJupiter({chiave, fetchFn = fetchG, base = 'https://api.jup.ag/swap/v2'}) {
  const H = () => Object.assign({'Content-Type': 'application/json'}, chiave() ? {'x-api-key': chiave()} : {});
  async function ordine(p) {
    const q = new URLSearchParams({inputMint: p.inMint, outputMint: p.outMint, amount: String(p.amountRaw)}); if (p.taker) q.set('taker', p.taker);
    let r, j; try { r = await fetchFn(base + '/order?' + q, {headers: H(), signal: AbortSignal.timeout(15000)}); j = await r.json(); } catch (e) { return {ok: false, errore: 'Jupiter non raggiungibile: ' + e.message}; }
    if (!r.ok) return {ok: false, errore: 'Jupiter HTTP ' + r.status + (j && j.error ? ': ' + String(j.error).slice(0, 100) : '')};
    const inRaw = BigInt(j.inAmount || 0), outRaw = BigInt(j.outAmount || 0);
    if (!(inRaw > 0n && outRaw > 0n)) return {ok: false, errore: 'nessuna rotta' + (j.error ? ' (' + String(j.error).slice(0, 80) + ')' : '')};
    let imp = typeof j.priceImpact === 'number' ? j.priceImpact : j.priceImpactPct != null ? Number(j.priceImpactPct) * 100 : 0; if (!isFinite(imp)) imp = 0;
    if (p.taker && !j.transaction) return {ok: false, errore: 'transazione non costruita: ' + String(j.errorMessage || j.error || j.errorCode || '').slice(0, 100)};
    return {ok: true, inRaw, outRaw, slippagePct: (Number(j.slippageBps) || 0) / 100, impattoPct: Math.abs(imp), feeBps: Number(j.feeBps) || 0, prioSol: (Number(j.prioritizationFeeLamports) || 0) / 1e9, transaction: j.transaction || null, requestId: j.requestId || null, router: j.router || ''};
  }
  // /execute: un errore qui NON vuol dire «non eseguito» (la transazione firmata potrebbe essere già in rete) → incerto
  async function esegui(b64, requestId) {
    for (let t = 0; t < 3; t++) {
      try {
        const r = await fetchFn(base + '/execute', {method: 'POST', headers: H(), body: JSON.stringify({signedTransaction: b64, requestId}), signal: AbortSignal.timeout(45000)});
        if (r.status === 429 || r.status >= 500) { await u.dorme(1500 * (t + 1)); continue; }
        const j = await r.json().catch(() => null);
        if (j && j.status === 'Success') {
          const inS = String(j.totalInputAmount != null ? j.totalInputAmount : j.inputAmountResult || ''), outS = String(j.totalOutputAmount != null ? j.totalOutputAmount : j.outputAmountResult || '');
          return /^\d+$/.test(inS) && /^\d+$/.test(outS) && outS !== '0' ? {esito: 'ok', inRaw: BigInt(inS), outRaw: BigInt(outS)} : {esito: 'incerto', errore: 'Success senza importi'};
        }
        return {esito: 'incerto', errore: 'Jupiter: ' + String(j && (j.error || j.code) || 'risposta ' + r.status).slice(0, 120)};
      } catch (e) { if (t === 2) return {esito: 'incerto', errore: 'nessuna risposta: ' + e.message}; await u.dorme(1500 * (t + 1)); }
    }
    return {esito: 'incerto', errore: 'Jupiter occupato'};
  }
  return {ordine, esegui};
}

// ---------- importi effettivi letti dalla transazione confermata ----------
async function importiDaTransazione(rpc, sig, owner, inMint, outMint) {
  const tx = await rpc.transazione(sig); if (!tx || !tx.meta) return null;
  const somma = (arr, mint) => (arr || []).filter(b => b.owner === owner && b.mint === mint).reduce((a, b) => a + BigInt(b.uiTokenAmount.amount), 0n);
  const keys = tx.transaction.message.accountKeys.map(k => k.pubkey || k), i = keys.indexOf(owner);
  const dLam = i >= 0 ? BigInt(tx.meta.postBalances[i]) - BigInt(tx.meta.preBalances[i]) + (i === 0 ? BigInt(tx.meta.fee) : 0n) : 0n;
  const delta = m => m === WSOL ? dLam : somma(tx.meta.postTokenBalances, m) - somma(tx.meta.preTokenBalances, m);
  const dIn = -delta(inMint), dOut = delta(outMint);
  return dIn > 0n && dOut > 0n ? {inRaw: dIn, outRaw: dOut} : null;
}

// ---------- ESECUTORE REALE (stessa interfaccia del simulato) ----------
// opz: {rpc, jup, wallet (sbloccato), getCfg: () => ({riservaSol, slippageMaxPct, impattoMaxPct, divergenzaMaxPct, solCommissioniMax}), log}
function creaReale(o) {
  const {rpc, jup, wallet} = o, log = o.log || (() => {});
  const cfg = () => { const c = o.getCfg(); return {riservaSol: c.riservaSol, slip: Math.min(c.slippageMaxPct, LIMITI.slippageMaxPct), imp: Math.min(c.impattoMaxPct, LIMITI.impattoMaxPct), div: Math.min(c.divergenzaMaxPct, LIMITI.divergenzaMaxPct), solMax: Math.min(c.solCommissioniMax, LIMITI.solCommissioniMax)}; };
  const fillDa = (r, inRaw, outRaw) => r.lato === 'COMPRA'
    ? {costo: Number(inRaw) / 1e6, qty: Number(outRaw) / 10 ** r.dec, qtyRaw: outRaw.toString(), prezzo: (Number(inRaw) / 1e6) / (Number(outRaw) / 10 ** r.dec)}
    : {ricavo: Number(outRaw) / 1e6, qty: Number(inRaw) / 10 ** r.dec, prezzo: (Number(outRaw) / 1e6) / (Number(inRaw) / 10 ** r.dec)};
  return {
    reale: true, wallet,
    async saldi() { const [sol, conti] = await Promise.all([rpc.saldoSol(wallet.pubkey), rpc.contiToken(wallet.pubkey)]); return {sol: Number(sol) / 1e9, usdc: Number(conti.filter(c => c.mint === USDC).reduce((a, c) => a + c.raw, 0n)) / 1e6, conti}; },
    async preflight(importo) {
      try { const s = await this.saldi(), c = cfg(); if (s.sol < c.riservaSol) return 'SOL nel wallet (' + s.sol.toFixed(4) + ') sotto la riserva per le commissioni (' + c.riservaSol + ')'; if (s.usdc < importo) return 'USDC nel wallet insufficienti (' + s.usdc.toFixed(2) + ' < ' + importo + ')'; return null; }
      catch (e) { return 'saldi del wallet non leggibili: ' + e.message; }
    },
    async invia(r) {
      if (!r.mint || !u.MINT_RE.test(r.mint)) return {stato: 'fallito', errore: 'manca l\'indirizzo (mint) verificato: in reale si compra solo tramite indirizzo'};
      if (!Number.isInteger(r.dec)) return {stato: 'fallito', errore: 'decimali del token sconosciuti'};
      const c = cfg(), compra = r.lato === 'COMPRA', inMint = compra ? USDC : r.mint, outMint = compra ? r.mint : USDC;
      const amountRaw = compra ? BigInt(Math.floor(r.importo * 1e6)) : BigInt(r.qtyRaw || Math.floor(r.qty * 10 ** r.dec));
      if (!(amountRaw > 0n)) return {stato: 'fallito', errore: 'importo nullo'};
      const q = await jup.ordine({inMint, outMint, amountRaw, taker: wallet.pubkey});
      if (!q.ok) return {stato: 'fallito', errore: q.errore};                                              // niente è stato firmato né inviato
      if (q.slippagePct > c.slip) return {stato: 'fallito', errore: 'slippage ' + q.slippagePct + '% > max ' + c.slip + '%'};
      if (compra && q.impattoPct > c.imp) return {stato: 'fallito', errore: 'impatto sul prezzo ' + q.impattoPct.toFixed(2) + '% > max ' + c.imp + '%'};
      if (q.prioSol > c.solMax) return {stato: 'fallito', errore: 'commissione di priorità ' + q.prioSol + ' SOL > max ' + c.solMax};
      const pQ = compra ? (Number(q.inRaw) / 1e6) / (Number(q.outRaw) / 10 ** r.dec) : (Number(q.outRaw) / 1e6) / (Number(q.inRaw) / 10 ** r.dec), div = r.prezzoRif ? Math.abs(pQ / r.prezzoRif - 1) * 100 : 0;
      if (compra && div > c.div) return {stato: 'fallito', errore: 'prezzo Jupiter diverso dal riferimento del ' + div.toFixed(1) + '% (max ' + c.div + '%): token o pool sospetto'};
      if (!compra && div > 10) log('⚠️ vendita ' + (r.nome || '') + ': prezzo ottenuto ' + div.toFixed(1) + '% lontano dal riferimento (le uscite non si bloccano)');
      let ck; try { ck = await controlla({rpc, wallet, b64: q.transaction, atteso: {inMint, outMint, maxInRaw: amountRaw, solMaxLamports: BigInt(Math.round((c.solMax + 0.0025) * 1e9))}}); }   // +0,0025 SOL: affitto di un eventuale conto nuovo
      catch (e) { return {stato: 'fallito', errore: 'controllo della transazione non riuscito: ' + e.message}; }
      if (!ck.ok) return {stato: 'fallito', errore: '⛔ transazione RIFIUTATA, non firmata: ' + ck.motivi.join('; ')};
      let f; try { f = await firma(q.transaction, wallet); } catch (e) { return {stato: 'fallito', errore: e.message}; }
      if (r.prima) r.prima({firma: f.firma, blockhash: f.blockhash, inMint, outMint, dec: r.dec});                 // intento + firma su disco PRIMA dell'invio
      const ex = await jup.esegui(f.b64, q.requestId);
      if (ex.esito === 'ok') return {stato: 'confermato', firma: f.firma, fill: fillDa(r, ex.inRaw, ex.outRaw)};
      return {stato: 'incerto', firma: f.firma, errore: ex.errore};
    },
    async verifica(ord) {
      if (!ord.firma) return {stato: 'non_eseguito'};                                                         // mai firmato → mai inviato
      const st = await rpc.statoFirma(ord.firma);
      if (st && st.err) return {stato: 'non_eseguito'};
      if (st && (st.confirmationStatus === 'confirmed' || st.confirmationStatus === 'finalized')) {
        const im = await importiDaTransazione(rpc, ord.firma, wallet.pubkey, ord.inMint, ord.outMint);
        if (!im) return {stato: 'incerto'};
        return {stato: 'confermato', fill: fillDa({lato: ord.lato, dec: ord.dec}, im.inRaw, im.outRaw)};
      }
      if (st) return {stato: 'incerto'};
      if (!ord.blockhash) return {stato: 'incerto'};
      if (await rpc.blockhashValido(ord.blockhash)) return {stato: 'incerto'};                              // può ancora arrivare
      const st2 = await rpc.statoFirma(ord.firma);                                                            // ultimo controllo dopo la scadenza
      return st2 ? {stato: 'incerto'} : {stato: 'non_eseguito'};
    }
  };
}
BS.reale = {USDC, WSOL, TOKEN, TOKEN22, GENESIS, LIMITI, creaRpc, creaJupiter, analizza, firma, controlla, creaReale, importiDaTransazione};
})(globalThis.BS = globalThis.BS || {});
