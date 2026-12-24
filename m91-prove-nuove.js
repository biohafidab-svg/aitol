/* m91-prove-nuove.js — PROVE delle fasi 2-4: strategie iniettate, Lab severo, wallet, controllo transazione, esecutore reale,
   cancello del reale, semaforo anti-truffa, universi. Tutto con rete e blockchain FINTE: nessun soldo, nessuna richiesta vera. */
(function (BS) {
'use strict';
const H = 3600e3, u = BS.u, P = BS.prove.ELENCO;
const atteso = (cond, msg) => { if (!cond) throw new Error(msg); };
const MINT = 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN', ALTRO = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263', USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
const cripto = () => globalThis.crypto && crypto.subtle;
async function walletProva() { const seg = await BS.wallet.crea(), bl = await BS.wallet.cifra(seg, 'password-di-prova', 2000); return {seg, bl, w: await BS.wallet.sblocca(bl, 'password-di-prova')}; }
// transazione v0 finta: 1 firmatario (pagatore), 1 programma, blockhash
function txFinta(pagatore, blockhash = '11111111111111111111111111111111') {
  const k0 = u.b58dec(pagatore), prog = new Uint8Array(32).fill(7), bh = new Uint8Array(32); const b = u.b58dec(blockhash); bh.set(b, 32 - b.length);
  const msg = [0x80, 1, 0, 1, 2].concat(Array.from(k0), Array.from(prog), Array.from(bh), [0, 0]);
  return u.b64enc(new Uint8Array([1].concat(new Array(64).fill(0), msg)));
}
// RPC finto: conti del wallet prima / dopo la simulazione
function rpcFinto(o) {
  return {
    contiToken: async () => o.conti.map(c => Object.assign({prog: BS.reale.TOKEN, delegate: null, owner: o.owner, dec: 6}, c)),
    saldoSol: async () => BigInt(o.sol),
    simula: async () => ({value: o.err ? {err: o.err} : {err: null, accounts: [{lamports: o.solDopo}].concat(o.dopo.map(d => d === null ? null : {data: {parsed: {info: Object.assign({owner: o.owner, tokenAmount: {amount: String(d.raw)}}, d.extra || {})}}}))}}),
    statoFirma: async () => o.stato === undefined ? null : o.stato,
    blockhashValido: async () => !!o.bhValido,
    transazione: async () => o.tx || null
  };
}

P.push(
  {nome: 'Strategie iniettate: solo regole JSON, codice e valori assurdi rifiutati', async fn() {
    const V = BS.iniettate.valida, cattivi = ['alert(1)', '{"id":"x","nome":"a","entra":[]}', '{"id":"ok_1","nome":"a","entra":[{"a":"eval","op":">","b":1}]}',
      '{"id":"ok_1","nome":"a","entra":[{"a":"rsi","op":"==","b":1}]}', '{"id":"ok_1","nome":"a","entra":[{"a":"rsi","op":">","b":"x"}],"parametri":{"slK":99}}', 'x'.repeat(30000)];
    cattivi.forEach((t, i) => atteso(!V(t).ok, 'testo cattivo #' + (i + 1) + ' accettato'));
    const buono = V('{"id":"rsi_b","nome":"RSI basso","entra":[{"a":"rsi","op":"<","b":40},{"a":"close","op":">","b":{"ind":"ll","n":10}}],"esci":[{"a":"rsi","op":">","b":65}],"parametri":{"slK":1.2}}');
    atteso(buono.ok, 'testo buono rifiutato: ' + buono.errori.join(';'));
    return cattivi.length + ' testi cattivi rifiutati, 1 buono accettato';
  }},
  {nome: 'Strategia iniettata: niente dati dal futuro (serie intera contro serie tagliata)', async fn() {
    const v = BS.iniettate.valida('{"id":"prova_lf","nome":"prova","entra":[{"a":"close","op":">","b":{"ind":"hh","n":15}},{"a":"rsi","op":"<","b":80}],"esci":[{"a":"close","op":"<","b":"ema20"}]}');
    BS.strategie.registra(BS.iniettate.compila(v.s));
    const c = BS.prove.serie(700, 31), A0 = BS.ind.analyze(c), Pm = BS.strategie.parametri('u_prova_lf');
    let diff = 0, n = 0;
    for (let i = 250; i < 700; i += 7) {
      const t = c.slice(0, i + 1), At = BS.ind.analyze(t);
      const a = BS.strategie.segnale('u_prova_lf', BS.strategie.vista(A0, c, i), Pm), b = BS.strategie.segnale('u_prova_lf', BS.strategie.vista(At, t, i), Pm);
      if (!!a !== !!b) diff++; if (a) n++;
    }
    BS.strategie.rimuovi('u_prova_lf');
    atteso(diff === 0, diff + ' differenze tra serie intera e tagliata');
    return '0 differenze · ' + n + ' segnali controllati';
  }},
  {nome: 'Lab severo: 2000 strategie CASUALI (senza vantaggio) → quasi mai «candidata», mai «confermata»', async fn() {
    const r = u.rng(99), gauss = () => { let s = 0; for (let k = 0; k < 12; k++) s += r(); return s - 6; };
    let cand = 0, conf = 0; const m = 50;
    for (let i = 0; i < 2000; i++) {
      const st = Array.from({length: 40}, () => gauss() * 2 + 0.2), ve = Array.from({length: 20}, () => gauss() * 2);   // studio leggermente positivo per caso, verifica senza vantaggio
      const g = BS.lab.giudica(st, ve, m);
      if (g.label === 'candidata') {
        cand++;
        const S = {diario: Array.from({length: 20}, (_, k) => ({s: 'x', tf: '1h', sym: 'A', pnlPct: gauss() * 2, t: 10 + k}))};
        if (BS.lab.dalVivo(S, {strat: 'x', tf: '1h', sym: 'A', base: 'candidata', tCand: 1}).label === 'confermata') conf++;
      }
    }
    atteso(cand / 2000 < 0.01, 'troppe candidate per caso: ' + cand);
    atteso(conf === 0 || conf / 2000 < 0.002, 'confermate per caso: ' + conf);
    // e una strategia con vantaggio VERO passa
    const buona = BS.lab.giudica(Array.from({length: 60}, () => gauss() + 1.2), Array.from({length: 40}, () => gauss() + 1.2), m);
    atteso(buona.label === 'candidata', 'strategia con vantaggio vero non riconosciuta (' + buona.label + ')');
    return 'candidate per caso ' + cand + '/2000 (' + (cand / 20).toFixed(2) + '%) · confermate ' + conf + ' · vantaggio vero riconosciuto';
  }},
  {nome: 'Diario: ogni vendita chiusa finisce nel diario e alimenta il giudizio dal vivo', async fn() {
    const S = BS.stato.nuovoStato(0), ctx = BS.creaCtx({S, fonte: {ora: () => 5000}});
    const b = BS.config.nuovoBot({acceso: true}); b.id = 1; S.bots.push(b);
    const pos = {id: 9, sym: 'SOLUSDT', nome: 'SOL', tf: '1h', strategia: 'trend', costo: 10, qty: 1};
    b.posizioni.push(pos); BS.ordini.chiudiPosizione(ctx, b, pos, {ricavo: 11, prezzo: 11}, 'prova');
    atteso(S.diario.length === 1 && Math.abs(S.diario[0].pnlPct - 10) < 1e-6 && S.diario[0].s === 'trend', 'diario non registrato');
    return '1 operazione registrata (+10%)';
  }},
  {nome: 'Wallet: crea, cifra, sblocca, firma; password sbagliata rifiutata; chiave importabile (Phantom)', async fn() {
    if (!cripto()) return 'saltata: crittografia non disponibile';
    const {seg, bl, w} = await walletProva();
    atteso(!JSON.stringify(bl).includes(u.b58enc(seg)), 'la chiave in chiaro è nel blocco salvato');
    let errato = false; try { await BS.wallet.sblocca(bl, 'sbagliata!!'); } catch (e) { errato = /password/.test(e.message); }
    atteso(errato, 'password sbagliata non rifiutata');
    const msg = new TextEncoder().encode('messaggio'), sig = await w.firma(msg);
    const pub = await crypto.subtle.importKey('raw', u.b58dec(w.pubkey), {name: 'Ed25519'}, false, ['verify']);
    atteso(await crypto.subtle.verify({name: 'Ed25519'}, pub, sig, msg), 'firma non valida');
    const testo = await BS.wallet.chiaveBackup(bl, 'password-di-prova'), letto = await BS.wallet.leggi(testo);
    atteso(u.hex(letto) === u.hex(seg), 'backup e reimportazione diversi');
    const rotto = seg.slice(); rotto[40] ^= 1; let inc = false; try { await BS.wallet.leggi(u.b58enc(rotto)); } catch (e) { inc = true; }
    atteso(inc, 'chiave incoerente accettata');
    atteso(JSON.stringify(w).indexOf(u.b58enc(seg)) < 0, 'la chiave esce dall\'oggetto sbloccato');
    return 'wallet ' + w.corto + ' · firma verificata · backup reimportato uguale';
  }},
  {nome: 'Firma: il wallet firma solo transazioni in cui è firmatario; la firma va al posto giusto', async fn() {
    if (!cripto()) return 'saltata: crittografia non disponibile';
    const {w} = await walletProva(), f = await BS.reale.firma(txFinta(w.pubkey), w), t = BS.reale.analizza(u.b64dec(f.b64));
    const pub = await crypto.subtle.importKey('raw', u.b58dec(w.pubkey), {name: 'Ed25519'}, false, ['verify']);
    atteso(await crypto.subtle.verify({name: 'Ed25519'}, pub, u.b64dec(f.b64).subarray(1, 65), t.msg), 'firma nella transazione non valida');
    let rif = false; try { await BS.reale.firma(txFinta(USDC), w); } catch (e) { rif = /firmatari/.test(e.message); }
    atteso(rif, 'ha firmato una transazione di un altro');
    return 'firma corretta · transazione altrui rifiutata';
  }},
  {nome: 'Controllo transazione prima della firma: 7 trappole fermate, lo scambio giusto passa', async fn() {
    const W = 'Wa11et1111111111111111111111111111111111111', w = {pubkey: W};
    const base = {owner: W, sol: 1e9, solDopo: 1e9 - 5000, conti: [{conto: 'C1', mint: USDC, raw: 100000000n}, {conto: 'C2', mint: MINT, raw: 0n}, {conto: 'C3', mint: ALTRO, raw: 5000n}]};
    const att = {inMint: USDC, outMint: MINT, maxInRaw: 10000000n, solMaxLamports: 5000000n};
    const prova = o => BS.reale.controlla({rpc: rpcFinto(Object.assign({}, base, o)), wallet: w, b64: '', atteso: att});
    const ok = await prova({dopo: [{raw: 90000000}, {raw: 123}, {raw: 5000}]}); atteso(ok.ok, 'scambio giusto rifiutato: ' + ok.motivi.join(';'));
    const casi = {
      'esce di più': {dopo: [{raw: 80000000}, {raw: 123}, {raw: 5000}]},
      'esce un\'altra crypto': {dopo: [{raw: 90000000}, {raw: 123}, {raw: 0}]},
      'cambio proprietario': {dopo: [{raw: 90000000}, {raw: 123, extra: {owner: 'Ladr0'}}, {raw: 5000}]},
      'permesso a terzi': {dopo: [{raw: 90000000}, {raw: 123}, {raw: 5000, extra: {delegate: 'Ladr0'}}]},
      'troppo SOL': {solDopo: 1e9 - 9e7, dopo: [{raw: 90000000}, {raw: 123}, {raw: 5000}]},
      'conto chiuso': {dopo: [{raw: 90000000}, {raw: 123}, null]},
      'simulazione fallita': {err: {InstructionError: [0, 'x']}, dopo: []}
    };
    for (const k in casi) { const r = await prova(casi[k]); atteso(!r.ok, 'trappola non fermata: ' + k); }
    return Object.keys(casi).length + ' trappole fermate · scambio corretto approvato';
  }},
  {nome: 'Esecutore reale: firma salvata PRIMA dell\'invio; errori dopo l\'invio = INCERTO; niente firma se il controllo fallisce', async fn() {
    if (!cripto()) return 'saltata: crittografia non disponibile';
    const {w} = await walletProva(), ev = [];
    const rpc = Object.assign(rpcFinto({owner: w.pubkey, sol: 1e9, solDopo: 1e9 - 5000, conti: [{conto: 'C1', mint: USDC, raw: 100000000n}], dopo: [{raw: 90000000}]}), {});
    const jupF = esito => ({ordine: async p => ({ok: true, inRaw: p.amountRaw, outRaw: 1000000n, slippagePct: 0.5, impattoPct: 0.1, prioSol: 0.0001, transaction: txFinta(w.pubkey), requestId: 'r'}),
      esegui: async () => { ev.push('esegui'); if (esito === 'boom') throw new Error('rete'); return esito; }});
    const cfg = () => ({riservaSol: 0.01, slippageMaxPct: 1, impattoMaxPct: 1, divergenzaMaxPct: 3, solCommissioniMax: 0.005});
    const rich = {lato: 'COMPRA', sym: 'JUPUSDT', importo: 10, prezzoRif: 10, mint: MINT, dec: 6, prima: i => ev.push('prima:' + !!i.firma)};
    let ex = BS.reale.creaReale({rpc, jup: jupF({esito: 'ok', inRaw: 10000000n, outRaw: 1000000n}), wallet: w, getCfg: cfg});
    let r = await ex.invia(rich); atteso(r.stato === 'confermato' && Math.abs(r.fill.prezzo - 10) < 1e-9 && ev.join() === 'prima:true,esegui', 'percorso OK sbagliato: ' + JSON.stringify(r) + ' ' + ev.join());
    ev.length = 0; ex = BS.reale.creaReale({rpc, jup: jupF({esito: 'incerto', errore: 'timeout'}), wallet: w, getCfg: cfg});
    r = await ex.invia(rich); atteso(r.stato === 'incerto' && r.firma, 'errore dopo l\'invio non è incerto');
    // divergenza: Jupiter dà 10 $/token, riferimento 5 $ → rifiutato senza firmare
    ev.length = 0; r = await ex.invia(Object.assign({}, rich, {prezzoRif: 5})); atteso(r.stato === 'fallito' && !ev.length, 'prezzo divergente non fermato');
    // controllo transazione fallito → niente firma, niente invio
    const rpc2 = rpcFinto({owner: w.pubkey, sol: 1e9, solDopo: 1e9 - 5000, conti: [{conto: 'C1', mint: USDC, raw: 100000000n}], dopo: [{raw: 50000000}]});
    ev.length = 0; r = await BS.reale.creaReale({rpc: rpc2, jup: jupF({esito: 'ok'}), wallet: w, getCfg: cfg}).invia(rich);
    atteso(r.stato === 'fallito' && /RIFIUTATA/.test(r.errore) && !ev.length, 'transazione sospetta firmata o inviata');
    r = await ex.invia(Object.assign({}, rich, {mint: null})); atteso(r.stato === 'fallito' && /mint/.test(r.errore), 'acquisto senza mint accettato');
    return 'ordine giusto confermato · errore dopo l\'invio = incerto · 3 casi fermati prima della firma';
  }},
  {nome: 'Verifica di un ordine reale incerto: «non eseguito» solo dopo la scadenza del blockhash', async fn() {
    const w = {pubkey: 'Wa11et1111111111111111111111111111111111111'};
    const v = async o => BS.reale.creaReale({rpc: rpcFinto(Object.assign({owner: w.pubkey, sol: 0, conti: []}, o)), jup: {}, wallet: w, getCfg: () => ({})}).verifica({firma: 'F1', blockhash: 'B', lato: 'COMPRA', dec: 6, inMint: USDC, outMint: MINT});
    atteso((await v({bhValido: true})).stato === 'incerto', 'firma non trovata con blockhash valido ≠ incerto');
    atteso((await v({bhValido: false})).stato === 'non_eseguito', 'blockhash scaduto e firma assente ≠ non eseguito');
    atteso((await v({stato: {err: {x: 1}}})).stato === 'non_eseguito', 'transazione fallita on-chain ≠ non eseguito');
    atteso((await v({stato: {confirmationStatus: 'processed'}})).stato === 'incerto', 'processed ≠ incerto');
    const tx = {meta: {fee: 5000, preBalances: [1e9], postBalances: [1e9 - 5000], preTokenBalances: [{owner: w.pubkey, mint: USDC, uiTokenAmount: {amount: '100000000'}}], postTokenBalances: [{owner: w.pubkey, mint: USDC, uiTokenAmount: {amount: '90000000'}}, {owner: w.pubkey, mint: MINT, uiTokenAmount: {amount: '2000000'}}]},
      transaction: {message: {accountKeys: [{pubkey: w.pubkey}]}}};
    const c = await v({stato: {confirmationStatus: 'confirmed'}, tx});
    atteso(c.stato === 'confermato' && Math.abs(c.fill.prezzo - 5) < 1e-9 && Math.abs(c.fill.qty - 2) < 1e-9, 'importi della transazione confermata sbagliati');
    return '5 casi corretti · importi letti dalla blockchain';
  }},
  {nome: 'Cancello del REALE: chiuso senza strategia confermata (uscite continuano), aperto con sblocco manuale; tetto 50% per operazione', async fn() {
    const c = BS.prove.serie(300, 7), last = c[c.length - 1], prezzi = {JUPUSDT: last.c};
    const S = BS.stato.nuovoStato(0), inv = [], F = {ora: () => last.ct + 5000, candele: async () => c.filter(k => k.ct < last.ct + 5000), prezzi: async () => prezzi, btc24h: async () => 0};
    const fake = {reale: true, invia: async r => { inv.push(r); return {stato: 'confermato', firma: 'F', fill: r.lato === 'COMPRA' ? {prezzo: r.prezzoRif, qty: r.importo / r.prezzoRif, costo: r.importo} : {prezzo: r.prezzoRif, qty: r.qty, ricavo: r.qty * r.prezzoRif}}; }, verifica: async () => ({stato: 'incerto'})};
    const ctx = BS.creaCtx({S, fonte: F, esecutori: {reale: fake}});
    const b = BS.config.nuovoBot({acceso: true, universo: 'mia'}); b.id = 1; b.modo = 'reale'; b.soldi.budget = 30; b.soldi.importo = 25; b.uscite.regola = false;
    b.universo.lista = [{sym: 'JUPUSDT', nome: 'JUP', mint: MINT, dec: 6}]; S.bots.push(b);
    BS.strategie.registra({id: 'sempre', nome: 's', ordineConsigliato: 'mercato', parametri: {}, segnale: A => ({score: 1, livelli: {tipo: 'atr', slK: 1, tpK: 2}, chase: 9, motivo: 'prova'})}); b.strategia = 'sempre';
    b.posizioni.push({id: 50, sym: 'SOLUSDT', nome: 'SOL', mint: 'So11111111111111111111111111111111111111112', dec: 9, tf: '1h', strategia: 'sempre', qty: 1, entry: 100, costo: 100, t: 0, lastCandleT: last.t, stop: 1e9, stop0: 1, obiettivo: 2e9, high: 100, candele: 0, ultimo: 100, vendiOra: true});
    prezzi.SOLUSDT = 100;
    await BS.motore.giro(ctx);
    atteso(inv.length === 1 && inv[0].lato === 'VENDI', 'col reale chiuso: attesa solo la vendita (uscite mai bloccate), invii: ' + inv.map(x => x.lato).join());
    atteso(/reale chiuso/.test(b.blocco), 'motivo del blocco assente');
    S.impostazioni.reale.sbloccoManuale = true; b.ultimaCandela = {};
    await BS.motore.giro(ctx);
    const acq = inv.filter(x => x.lato === 'COMPRA');
    BS.strategie.rimuovi('sempre');
    atteso(acq.length === 1 && acq[0].importo <= 15 + 1e-9 && acq[0].mint === MINT, 'acquisto reale sbagliato: ' + JSON.stringify(acq.map(x => [x.importo, x.mint])));
    atteso(BS.config.controllaBot(b).some(e => /50%/.test(e)), 'controllo impostazioni: tetto 50% non segnalato');
    return 'chiuso: solo uscite · sbloccato: acquisto di ' + u.usd(acq[0].importo) + ' (tetto 50% di 30 $) tramite mint';
  }},
  {nome: 'Semaforo anti-truffa: fotocopie, autorità attive, trappole e Token-2022 pericolosi = 🔴', async fn() {
    const ora = 1e12, base = {mint: MINT, simbolo: 'JUP', nome: 'Jupiter', dec: 6, liquidita: 5e6, vol24: 1e6, verificato: true, prog: BS.reale.TOKEN, nato: ora - 400 * 864e5, sus: false,
      audit: {mintAuthorityDisabled: true, freezeAuthorityDisabled: true, topHoldersPercentage: 20, devBalancePercentage: 0}};
    const V = (o, ex) => BS.antitruffa.valuta(Object.assign({}, base, o, {audit: Object.assign({}, base.audit, o && o.audit)}), ex || {giro: {ok: true, perditaPct: 0.5}}, ora).livello;
    atteso(V({}) === 'verde', 'token pulito non verde: ' + V({}));
    const rossi = {fotocopia: V({mint: ALTRO, verificato: false}), conio: V({verificato: false, audit: {mintAuthorityDisabled: false}}), congelamento: V({verificato: false, audit: {freezeAuthorityDisabled: false}}),
      trappola: V({}, {giro: {ok: false, errore: 'nessuna rotta'}}), tassa: V({}, {giro: {ok: true, perditaPct: 25}}), t22: V({prog: BS.reale.TOKEN22}, {estensioni: [{extension: 'permanentDelegate'}], giro: {ok: true, perditaPct: 1}}),
      liquidita: V({liquidita: 5000}), holder: V({audit: {topHoldersPercentage: 80}}), sospetto: V({sus: true})};
    Object.keys(rossi).forEach(k => atteso(rossi[k] === 'rosso', k + ': atteso rosso, trovato ' + rossi[k]));
    atteso(V({}, {}) === 'giallo', 'senza prova andata/ritorno deve essere giallo');
    atteso(V({prog: BS.reale.TOKEN22}, {estensioni: null, giro: {ok: true, perditaPct: 1}}) === 'giallo', 'Token-2022 non controllabile deve essere giallo');
    return Object.keys(rossi).length + ' casi rossi · 2 gialli «non determinabile» · 1 verde';
  }},
  {nome: 'Universi: crypto solo-Solana comprate solo con semaforo controllato e non rosso; nuove nate in reale solo con sblocco', async fn() {
    const S = BS.stato.nuovoStato(0), b = BS.config.nuovoBot({universo: 'nate'}); b.modo = 'sim';
    const it = {sym: 'sol:' + MINT, nome: 'JUP', mint: MINT, dec: 6};
    atteso(BS.universi.vietato(S, b, it), 'senza semaforo doveva essere vietato');
    S.semafori[MINT] = {livello: 'rosso', t: 1}; atteso(/🔴/.test(BS.universi.vietato(S, b, it)), 'rosso non bloccato');
    S.semafori[MINT] = {livello: 'giallo', t: 1}; atteso(!BS.universi.vietato(S, b, it), 'giallo in simulazione bloccato');
    b.modo = 'reale'; atteso(/sblocco/.test(BS.universi.vietato(S, b, it)), 'nuove nate in reale senza sblocco permesse');
    S.impostazioni.nateReale = true; atteso(!BS.universi.vietato(S, b, it), 'nuove nate sbloccate ancora vietate');
    atteso(/mint/.test(BS.universi.vietato(S, b, {sym: 'BTCUSDT', nome: 'BTC'})), 'reale senza mint permesso');
    const ora = 1e12, L = [{mint: 'a', simbolo: 'AAA', verificato: true, liquidita: 1e6, nato: ora - 30 * 864e5}, {mint: 'b', simbolo: 'BBB', verificato: false, liquidita: 1e6, nato: ora - 30 * 864e5},
      {mint: 'c', simbolo: 'USDT', verificato: true, liquidita: 1e9, nato: ora - 900 * 864e5}, {mint: 'd', simbolo: 'DDD', verificato: true, liquidita: 1e6, nato: ora - 2 * 864e5}];
    const f = BS.universi.filtraAuto(L, ora).map(x => x.mint).join();
    atteso(f === 'a', 'filtro automatico sbagliato: ' + f);
    const sc = BS.universi.scegli([{mint: 'x', simbolo: 'WIF', verificato: false, liquidita: 9e9}, {mint: 'y', simbolo: 'WIF', verificato: true, liquidita: 1e6}, {mint: 'z', simbolo: 'WIF', verificato: true, liquidita: 5e6}], 'wif');
    atteso(sc && sc.mint === 'z', 'scelta per simbolo sbagliata (doveva essere verificato e più liquido)');
    return '6 regole di acquisto · filtro automatico · scelta per nome → indirizzo verificato';
  }},
  {nome: 'Notifiche del telefono: solo operazioni e avvisi importanti, rispettando la scelta (spente / solo reale / tutte)', async fn() {
    const N = BS.nativo.daNotificare, re = {modo: 'reale'}, si = {modo: 'sim'};
    const casi = [[N('🟢 comprato JUP', 'compra', re, 'reale'), true], [N('🟢 comprato JUP', 'compra', si, 'reale'), false], [N('🟢 comprato JUP', 'compra', si, 'tutte'), true],
      [N('✅ venduto', 'vinta', re, 'off'), false], [N('⏳ esito in verifica', 'avviso', re, 'reale'), true], [N('⏭ segnale saltato', 'avviso', re, 'reale'), false],
      [N('📥 deposito ricevuto', 'info', null, 'reale'), false], [N('📥 deposito ricevuto', 'avviso', null, 'reale'), true], [N('ℹ️ lista aggiornata', 'info', null, 'tutte'), false]];
    casi.forEach(([v, att], i) => atteso(v === att, 'caso ' + (i + 1) + ': atteso ' + att));
    atteso(!BS.nativo.presente(), 'fuori dall\'APK la parte Android deve risultare assente');
    return casi.length + ' casi corretti';
  }},
  {nome: 'Aggiornamenti: il numero della versione pubblicata si legge bene e solo nel formato atteso', async fn() {
    const N = BS.nativo.numeroTag; const c = [[N('v2.2.57'), 57], [N('v2.3.120'), 120], [N('2.2.57'), 0], [N('v2.2.57-beta'), 0], [N(''), 0], [N(null), 0]];
    c.forEach(([v, a], i) => atteso(v === a, 'caso ' + (i + 1) + ': ' + v + ' invece di ' + a));
    return c.length + ' casi corretti';
  }},
  {nome: 'Sblocco dal Keystore: stesso wallet della password; un segreto di un altro wallet viene rifiutato', async fn() {
    if (!cripto()) return 'saltata: crittografia non disponibile';
    const {seg, bl} = await walletProva(), w = await BS.wallet.daSegreto(seg.slice(), bl.pub);
    atteso(w.pubkey === bl.pub, 'wallet diverso');
    const altro = await BS.wallet.crea(); let rif = false; try { await BS.wallet.daSegreto(altro, bl.pub); } catch (e) { rif = /altro wallet/.test(e.message); }
    atteso(rif, 'segreto di un altro wallet accettato');
    const s2 = seg.slice(); await BS.wallet.daSegreto(s2, bl.pub); atteso(s2.every(x => x === 0), 'il segreto non viene azzerato dopo l\'uso');
    return 'wallet ' + w.corto + ' · altro wallet rifiutato · segreto azzerato';
  }},
  {nome: 'Lab, controllo POSITIVO e NEGATIVO con tutta la catena: vantaggio vero → lo trova; prezzo casuale → non trova niente', async fn() {
    const H1 = 3600e3, gen = (n, der, seme) => { const r = u.rng(seme), g = () => { let s = 0; for (let k = 0; k < 12; k++) s += r(); return s - 6; }; let p = 100; const c = [];
      for (let i = 0; i < n; i++) { const o = p; p = p * Math.exp(der + 0.012 * g()); const hh = Math.max(o, p) * (1 + Math.abs(g()) * 0.005), ll = Math.min(o, p) * (1 - Math.abs(g()) * 0.005); c.push({t: 1.6e12 + i * H1, o, h: hh, l: ll, c: p, v: 1000 * (1 + r()), ct: 1.6e12 + (i + 1) * H1 - 1}); } return c; };
    const prova = async der => {
      const S = BS.stato.nuovoStato(0), id = 'P' + Math.random().toString(36).slice(2, 7), sims = [0, 1, 2, 3].map(i => id + i + 'USDT'), D = {};
      sims.forEach((s, i) => { D[s] = gen(3000, der, 500 + i * 13 + Math.round(der * 1e5)); });
      await BS.lab.esegui({S, fonte: {storia: async s => D[s]}, strategie: ['trend', 'rimbalzo'], simboli: sims, tfs: ['1h'], ora: () => 1.7e12});
      return S.lab;
    };
    const pos = await prova(0.003), neg = await prova(0);
    atteso(pos.righe.some(r => r.label === 'candidata'), 'con un vantaggio forte nei dati il Lab NON ha trovato niente: catena rotta (' + pos.righe.map(r => r.strat + ' t=' + (r.tV || 0).toFixed(1)).join(', ') + ')');
    atteso(!neg.righe.some(r => r.label === 'candidata'), 'su prezzo casuale il Lab ha trovato una candidata: troppo permissivo');
    return 'vantaggio vero: ' + pos.righe.filter(r => r.label === 'candidata').map(r => r.strat + ' t=' + r.tV.toFixed(1)).join(', ') + ' · casuale: nessuna candidata';
  }},
  {nome: 'Storia lunga per il Lab: scarica davvero tutte le pagine (Binance 5000 candele, GeckoTerminal 3000) e non si ferma alla prima', async fn() {
    const H1 = 3600e3, NOW = 1.75e12, base = Math.floor(NOW / H1) * H1;
    const fb = async url => { const q = new URL(url);
      if (q.pathname.endsWith('/time')) return {ok: true, status: 200, json: async () => ({serverTime: NOW})};
      const lim = +q.searchParams.get('limit'), end = q.searchParams.get('endTime'), last = end ? Math.floor(+end / H1) * H1 : base, out = [];
      for (let i = lim - 1; i >= 0; i--) { const t = last - i * H1; out.push([t, '1', '1.01', '0.99', '1', '10', t + H1 - 1]); }
      return {ok: true, status: 200, json: async () => out}; };
    const B = await BS.dati.creaFonteBinance({fetchFn: fb, oraLocale: () => NOW}).storia('SOLUSDT', '1h', 5000);
    atteso(B.length >= 4990, 'Binance: solo ' + B.length + ' candele invece di ~5000');
    atteso(B.every((k, i) => !i || k.t - B[i - 1].t === H1), 'Binance: candele mancanti o doppie');
    const fg = async url => { const q = new URL(url);
      if (/\/pools\?/.test(url) || q.pathname.endsWith('/pools')) return {ok: true, status: 200, json: async () => ({data: [{attributes: {address: 'P', reserve_in_usd: '1'}}]})};
      const bt = q.searchParams.get('before_timestamp'), last = bt ? Math.floor((+bt * 1000 - 1) / H1) * H1 : base, out = [];
      for (let i = 0; i < 1000; i++) { const t = last - i * H1; out.push([t / 1000, 1, 1.01, 0.99, 1, 10]); }
      return {ok: true, status: 200, json: async () => ({data: {attributes: {ohlcv_list: out}}})}; };
    const G = await BS.dex.creaGecko({fetchFn: fg, ora: () => NOW}).storia('MintFinto1111111111111111111111111111111111', '1h', 3000);
    atteso(G.length >= 2990, 'GeckoTerminal: solo ' + G.length + ' candele invece di ~3000');
    return 'Binance ' + B.length + ' candele · GeckoTerminal ' + G.length + ' candele';
  }},
  {nome: 'Fonti che vanno e vengono: niente log a ogni giro; rosso solo con tanti errori o errore che dura', async fn() {
    const S = BS.stato.nuovoStato(0), c = BS.creaCtx({S, fonte: {ora: () => 0}});
    for (let k = 0; k < 3; k++) { c.erroreRete('X', 'rifiuto'); c.okRete('X'); }
    atteso(!c.erroriRete().includes('X') && !S.log.some(l => /📡/.test(l.testo)), 'pochi errori isolati: niente rosso e niente log');
    c.erroreRete('X', 'rifiuto'); c.erroreRete('X', 'rifiuto');
    atteso(c.erroriRete().includes('X') && S.log.filter(l => /📡/.test(l.testo)).length === 1, 'tanti errori in 5 minuti: rosso con UNA riga di log');
    c.okRete('X'); atteso(!c.erroriRete().includes('X'), 'appena una richiesta riesce deve tornare verde');
    for (let k = 0; k < 4; k++) { c.erroreRete('X', 'rifiuto'); c.okRete('X'); }
    atteso(S.log.filter(l => /📡/.test(l.testo)).length === 1, 'una fonte che va e viene non deve riempire il log');
    return '3 errori: silenzio · 5 errori: una riga · verde subito · niente ripetizioni';
  }},
  {nome: 'Elenchi automatici: niente stablecoin', async fn() {
    const st = BS.universi.stabile, casi = [[{simbolo: 'CASH', prezzo: 1}, true], [{simbolo: 'JupUSD', prezzo: 1.0}, true], [{simbolo: 'XYZ', prezzo: 1.001, ch24: 0.1}, true], [{simbolo: 'JUP', prezzo: 0.45, ch24: -3}, false], [{simbolo: 'SOL', prezzo: 140, ch24: 1}, false]];
    casi.forEach(([t, a], i) => atteso(st(t) === a, 'caso ' + (i + 1) + ' (' + t.simbolo + ')'));
    return casi.length + ' casi corretti';
  }},
  {nome: 'Livelli di buon senso: obiettivo al massimo 5 ATR, stop oltre 3 ATR = segnale scartato', async fn() {
    const U = BS.config.nuovoBot().uscite, L = BS.uscite.livelliIniziali;
    const a = L(U, {livelli: {tipo: 'prezzo', stop: 98, obiettivo: 300}}, 100, 1);
    atteso(a && Math.abs(a.obiettivo - 105) < 1e-9, 'obiettivo +200% non riportato a 5 ATR');
    atteso(L(U, {livelli: {tipo: 'prezzo', stop: 85, obiettivo: 104}}, 100, 1) === null, 'stop a 15 ATR accettato');
    return 'obiettivo 300 → 105 · stop troppo lontano scartato';
  }},
  {nome: 'Protezioni in ATR: il pareggio copre i costi; il trailing segue il massimo alla distanza in ATR; lo stop sale soltanto', async fn() {
    const U = BS.config.nuovoBot().uscite, pos = {entry: 100, stop: 97, obiettivo: 1e9, high: 100, atr0: 2, costoPct: 0.4, pareggioFatto: false, trailingAttivo: false};
    BS.uscite.aggiorna(pos, 101.9, U); atteso(pos.stop === 97, 'sotto 1 ATR non deve muoversi');
    BS.uscite.aggiorna(pos, 102, U); atteso(Math.abs(pos.stop - 100.45) < 1e-9 && pos.pareggioFatto, 'pareggio: atteso stop 100,45 (ingresso + costi 0,4% + 0,05%), ottenuto ' + pos.stop);
    BS.uscite.aggiorna(pos, 106, U); atteso(Math.abs(pos.stop - 103) < 1e-9 && pos.trailingAttivo, 'trailing: atteso 106 − 1,5×2 = 103, ottenuto ' + pos.stop);
    BS.uscite.aggiorna(pos, 104, U); atteso(pos.stop === 103, 'lo stop è sceso');
    return 'pareggio a 100,45 · trailing a 103 · non scende';
  }},
  {nome: 'Holm: stessa protezione di Bonferroni, meno severo dopo la prima', async fn() {
    const r = BS.lab.holm([0.001, 0.02, 0.04, 0.3], 0.05);
    atteso(r.passa.join() === 'true,false,false,false', 'Holm sbagliato: ' + r.passa.join());
    const r2 = BS.lab.holm([0.004, 0.012, 0.03], 0.05);   // Bonferroni (0,0167) passerebbe solo le prime 2, Holm tutte e 3
    atteso(r2.passa.every(x => x), 'Holm doveva passare tutte e tre');
    return '2 casi corretti';
  }},
  {nome: 'Ordine limite: scadenza in ore (mai meno di una candela), «mai», annullo se il prezzo scappa o scende sotto lo stop', async fn() {
    const sm = BS.config.scadenzaMs;
    atteso(sm({scadenzaOre: 4}, '1h') === 4 * 3600e3 && sm({scadenzaOre: 4}, '1d') === 864e5 && sm({scadenzaOre: 0}, '1h') === null, 'calcolo della scadenza sbagliato');
    const H = 3600e3, c = BS.prove.piatte(200);
    const prova = async (prezzo, o) => { const E = BS.prove.ambiente({candele: {SOLUSDT: c}, prezzi: {SOLUSDT: prezzo}}), b = BS.prove.bot(E.S, {ordine: 'limite'}); b.ultimaCandela.SOLUSDT = 1e15;
      b.ordini.push(Object.assign({id: 900, sym: 'SOLUSDT', nome: 'SOL', livello: 99, t0: 199 * H + 1, toccato: false, sig: {livelli: {tipo: 'atr', slK: 1.5, tpK: 3}}, atr: 1, stopP: 97.5, tCandela: 198 * H, motivo: 'prova'}, o)); await BS.motore.giro(E.ctx); return b; };
    let b = await prova(99.8, {scade: 1e18}); atteso(b.ordini.length === 1, 'annullato senza motivo');
    b = await prova(99.8, {scade: null}); atteso(b.ordini.length === 1, '«mai»: deve restare');
    b = await prova(101, {scade: 1e18}); atteso(b.ordini.length === 0, 'prezzo scappato di oltre 1 ATR: doveva annullare');
    b = await prova(101, {scade: null}); atteso(b.ordini.length === 1, '«mai»: aspetta il prezzo anche se sale');
    b = await prova(97, {scade: null}); atteso(b.ordini.length === 0 && b.posizioni.length === 0, 'sotto lo stop previsto: doveva annullare senza comprare');
    return '3 calcoli · 5 casi corretti';
  }},
  {nome: '🧭 Opportunista: sceglie una strategia accesa adatta al mercato; la posizione esce con le regole della strategia scelta; le spente non le usa', async fn() {
    const c = BS.prove.serie(700, 41), A0 = BS.ind.analyze(c);
    let n = 0, ok = true, spente = 0;
    for (let i = 300; i < 700; i++) { const s = BS.strategie.segnale('opportunista', BS.strategie.vista(A0, c, i), BS.strategie.parametri('opportunista')); if (s) { n++; if (!BS.strategie.ELENCO[s.strategia] || s.strategia === 'opportunista' || !/🧭/.test(s.motivo)) ok = false; } }
    BS.strategie.impostaSpente(['trend', 'rimbalzo', 'rottura', 'slancio', 'capitolazione', 'tartarugaTrend', 'crollo']);
    for (let i = 300; i < 700; i++) if (BS.strategie.segnale('opportunista', BS.strategie.vista(A0, c, i), BS.strategie.parametri('opportunista'))) spente++;
    BS.strategie.impostaSpente([]);
    atteso(ok, 'segnale senza strategia scelta valida');
    atteso(spente === 0, 'ha usato strategie spente');
    const r = BS.prova.provaRapida(c, {strategia: 'opportunista', param: BS.strategie.parametri('opportunista'), ordine: BS.config.nuovoBot().ordine, uscite: BS.config.nuovoBot().uscite, costi: {feePct: 0.1, slipPct: 0.1}});
    atteso(r.trade.every(t => t.strategia && t.strategia !== 'opportunista'), 'nel passato una operazione non ricorda la strategia scelta');
    return n + ' segnali · ' + r.trade.length + ' operazioni nel passato, tutte con la strategia scelta · con tutte spente: nessun segnale';
  }},
  {nome: 'Lab automatico: candidata → bot LAB in simulazione (max 5); dal vivo debole → si spegne; mai in reale', async fn() {
    const E = BS.prove.ambiente(), S = E.S; S.impostazioni.labAuto = true;
    S.lab = {righe: [0, 1, 2, 3, 4, 5, 6].map(i => ({strat: i % 2 ? 'trend' : 'rimbalzo', tf: ['5m', '15m', '30m', '1h', '2h', '4h', '1d'][i], sym: '*', base: 'candidata', label: 'candidata', tCand: 1, crypto: ['SOLUSDT'], ordine: 'mercato'}))};
    BS.lab.automatico(E.ctx);
    const L = S.bots.filter(b => b.lab);
    atteso(L.length === 5 && L.every(b => b.modo === 'sim' && b.acceso), 'attesi 5 bot LAB accesi in simulazione, trovati ' + L.length);
    S.diario = Array.from({length: 16}, (_, k) => ({s: 'rimbalzo', tf: '5m', sym: 'SOLUSDT', pnlPct: k % 2 ? -1 : 0.5, t: 10 + k}));
    BS.lab.automatico(E.ctx);
    const b5 = S.bots.find(b => b.lab && b.lab.tf === '5m');
    atteso(!b5.acceso && b5.lab.stato === 'debole', 'il bot LAB debole doveva spegnersi');
    return '5 bot LAB creati in simulazione · quello debole spento';
  }},
  {nome: 'Codice QR dell\'indirizzo: struttura corretta (verificato anche con un lettore indipendente in sviluppo)', async fn() {
    const B = BS.qr.codifica('7xKp4RwQm2abcdEFGHjkLMNpqRSTuvWXyz12345bT9Qm2'), N = B.length;
    atteso(N === 33, 'versione inattesa: ' + N);
    const finder = (r, c) => [0, 6].every(k => B[r + k][c] && B[r][c + k]) && !B[r + 1][c + 1] && B[r + 3][c + 3];
    atteso(finder(0, 0) && finder(0, N - 7) && finder(N - 7, 0), 'riquadri di posizione sbagliati');
    return 'QR ' + N + '×' + N;
  }}
,
  {nome: '🩸 Capitolazione: compra dopo un crollo di panico solo quando la candela gira, metà importo; l\'Opportunista in forte discesa usa solo lei', async fn() {
    const H = 3600e3, c = [];
    let p = 200; for (let i = 0; i < 150; i++) { const o = p; p *= 0.996; c.push({t: i * H, o, h: o * 1.003, l: p * 0.997, c: p, v: 100, ct: i * H + H - 1}); }   // discesa lunga e regolare
    for (let i = 0; i < 4; i++) { const o = p; p *= 0.94; c.push({t: c.length * H, o, h: o * 1.002, l: p * 0.99, c: p, v: 600, ct: c.length * H + H - 1}); }   // crollo con volume
    const o = p, cl = p * 1.08; c.push({t: c.length * H, o, h: cl * 1.002, l: o * 0.97, c: cl, v: 400, ct: c.length * H + H - 1});   // candela che gira
    const A0 = BS.ind.analyze(c), A = BS.strategie.vista(A0, c, c.length - 1);
    const s = BS.strategie.segnale('capitolazione', A, BS.strategie.parametri('capitolazione'));
    atteso(s && s.dimensione === 0.5 && s.livelli.stop < A.close && s.livelli.obiettivo > A.close, 'capitolazione non riconosciuta: ' + JSON.stringify(s));
    const A1 = BS.strategie.vista(A0, c, c.length - 2);   // candela prima: crollo ma non ha ancora girato
    atteso(!BS.strategie.segnale('capitolazione', A1, BS.strategie.parametri('capitolazione')), 'ha comprato prima che la candela girasse');
    const so = BS.strategie.segnale('opportunista', A, BS.strategie.parametri('opportunista'));
    atteso(so && so.strategia === 'capitolazione' && so.regime === 'discesa', 'Opportunista in discesa forte: atteso capitolazione, ottenuto ' + (so && so.strategia + ' / ' + so.regime));
    let altre = 0; for (let i = 100; i < c.length - 1; i++) { const x = BS.strategie.segnale('opportunista', BS.strategie.vista(A0, c, i), BS.strategie.parametri('opportunista')); if (x && x.regime === 'discesa' && x.strategia !== 'capitolazione') altre++; }
    atteso(altre === 0, 'in discesa forte ha usato altre strategie');
    return 'segnale solo sulla candela girata · metà importo · Opportunista in discesa = solo capitolazione';
  }},
  {nome: '🌊 Rimbalzo lungo: crypto molto scesa che smette di fare nuovi minimi → segnale in 3 parti con orizzonte; parti 2-3 a prezzo medio; fine orizzonte esce anche col trailing', async fn() {
    const D = 864e5, c = []; let p = 100;
    for (let i = 0; i < 300; i++) { const o = p; p *= i < 230 ? 1.001 : i < 290 ? 0.991 : 1.004; c.push({t: i * D, o, h: Math.max(o, p) * 1.01, l: Math.min(o, p) * 0.99, c: p, v: 100, ct: i * D + D - 1}); }
    const A0 = BS.ind.analyze(c), A = BS.strategie.vista(A0, c, c.length - 1), s = BS.strategie.segnale('rimbalzoLungo', A, BS.strategie.parametri('rimbalzoLungo'));
    atteso(s && Math.abs(s.dimensione - 1 / 3) < 1e-9 && s.maxCandele === 30, 'segnale lungo mancante: ' + JSON.stringify(s));
    const U = BS.config.nuovoBot().uscite; atteso(BS.uscite.livelliIniziali(U, s, A.close, A.atr), 'livelli scartati');
    // parte 2 allo stesso bot: prezzo medio
    const {S, ctx} = BS.prove.ambiente(), b = BS.prove.bot(S, {strategia: 'rimbalzoLungo', tf: '1d'});
    const pos = BS.ordini.apriPosizione(ctx, b, {sym: 'XUSDT', nome: 'X', tf: '1d', importo: 30, prezzoRif: 10, piano: {sig: s, atr: 1, lungoGiorni: 30}}, {prezzo: 10, qty: 3, costo: 30});
    atteso(pos.parti === 1 && pos.maxCandele === 30 && pos.parte === 30, 'posizione lunga senza parti/orizzonte');
    BS.ordini.apriPosizione(ctx, b, {sym: 'XUSDT', nome: 'X', tf: '1d', importo: 30, prezzoRif: 8, piano: {aggiungiA: pos.id, sig: {}, atr: 1}}, {prezzo: 8, qty: 3.75, costo: 30});
    atteso(b.posizioni.length === 1 && pos.parti === 2 && Math.abs(pos.entry - 60 / 6.75) < 1e-9 && pos.costo === 60, 'parte 2 non unita: ' + JSON.stringify(pos));
    const q = {candele: 30, maxCandele: 30, trailingAttivo: true}; atteso(BS.uscite.scaduta(q, U), 'a fine orizzonte doveva uscire anche col trailing');
    atteso(!BS.uscite.scaduta({candele: 29, maxCandele: 30}, Object.assign({}, U, {scadenzaCandele: 0})), 'uscito prima della fine');
    const e = BS.config.controllaBot(Object.assign(BS.config.nuovoBot({strategia: 'rimbalzoLungo'}), {tf: '1h'}));
    atteso(e.some(x => /1d/.test(x)), 'Rimbalzo lungo accettato su 1h');
    return 'segnale · 1/3 · orizzonte 30 · prezzo medio ' + pos.entry.toFixed(3) + ' · solo 1d';
  }},
  {nome: '🛡 Gestione smart: importo dal rischio, taglio con BTC in ribasso, freno del giorno, crypto simili, contatori', async fn() {
    const H = 3600e3, D = 864e5, c = BS.prove.piatte(300, 100);
    const {S, ctx} = BS.prove.ambiente({candele: {AUSDT: c}, prezzi: {AUSDT: 100}}), b = BS.prove.bot(S, {strategia: 'trend', tf: '1h'});
    b.smart.attivo = true; b.soldi.budget = 1000; b.soldi.posMax = 3; b.soldi.importo = 1000; b.uscite.stop.modo = 'strategia';   // importo alto: qui si prova il calcolo dal rischio
    const d = {sym: 'AUSDT', nome: 'A', tf: '1h', sig: {livelli: {tipo: 'prezzo', stop: 95, obiettivo: 110}}, atr: 2, tCandela: 0, motivo: 'prova'};
    await BS.motore.compra(ctx, b, d, 100);
    atteso(b.posizioni.length === 1 && Math.abs(b.posizioni[0].costo - 200) < 0.01, 'rischio 1% con stop −5% doveva dare 200 $, ottenuto ' + (b.posizioni[0] || {}).costo);
    atteso(b.sc && b.sc.comprati === 1, 'contatore comprati');
    // ribasso: metà
    const b2 = BS.prove.bot(S, {strategia: 'trend', tf: '1h'}); b2.smart.attivo = true; b2.soldi.budget = 1000; b2.soldi.posMax = 3; b2.soldi.importo = 1000; S.mercato.btcRibasso = true;
    S.prezzi = {}; await BS.motore.compra(ctx, b2, Object.assign({}, d, {sym: 'BUSDT', nome: 'B'}), 100);
    atteso(b2.posizioni.length === 1 && Math.abs(b2.posizioni[0].costo - 100) < 0.01 && b2.sc.ridotti === 1, 'con BTC in ribasso doveva comprare 100 $, ottenuto ' + (b2.posizioni[0] || {}).costo);
    S.mercato.btcRibasso = false;
    // con l'importo fisso del bot più basso, la smart non lo supera mai (può solo ridurre)
    const bI = BS.prove.bot(S, {strategia: 'trend', tf: '1h'}); bI.smart.attivo = true; bI.soldi.budget = 1000; bI.soldi.posMax = 3; bI.soldi.importo = 10;
    S.prezzi = {}; await BS.motore.compra(ctx, bI, Object.assign({}, d, {sym: 'ZUSDT', nome: 'Z'}), 100);
    atteso(bI.posizioni.length === 1 && Math.abs(bI.posizioni[0].costo - 10) < 0.01, 'importo 10 $: la smart non deve comprare di più, ottenuto ' + (bI.posizioni[0] || {}).costo);
    // freno del giorno
    b.giorno = new Date(ctx.ora()).toLocaleDateString('it-IT'); b.pnlGiorno = -60;
    atteso(/freno del giorno/.test(BS.motore.frenoGiorno(ctx, b)), 'freno del giorno non scattato a −6%');
    b.smart.frenoGiornoPct = 0; atteso(!BS.motore.frenoGiorno(ctx, b), 'freno a 0 doveva essere spento');
    // crypto simili: correlazione
    const z = Array.from({length: 31}, (_, i) => ({t: i * D, c: 100 + Math.sin(i) * 5 + i})), w = z.map(k => ({t: k.t, c: k.c * 2})), x = z.map((k, i) => ({t: k.t, c: 100 + Math.cos(i * 2.3) * 5}));
    atteso(BS.motore.correlazione(z, w) > 0.99 && Math.abs(BS.motore.correlazione(z, x)) < 0.8, 'correlazione sbagliata');
    // impatto: liquidità bassa
    const b3 = BS.prove.bot(S, {strategia: 'trend', tf: '1h'}); b3.smart.attivo = true; b3.soldi.budget = 1000; b3.soldi.posMax = 3; b3.soldi.importo = 1000;
    await BS.motore.compra(ctx, b3, Object.assign({}, d, {sym: 'CUSDT', nome: 'C', liq: 5000}), 100);
    atteso(b3.posizioni.length === 0 && b3.sc.saltati['liquidità'] === 1, 'con liquidità 5.000 $ doveva saltare');
    return 'importo 200 $ · ribasso 100 $ · freno · correlazione · liquidità';
  }},
  {nome: '📋 Diagnosi per Claude: contiene operazioni con salita/discesa massima e riepilogo, mai chiavi o wallet', async fn() {
    const {S, ctx} = BS.prove.ambiente(), b = BS.prove.bot(S, {strategia: 'trend', tf: '1h'});
    S.impostazioni.reale = Object.assign({}, S.impostazioni.reale || {}, {jupKey: 'SEGRETO-JUP'}); S.walletCifrato = 'SEGRETO-W';
    const pos = BS.ordini.apriPosizione(ctx, b, {sym: 'AUSDT', nome: 'A', tf: '1h', importo: 100, prezzoRif: 100, piano: {sig: {livelli: {tipo: 'prezzo', stop: 95, obiettivo: 110}}, atr: 2, ind: {rsi: 40}}}, {prezzo: 100, qty: 1, costo: 100});
    BS.uscite.suPrezzo(pos, 104, b.uscite); BS.uscite.suPrezzo(pos, 98, b.uscite);
    BS.ordini.chiudiPosizione(ctx, b, pos, {prezzo: 97, ricavo: 97}, 'stop', 98);
    ctx.log(b, '⏭ A: segnale saltato, posizioni massime (3)', 'info');
    const t = BS.diagnosi.crea(S, {ora: 1}), o = JSON.parse(t), op = o.operazioni[0];
    atteso(!/SEGRETO/.test(t), 'la diagnosi contiene una chiave');
    atteso(op && op.mfe === 4 && op.mae === -3 && op.m === 'stop' && op.i.rsi === 40 && op.so < 0, 'operazione senza dati di diagnosi: ' + JSON.stringify(op));
    const r = Object.values(o.riepilogo)[0]; atteso(r && r.operazioni === 1 && r.salitoMedioPct === 4, 'riepilogo sbagliato');
    atteso(o.bots[0].saltatiOggi && o.bots[0].saltatiOggi.c['posizioni massime'] === 1, 'segnali saltati non contati');
    return 'salita +4% · discesa −2% · riepilogo · nessuna chiave';
  }}
,
  {nome: 'Fonti: token Solana con coppia Binance → candele Binance (prezzo controllato); senza Binance esclusi tranne le nuove nate; 30m e 2h costruite per GeckoTerminal; azioni tokenizzate escluse', async fn() {
    const vecchia = BS.dex.MAPPA; BS.dex.MAPPA = {};
    try {
      const chiam = [], binance = {elencoSimboli: async () => [{sym: 'JUPUSDT', nome: 'JUP', prezzo: 0.50}, {sym: 'BTCUSDT', nome: 'BTC', prezzo: 90000}, {sym: 'PEPEUSDT', nome: 'PEPE', prezzo: 0.00001}],
        candele: async (s, tf, n) => { chiam.push('B:' + s + ':' + tf); return []; }, storia: async s => { chiam.push('BS:' + s); return []; }};
      const gecko = {candele: async (m, tf) => { chiam.push('G:' + m + ':' + tf); return []; }, storia: async () => []};
      const jup = {prezzi: async () => ({mJ: 0.505, mW: 90500, mP: 0.004, mN: 150})};
      const F = BS.dex.creaFonte({binance, gecko, jup});
      await F.collega([{mint: 'mJ', simbolo: 'JUP'}, {mint: 'mW', simbolo: 'WBTC'}, {mint: 'mP', simbolo: 'PEPE'}, {mint: 'mN', simbolo: 'NVDAx'}], 1);
      const M = BS.dex.MAPPA;
      atteso(M.mJ.s === 'JUPUSDT' && M.mW.s === 'BTCUSDT', 'JUP o WBTC non collegati');
      atteso(M.mP.s === null, 'PEPE omonimo con prezzo diverso collegato per errore');
      atteso(M.mN.s === null, 'azione tokenizzata collegata');
      await F.candele('sol:mJ', '2h'); await F.candele('sol:mX', '1h');
      atteso(chiam[0] === 'B:JUPUSDT:2h' && chiam[1] === 'G:mX:1h', 'fonte delle candele sbagliata: ' + chiam.join(' '));
      const S = BS.stato.nuovoStato(0); S.binanceDi = M; S.semafori = {mJ: {livello: 'verde', t: 1}, mP: {livello: 'verde', t: 1}};
      const b = BS.config.nuovoBot({universo: 'mia'}); b.modo = 'sim';
      atteso(!BS.universi.vietato(S, b, {sym: 'sol:mJ', nome: 'JUP', mint: 'mJ', dec: 6}), 'JUP con Binance vietata');
      atteso(/non è su Binance/.test(BS.universi.vietato(S, b, {sym: 'sol:mP', nome: 'PEPE', mint: 'mP', dec: 6})), 'token senza Binance non escluso');
      const bn = BS.config.nuovoBot({universo: 'nate'}); bn.modo = 'sim';
      atteso(!BS.universi.vietato(S, bn, {sym: 'sol:mP', nome: 'PEPE', mint: 'mP', dec: 6}), 'nuova nata esclusa per Binance');
    } finally { BS.dex.MAPPA = vecchia; }
    const H = 3600e3, uno = Array.from({length: 6}, (_, i) => ({t: i * H, o: 10 + i, h: 12 + i, l: 9 + i, c: 11 + i, v: 1, ct: i * H + H - 1}));
    const due = BS.dex.unisci(uno, '2h');
    atteso(due.length === 3 && due[0].o === 10 && due[0].c === 12 && due[0].h === 13 && due[0].l === 9 && due[0].v === 2 && due[0].ct === 2 * H - 1, 'candela 2h costruita male: ' + JSON.stringify(due[0]));
    atteso(BS.dex.unisci(uno.slice(0, 5), '2h').length === 2, 'candela 2h incompleta tenuta');
    atteso(BS.dex.tokenizzata({simbolo: 'GLDx'}) && BS.dex.tokenizzata({simbolo: 'OPENAI'}) && !BS.dex.tokenizzata({simbolo: 'JUP'}) && !BS.dex.tokenizzata({simbolo: 'BONK'}), 'riconoscimento tokenizzate');
    return 'JUP e WBTC → Binance · omonimo e tokenizzata esclusi · nuove nate su Gecko · 2h costruita';
  }}
,
  {nome: 'Obiettivo libero col trailing: in un trend la posizione non chiude all\'obiettivo, esce solo col trailing; senza l\'interruttore chiude all\'obiettivo', async fn() {
    const U = BS.config.nuovoBot().uscite, mk = () => ({entry: 100, stop: 97, obiettivo: 110, high: 100, atr0: 2, costoPct: 0.4, candele: 0, pareggioFatto: false, trailingAttivo: false});
    const pos = mk(); let r = null;
    for (const p of [104, 108, 112, 118, 116, 122]) { r = BS.uscite.suPrezzo(pos, p, U); if (r) break; }
    atteso(!r && pos.obLibero && Math.abs(pos.stop - 119) < 1e-9, 'col trailing doveva restare aperta oltre 110 (stop 122 − 3 = 119), ottenuto ' + JSON.stringify(r) + ' stop ' + pos.stop);
    r = BS.uscite.suPrezzo(pos, 118.5, U); atteso(r && r.motivo !== 'obiettivo', 'doveva uscire col trailing');
    const U2 = JSON.parse(JSON.stringify(U)); U2.trailing.libero = false; const q = mk(); let r2 = null;
    for (const p of [104, 108, 112]) { r2 = BS.uscite.suPrezzo(q, p, U2); if (r2) break; }
    atteso(r2 && r2.motivo === 'obiettivo', 'senza obiettivo libero doveva chiudere all\'obiettivo');
    return 'resta dentro fino a 122, esce col trailing · spento = chiude a 110';
  }}
,
  {nome: 'Giro bloccato: interrompendo il giro tutte le richieste in sospeso si annullano subito (mai due giri insieme)', async fn() {
    BS.u.giro.c = new AbortController();
    const sig = BS.u.segnale(60000); let preso = null;
    const p = new Promise((res, rej) => sig.addEventListener('abort', () => rej(sig.reason))).catch(e => { preso = e; });
    BS.u.giro.c.abort(); await p;
    atteso(preso && /giro interrotto/.test(preso.message), 'la richiesta non è stata annullata');
    atteso(BS.u.segnale(60000).aborted, 'una richiesta nuova del giro interrotto deve annullarsi subito');
    BS.u.giro.c = null; atteso(!BS.u.segnale(60000).aborted, 'fuori dal giro le richieste non devono annullarsi');
    return 'annullate subito · fuori dal giro normali';
  }},
  {nome: 'Diagnosi: segnali scartati e limiti non eseguiti seguiti nel tempo; cronologia oraria; costi veri; qualità dati', async fn() {
    const S = BS.stato.nuovoStato(0), b = BS.config.nuovoBot(); b.id = 1; S.bots.push(b); const H = 3600e3;
    BS.diagnosi.ombra(S, {tipo: 'segnale', cat: 'posizioni massime', b: 1, sym: 'AUSDT', nome: 'A', tf: '1h', s: 'trend', t: 0, p: 100, stop: 95, ob: 110, atr: 2, costo: 0.4});
    BS.diagnosi.ombra(S, {tipo: 'segnale', cat: 'posizioni massime', b: 1, sym: 'AUSDT', nome: 'A', tf: '1h', s: 'trend', t: 10e3, p: 100, stop: 95, ob: 110, atr: 2, costo: 0.4});
    atteso(S.ombre.length === 1, 'stesso segnale nella stessa candela registrato due volte');
    BS.diagnosi.seguiOmbre(S, {AUSDT: 102}, H); BS.diagnosi.seguiOmbre(S, {AUSDT: 94}, 2 * H);
    const o = S.ombre[0]; atteso(o.esito && o.esito !== 'obiettivo' && o.pnlPct < 0, 'segnale scartato non chiuso allo stop: ' + JSON.stringify(o));
    BS.diagnosi.ombra(S, {tipo: 'limite', cat: 'scaduti', b: 1, sym: 'BUSDT', nome: 'B', tf: '1h', t: 0, p: 105, livello: 100, stop: 95, ob: 110, atr: 2, costo: 0.4});
    BS.diagnosi.seguiOmbre(S, {BUSDT: 104}, H); atteso(!S.ombre[1].esito && !S.ombre[1].attiva, 'limite mai toccato non deve partire');
    BS.diagnosi.seguiOmbre(S, {BUSDT: 99.5}, 2 * H); atteso(S.ombre[1].attiva, 'limite toccato dopo l\'annullo non registrato');
    BS.diagnosi.limite(S, 'creati'); BS.diagnosi.limite(S, 'scaduti');
    BS.diagnosi.segnaGiro(S, {t: H, ms: 500, esito: 'ok'}); BS.diagnosi.segnaGiro(S, {t: H + 1, ms: 0, esito: 'saltato', dietro: true}); BS.diagnosi.errore(S, 'Binance · candele', H + 2);
    BS.diagnosi.costo(S, {t: 1, nome: 'A', usd: 10, costoPct: 0.35, impatto: 0.02, feeBps: 10});
    BS.diagnosi.qualita(S, 'JUP→JUPUSDT', {t: 1, diffPct: 0.4}); BS.diagnosi.qualita(S, 'JUP 1h', {t: 1, buchi: 2, ferma: false});
    const d = JSON.parse(BS.diagnosi.crea(S, {ora: 1, apk: {versione: '2.3.99'}}));
    atteso(d.versione === '2.3.99', 'versione dell\'APK non usata');
    atteso(d.segnaliScartati.riepilogo['segnale · posizioni massime'].seguiti === 1, 'riepilogo segnali scartati');
    atteso(d.ordiniLimite.conteggi.creati === 1 && d.ordiniLimite.conteggi.scaduti === 1, 'conteggi ordini limite');
    const c = d.cronologia[d.cronologia.length - 1]; atteso(c.giri === 1 && c.saltati === 1 && c.dietro === 1 && c.err['Binance · candele'] === 1, 'cronologia oraria: ' + JSON.stringify(c));
    atteso(d.costiVeri.costoIngressoMedioPct === 0.35 && d.qualitaDati.binanceVsJupiter['JUP→JUPUSDT'].maxPct === 0.4 && d.qualitaDati.candele['JUP 1h'].conBuchi === 1, 'costi o qualità dati');
    return 'scartato seguito fino allo stop · limite toccato dopo · cronologia · costi · qualità';
  }},
  {nome: 'Segnale scartato dal motore: registrato con il motivo e seguito', async fn() {
    const c = BS.prove.piatte(300, 100), {S, ctx} = BS.prove.ambiente({candele: {AUSDT: c}, prezzi: {AUSDT: 100}}), b = BS.prove.bot(S, {strategia: 'trend', tf: '1h'});
    b.soldi.posMax = 1; b.posizioni.push({id: 99, sym: 'ZUSDT', nome: 'Z', qty: 1, costo: 10, entry: 10, stop: 9, obiettivo: 12, high: 10, t: 0, candele: 0, tf: '1h'});
    await BS.motore.compra(ctx, b, {sym: 'AUSDT', nome: 'A', tf: '1h', sig: {livelli: {tipo: 'prezzo', stop: 95, obiettivo: 110}}, atr: 2, tCandela: 0, motivo: 'prova'}, 100);
    const o = (S.ombre || [])[0]; atteso(o && o.cat === 'posizioni massime' && o.b === b.id, 'segnale scartato non registrato: ' + JSON.stringify(S.ombre));
    return 'registrato: ' + o.cat;
  }}
,
  {nome: '🐾 Profili: valori coerenti per ogni posizione delle manopole; animale ⇄ manopole; ✎ se ritocchi a mano', async fn() {
    const P = BS.profili; let casi = 0;
    for (let a = 0; a <= 100; a += 25) for (let b = 0; b <= 100; b += 50) for (let c = 0; c <= 100; c += 25) for (let d = 0; d <= 100; d += 50) {
      const m = [a, b, c, d, (a + c) % 101, (b + d) % 101], v = P.valori(m), bot = BS.config.nuovoBot(); P.applica(bot, m);
      atteso(v.trailingAtr >= v.pareggioAtr + 0.5 && v.pareggioAtr > 0 && v.distAtr > 0 && P.rrMin(v.esigenza, 'trend') >= 1 && P.rrMin(v.esigenza, 'rimbalzo') >= 0.8 && P.rrMin(v.esigenza, 'rimbalzo') <= P.rrMin(v.esigenza, 'trend') && v.posMax >= 2, 'valori incoerenti per ' + m);
      const e = BS.config.controllaBot(bot); atteso(!e.length, 'impostazioni rifiutate per ' + m + ': ' + e[0]); casi++;
    }
    for (const id in P.ANIMALI) { atteso(P.vicino(P.ANIMALI[id].m).id === id, 'l\'animale ' + id + ' non riconosce se stesso'); const r = P.resoconto(P.ANIMALI[id].m, id); atteso(r.frasi.length === 6 && !/NaN|undefined/.test(r.frasi.join(' ')), 'resoconto di ' + id); }
    const bot = BS.config.nuovoBot(); P.applica(bot, P.ANIMALI.leone.m, 'leone');
    atteso(!P.personalizzato(bot) && bot.smart.attivo && bot.soldi.importoModo === 'rischio', 'profilo leone non scritto');
    const t2 = BS.config.nuovoBot(); P.applica(t2, P.ANIMALI.lupo.m, 'lupo'); t2.uscite.trailing.attivo = false; atteso(P.personalizzato(t2), 'trailing spento a mano non riconosciuto (✎)');
    const t3 = BS.config.nuovoBot(); BS.config.applicaLivello(t3, 'prudente'); const pm = t3.soldi.posMax; P.applica(t3, P.ANIMALI.squalo.m, 'squalo'); P.togli(t3); atteso(t3.soldi.posMax === pm && t3.soldi.livello === 'prudente', 'togliendo l\'animale non torna il livello di prima');
    bot.uscite.trailing.distAtr = 3.3; atteso(P.personalizzato(bot), 'ritocco a mano non riconosciuto (✎)');
    const al = P.ANIMALI.aquila.m, pi = P.ANIMALI.leone.m;
    atteso(P.valori(al).distAtr > P.valori(pi).distAtr && P.valori(P.ANIMALI.tartaruga.m).rischioPct < P.valori(pi).rischioPct, 'animali non coerenti col loro carattere');
    return casi + ' combinazioni coerenti e accettate · 8 animali riconosciuti';
  }},
  {nome: '🦎 Camaleonte: sceglie l\'animale dalla situazione; la posizione tiene le SUE uscite; 🔍 esigenza scarta i segnali deboli', async fn() {
    const H = 3600e3, su = [], giu = []; let p = 100, q = 100;
    for (let i = 0; i < 200; i++) { const o = p; p *= 1.006; su.push({t: i * H, o, h: p * 1.002, l: o * 0.998, c: p, v: 100, ct: i * H + H - 1}); const o2 = q; q *= 0.994; giu.push({t: i * H, o: o2, h: o2 * 1.002, l: q * 0.998, c: q, v: 100, ct: i * H + H - 1}); }
    const vs = c => BS.strategie.vista(BS.ind.analyze(c), c, c.length - 1);
    atteso(BS.profili.regime(vs(su), false).id === 'aquila', 'trend forte in salita: atteso Aquila, ottenuto ' + BS.profili.regime(vs(su), false).id);
    atteso(BS.profili.regime(vs(giu), false).id === 'tartaruga' && BS.profili.regime(vs(giu), true).id === 'tartaruga', 'discesa: atteso Tartaruga');
    atteso(BS.profili.regime(vs(su), true).id === 'lupo', 'trend forte con BTC in ribasso: atteso Lupo, non sempre Tartaruga');
    const c = BS.prove.piatte(300, 100), {S, ctx} = BS.prove.ambiente({candele: {AUSDT: c, BUSDT: c}, prezzi: {AUSDT: 100, BUSDT: 100}}), b = BS.prove.bot(S, {strategia: 'trend', tf: '1h'});
    BS.profili.camaleonte(b); b.soldi.budget = 1000;
    await BS.motore.compra(ctx, b, {sym: 'AUSDT', nome: 'A', tf: '1h', sig: {livelli: {tipo: 'prezzo', stop: 96, obiettivo: 110}}, atr: 2, tCandela: 0, motivo: 'prova', reg: {id: 'aquila', perche: 'prova'}}, 100);
    const pos = b.posizioni[0]; atteso(pos && pos.animale === 'aquila' && pos.U && pos.U.trailing.distAtr === BS.profili.valori(BS.profili.ANIMALI.aquila.m).distAtr, 'la posizione non tiene le uscite dell\'Aquila');
    const b2 = BS.prove.bot(S, {strategia: 'trend', tf: '1h'}); BS.profili.applica(b2, BS.profili.ANIMALI.gufo.m, 'gufo');
    await BS.motore.compra(ctx, b2, {sym: 'BUSDT', nome: 'B', tf: '1h', sig: {livelli: {tipo: 'prezzo', stop: 96, obiettivo: 102}}, atr: 2, tCandela: 0, motivo: 'prova'}, 100);
    atteso(!b2.posizioni.length && S.log.some(l => /esigenza del profilo/.test(l.testo)), 'il Gufo doveva scartare un segnale con guadagno/rischio 0,5');
    return 'Aquila in salita · Tartaruga in discesa · uscite per posizione · esigenza';
  }}
,
  {nome: 'Conflitti profilo/strategia risolti: l\'orizzonte comanda; esigenza rispetto alla strategia; importo troppo piccolo spiegato', async fn() {
    const U = BS.profili.uscite(BS.config.nuovoBot().uscite, BS.profili.valori(BS.profili.ANIMALI.formica.m));
    atteso(!BS.uscite.scaduta({candele: U.scadenzaCandele + 5, maxCandele: 90}, U), 'il tempo massimo dell\'animale ha chiuso prima dell\'orizzonte');
    atteso(BS.uscite.scaduta({candele: 90, maxCandele: 90, trailingAttivo: true}, U), 'a fine orizzonte doveva chiudere');
    const es = BS.profili.ANIMALI.tartaruga.m[1];
    atteso(BS.profili.rrMin(es, 'capitolazione') < BS.profili.rrMin(es, 'trend') && BS.profili.rrMin(es, 'capitolazione') <= 1.5, 'esigenza non relativa alla strategia');
    const c = BS.prove.piatte(300, 100), {S, ctx} = BS.prove.ambiente({candele: {AUSDT: c}, prezzi: {AUSDT: 100}}), b = BS.prove.bot(S, {strategia: 'capitolazione', tf: '1h'});
    BS.profili.applica(b, BS.profili.ANIMALI.tartaruga.m, 'tartaruga'); b.soldi.budget = 1000;
    await BS.motore.compra(ctx, b, {sym: 'AUSDT', nome: 'A', tf: '1h', sig: {strategia: 'capitolazione', dimensione: 0.5, livelli: {tipo: 'prezzo', stop: 96, obiettivo: 105.5}}, atr: 2, tCandela: 0, motivo: 'prova'}, 100);
    atteso(b.posizioni.length === 1, 'la Tartaruga doveva lasciar passare una Capitolazione con guadagno 1,3× il rischio');
    const b2 = BS.prove.bot(S, {strategia: 'trend', tf: '1h'}); b2.smart.attivo = true; b2.smart.rischioPct = 0.05; b2.soldi.budget = 100; S.mercato.btcRibasso = true; b2.smart.mercatoPct = 75;
    S.prezzi = {}; await BS.motore.compra(ctx, b2, {sym: 'BUSDT', nome: 'B', tf: '1h', sig: {dimensione: 0.5, livelli: {tipo: 'prezzo', stop: 96, obiettivo: 110}}, atr: 2, tCandela: 0, motivo: 'prova'}, 100);
    S.mercato.btcRibasso = false;
    atteso(S.log.some(l => /importo troppo piccolo dopo le riduzioni/.test(l.testo)), 'messaggio sull\'importo troppo piccolo mancante');
    return 'orizzonte · Tartaruga compra la Capitolazione chiara · riduzioni spiegate';
  }}
,
  {nome: '🏆 Top 100 / 200: classifica filtrata (solo coppie Binance, niente stablecoin, tokenizzate o copie); riserva se CoinGecko non risponde; Ecosistema Solana con i nuovi token', async fn() {
    const {S, ctx} = BS.prove.ambiente(), b = BS.prove.bot(S, {strategia: 'trend', tf: '1h'}); b.universo.tipo = 'grandi';
    const cl = [{symbol: 'btc', name: 'Bitcoin'}, {symbol: 'usdt', name: 'Tether', current_price: 1}, {symbol: 'wbtc', name: 'Wrapped BTC'}, {symbol: 'leo', name: 'LEO'}, {symbol: 'nvdax', name: 'NVIDIA xStock'}, {symbol: 'sol', name: 'Solana'}]
      .concat(Array.from({length: 200}, (_, k) => ({symbol: 'c' + k, name: 'C' + k})));
    const binance = ['BTC', 'SOL', 'WBTC', 'NVDAX'].concat(Array.from({length: 200}, (_, k) => 'C' + k)).map(n => ({nome: n, sym: n + 'USDT', prezzo: 1}));
    const f0 = globalThis.fetch; globalThis.fetch = async () => ({ok: true, json: async () => cl.map((x, k) => Object.assign({market_cap_rank: k + 1}, x))});
    try { await BS.universi.aggiorna(ctx, {fonte: {elencoSimboli: async () => binance}, tok: {}}); } finally { globalThis.fetch = f0; }
    const L = b.universo.lista.map(x => x.nome);
    atteso(L.includes('BTC') && L.includes('SOL') && !L.includes('USDT') && !L.includes('WBTC') && !L.includes('LEO') && !L.includes('NVDAX'), 'filtri della Top sbagliati: ' + L.slice(0, 8));
    atteso(L.length === 96 && b.universo.lista.find(x => x.sym === 'SOLUSDT').mint, 'Top 100 sbagliata: ' + L.length);
    b.universo.top200 = true; await BS.universi.aggiorna(ctx, {fonte: {elencoSimboli: async () => binance}, tok: {}});
    atteso(b.universo.lista.length > 150, 'con 101–200 la lista doveva crescere: ' + b.universo.lista.length);
    const eco = BS.UNIVERSI.eco.lista.map(x => x.nome);
    atteso(['PUMP', 'TRUMP', 'PENGU', 'RENDER'].every(n => eco.includes(n)) && !eco.includes('GRASS') && BS.UNIVERSI.eco.lista.filter(x => String(x.sym).startsWith('sol:')).every(x => x.mint && x.dec), 'nuovi token Solana mancanti nell\'ecosistema');
    return 'Top 100: ' + L.length + ' · Top 200: ' + b.universo.lista.length + ' · ecosistema ' + eco.length + ' token';
  }}
,
  {nome: 'Coda delle richieste (Jupiter, GeckoTerminal): un errore NON blocca le richieste successive; giro interrotto ferma la coda', async fn() {
    const q = BS.dex.coda(1); let errore = null;
    try { await q(async () => { throw new Error('rifiuto'); }); } catch (e) { errore = e.message; }
    const r = await q(async () => 'ok');
    atteso(errore === 'rifiuto' && r === 'ok', 'dopo un errore la coda restava bloccata: ' + r);
    BS.u.giro.c = new AbortController(); BS.u.giro.c.abort(); let e2 = null;
    try { await q(async () => 'no'); } catch (e) { e2 = e.message; } BS.u.giro.c = null;
    atteso(/interrotto/.test(e2 || ''), 'con il giro interrotto la coda doveva fermarsi');
    return 'errore isolato · giro interrotto ferma la coda';
  }},
  {nome: 'Stop dentro i costi: un segnale con stop più vicino di 1,5× i costi di andata e ritorno viene scartato', async fn() {
    const c = BS.prove.piatte(300, 100), {S, ctx} = BS.prove.ambiente({candele: {AUSDT: c}, prezzi: {AUSDT: 100}}), b = BS.prove.bot(S, {strategia: 'trend', tf: '5m'}); S.impostazioni.costi = {feePct: 0.1, slipPct: 0.1, prioUsd: 0};
    await BS.motore.compra(ctx, b, {sym: 'AUSDT', nome: 'A', tf: '5m', sig: {livelli: {tipo: 'prezzo', stop: 99.6, obiettivo: 101}}, atr: 0.2, tCandela: 0, motivo: 'prova'}, 100);
    atteso(!b.posizioni.length && S.log.some(l => /stop dentro i costi/.test(l.testo)), 'stop a −0,5% con costi 0,4% doveva essere scartato');
    return 'scartato';
  }}
,
  {nome: '🧪 Collaudo protezione Jupiter (Jupiter simulato): tutti i passaggi, errori voluti rifiutati, recupero finale e costo', async fn() {
    let now = 1e12, jup = 0n, usdc = 20, ordini = {}, seq = 0; const P = 0.5;
    const dorme = async ms => { now += ms; }, ora = () => now;
    const W = {pubkey: 'Wal1111111111111111111111111111111111111111', firma: async () => new Uint8Array(64)};
    const risp = (st, j) => ({ok: st < 400, status: st, text: async () => JSON.stringify(j)});
    const fetchFn = async (url, init) => {
      const path = url.replace('https://api.jup.ag/trigger/v2', ''), m = init.method, b = init.body ? JSON.parse(init.body) : {};
      if (path === '/auth/challenge') return risp(200, {challenge: 'firma qui'});
      if (path === '/auth/verify') return risp(200, {accessToken: 'T', refreshToken: 'R', expiresAt: new Date(now + 15 * 60e3).toISOString()});
      if (path === '/vault') return risp(200, {vaultPubkey: 'Vault111'});
      if (path === '/deposit/craft') return Number(b.amount) / 1e6 * P < 10 ? risp(400, {error: 'minimum 10 USD'}) : risp(200, {transaction: 'dGVzdA==', requestId: 'd' + (++seq)});
      if (path === '/orders/price' && m === 'POST') { const id = 'o' + (++seq), o = {id, orderType: b.orderType, orderState: 'open', raw: b, amt: BigInt(b.inputAmount), exp: b.expiresAt}; jup -= o.amt; ordini[id] = o;
        if (b.orderType === 'oco' && b.tpPriceUsd <= P) { o.orderState = 'filled'; o.outputAmount = String(Math.round(Number(o.amt) * P * 0.999)); usdc += Number(o.outputAmount) / 1e6; }
        if (b.trailingBps) { o.triggerPriceUsd = P * 0.97; o.highWatermark = P; }
        return risp(200, {id, txSignature: 's', depositConfirmed: true}); }
      const mm = path.match(/^\/orders\/price\/(o\d+)$/);
      if (mm && m === 'PATCH') { if (b.trailingBps) return risp(400, {error: 'cannot convert'}); if (b.tpPriceUsd <= b.slPriceUsd) return risp(400, {error: 'tp must be > sl'}); return risp(200, {id: mm[1]}); }
      const mc = path.match(/^\/orders\/price\/cancel\/(o\d+)$/);
      if (mc) { const o = ordini[mc[1]]; if (!o || o.orderState !== 'open') return risp(400, {error: 'not cancellable'}); o.orderState = 'ready_to_cancel'; return risp(200, {id: o.id, transaction: 'dGVzdA==', requestId: 'c' + o.id}); }
      const mf = path.match(/^\/orders\/price\/confirm-cancel\/(o\d+)$/);
      if (mf) { const o = ordini[mf[1]]; o.orderState = 'cancelled'; jup += o.amt; return risp(200, {id: o.id, txSignature: 'w'}); }
      if (path.startsWith('/orders/history')) { Object.values(ordini).forEach(o => { if (o.orderState === 'open' && o.exp < now) { o.orderState = 'expired'; jup += o.amt; } });
        const act = /state=active/.test(path); return risp(200, {orders: Object.values(ordini).filter(o => act ? ['open', 'ready_to_cancel'].includes(o.orderState) : ['filled', 'cancelled', 'expired'].includes(o.orderState)).map(o => Object.assign({userPubkey: W.pubkey}, o, {amt: undefined, raw: undefined}))}); }
      return risp(404, {error: 'sconosciuto ' + path});
    };
    const esecutore = {saldi: async () => ({usdc, sol: 0.05, conti: [{raw: 5n}]}), invia: async r => { if (r.lato === 'COMPRA') { const q = BigInt(Math.round(r.importo / P * 0.998 * 1e6)); jup += q; usdc -= r.importo; return {stato: 'confermato', fill: {costo: r.importo, prezzo: P / 0.998, qtyRaw: q.toString()}}; }
      const q = BigInt(r.qtyRaw); jup -= q; usdc += Number(q) / 1e6 * P * 0.998; return {stato: 'confermato', fill: {}}; }};
    const rpc = {genesi: async () => BS.reale.GENESIS, contiToken: async () => [{mint: BS.collaudoTrigger.JUP, raw: jup, conto: 'c'}]};
    const tok = {prezzi: async () => ({[BS.collaudoTrigger.JUP]: P})};
    const c0 = BS.reale.controlla, f0 = BS.reale.firma; BS.reale.controlla = async () => ({ok: true, motivi: []}); BS.reale.firma = async b64 => ({b64});
    let R; try { R = await BS.collaudoTrigger.creaCollaudo({wallet: W, rpc, esecutore, tok, chiave: () => 'K', fetchFn, dorme, ora, avanzamento: X => JSON.stringify(X)}).avvia(); } finally { BS.reale.controlla = c0; BS.reale.firma = f0; }
    const es = n => (R.passi.find(p => String(p.n) === n) || {}).esito;
    ['1', '1b', '2', '3', '4', '5', '6', '7', '8a', '8b', '8c', '9', '13', '8d', '10', '11', '12'].forEach(n => atteso(es(n) === 'ok', 'passaggio ' + n + ' non ok: ' + JSON.stringify(R.passi.filter(p => String(p.n) === n))));
    const St = BS.stato.nuovoStato(0); St.collaudo = R; St.x = 5n; const mem = {}; BS.stato.salva({setItem: (k, v) => { mem[k] = v; }, getItem: k => mem[k]}, St, 0);
    atteso(Object.values(mem).some(v => /collaudo/.test(v)), 'il salvataggio dello stato con un BigInt non deve fallire');
    atteso(/^SÌ/.test(R.conclusione) && jup === 0n && R.costi.totale && R.costi.totale.usdc > 0 && R.costi.totale.usdc < 0.2, 'conclusione o recupero sbagliati: ' + R.conclusione + ' · JUP ' + jup + ' · ' + JSON.stringify(R.costi.totale));
    // seconda prova: Jupiter rifiuta la creazione della protezione → il recupero deve rivendere tutti i JUP
    jup = 0n; usdc = 20; ordini = {}; const f1 = fetchFn, rotto = async (url, init) => /\/orders\/price$/.test(url) && init.method === 'POST' ? risp(500, {error: 'errore interno'}) : f1(url, init);
    BS.reale.controlla = async () => ({ok: true, motivi: []}); BS.reale.firma = async b64 => ({b64});
    let R2; try { R2 = await BS.collaudoTrigger.creaCollaudo({wallet: W, rpc, esecutore, tok, chiave: () => 'K', fetchFn: rotto, dorme, ora}).avvia(); } finally { BS.reale.controlla = c0; BS.reale.firma = f0; }
    atteso(jup === 0n && /^NO/.test(R2.conclusione) && R2.passi.some(p => p.n === 'R' && /rivenduti/.test(p.dettaglio)), 'con errore il recupero doveva rivendere i JUP: ' + jup + ' · ' + R2.conclusione);
    return R.passi.length + ' passaggi · ' + R.conclusione.slice(0, 40) + ' · costo ' + R.costi.totale.usdc + ' USDC · con errore: recupero ok';
  }}
,
  {nome: '🛡 Protezione Jupiter nei BOT reali (Jupiter simulato): attivazione, stop che segue il trailing, uscita del bot, esecuzione da Jupiter, scadenza, quantità cambiata, sotto 10 $, errore che rimanda la vendita', async fn() {
    const M = 'Mint1111111111111111111111111111111111111111', USDC = BS.reale.USDC, W = {pubkey: 'Wal1111111111111111111111111111111111111111', firma: async () => new Uint8Array(64)};
    let now = 1e12, seq = 0, rompiCancel = false; const bal = {[M]: 0n}, ord = {}, patch = [];
    const dorme = async ms => { now += ms; }, ora = () => now;
    const risp = (st, j) => ({ok: st < 400, status: st, text: async () => JSON.stringify(j)});
    const fetchFn = async (url, init) => {
      const path = url.replace('https://api.jup.ag/trigger/v2', ''), m = init.method, b = init.body ? JSON.parse(init.body) : {};
      if (path === '/auth/challenge') return risp(200, {challenge: 'x'});
      if (path === '/auth/verify') return risp(200, {accessToken: 'T', refreshToken: 'R', expiresAt: new Date(now + 15 * 60e3).toISOString()});
      if (path === '/deposit/craft') return risp(200, {transaction: 'dGVzdA==', requestId: 'd' + (++seq)});
      if (path === '/orders/price' && m === 'POST') { const id = 'o' + (++seq); bal[b.inputMint] -= BigInt(b.inputAmount); ord[id] = {id, orderState: 'open', inputMint: b.inputMint, initialInputAmount: b.inputAmount, slPriceUsd: b.slPriceUsd, tpPriceUsd: b.tpPriceUsd, expiresAt: b.expiresAt, amt: BigInt(b.inputAmount)}; return risp(200, {id, depositConfirmed: true}); }
      let mm = path.match(/^\/orders\/price\/(o\d+)$/);
      if (mm && m === 'PATCH') { patch.push(b); Object.assign(ord[mm[1]], {slPriceUsd: b.slPriceUsd, tpPriceUsd: b.tpPriceUsd}); return risp(200, {id: mm[1]}); }
      mm = path.match(/^\/orders\/price\/cancel\/(o\d+)$/);
      if (mm) { if (rompiCancel) return risp(500, {error: 'errore interno'}); const o = ord[mm[1]]; if (o.orderState !== 'open') return risp(400, {error: 'not cancellable'}); o.orderState = 'ready_to_cancel'; return risp(200, {transaction: 'dGVzdA==', requestId: 'c'}); }
      mm = path.match(/^\/orders\/price\/confirm-cancel\/(o\d+)$/);
      if (mm) { const o = ord[mm[1]]; o.orderState = 'cancelled'; bal[o.inputMint] += o.amt; return risp(200, {id: o.id}); }
      if (path.startsWith('/orders/history')) { const act = /state=active/.test(path); return risp(200, {orders: Object.values(ord).filter(o => act ? ['open', 'ready_to_cancel'].includes(o.orderState) : ['filled', 'cancelled', 'expired'].includes(o.orderState)).map(o => Object.assign({}, o, {amt: undefined}))}); }
      return risp(404, {error: path});
    };
    const rpc = {contiToken: async () => Object.keys(bal).map(k => ({mint: k, raw: bal[k], conto: 'c'}))};
    let vendite = 0; const reale = {reale: true, preflight: async () => '', verifica: async () => ({stato: 'incerto'}),
      invia: async r => { if (r.lato === 'COMPRA') { const q = BigInt(Math.round(r.importo / 2 * 1e6)); bal[M] += q; return {stato: 'confermato', firma: 'f', fill: {costo: r.importo, qty: Number(q) / 1e6, qtyRaw: q.toString(), prezzo: 2}}; }
        const q = BigInt(r.qtyRaw); if (bal[M] < q) return {stato: 'fallito', errore: 'token non nel wallet'}; bal[M] -= q; vendite++; return {stato: 'confermato', firma: 'g', fill: {ricavo: Number(q) / 1e6 * 2, qty: Number(q) / 1e6, prezzo: 2}}; }};
    const {S, ctx} = BS.prove.ambiente({esecutori: {reale}}), b = BS.prove.bot(S, {strategia: 'trend', tf: '1h'}); b.modo = 'reale';
    ctx.protezione = BS.protezione.crea({wallet: () => W, rpc, chiave: () => 'K', fetchFn, dorme, ora});
    const c0 = BS.reale.controlla, f0 = BS.reale.firma; BS.reale.controlla = async () => ({ok: true, motivi: []}); BS.reale.firma = async x => ({b64: x});
    const compra = async usd => BS.ordini.esegui(ctx, b, {lato: 'COMPRA', sym: 'XUSDT', importo: usd, prezzoRif: 2, motivo: 'prova'}, {sig: {livelli: {tipo: 'prezzo', stop: 1.9, obiettivo: 2.3}}, atr: 0.05, mint: M, dec: 6, tf: '1h', strategia: 'trend'});
    const giro = async () => { now += 25e3; await ctx.protezione.giro(ctx, {XUSDT: 2}); };
    try {
      // 1 attivazione dopo l'acquisto
      await compra(20); await giro(); let pos = b.posizioni[0];
      atteso(pos.prot && pos.prot.stato === 'attiva' && ord[pos.prot.id] && bal[M] === 0n, '1 protezione non attivata: ' + JSON.stringify(pos.prot));
      // 2 lo stop su Jupiter segue lo stop della posizione (trailing)
      pos.stop = 1.97; await giro(); atteso(patch.length === 1 && Math.abs(patch[0].slPriceUsd - 1.97) < 1e-9 && pos.prot.sl === 1.97, '2 stop su Jupiter non aggiornato');
      await giro(); atteso(patch.length === 1, '2b aggiornamento ripetuto senza motivo');
      // 3 uscita decisa dal bot: annulla + ritira, poi vende
      await BS.ordini.esegui(ctx, b, {lato: 'VENDI', sym: 'XUSDT', qty: pos.qty, prezzoRif: 2, posId: pos.id, motivo: 'regola'});
      atteso(!b.posizioni.length && vendite === 1 && Object.values(ord).every(o => o.orderState !== 'open'), '3 uscita del bot con protezione non riuscita');
      // 4 Jupiter esegue lo stop da solo: la posizione si chiude nel diario
      await compra(20); await giro(); pos = b.posizioni[0]; const id4 = pos.prot.id;
      Object.assign(ord[id4], {orderState: 'filled', outputAmount: '19500000', events: [{type: 'fill', orderContext: 'stop_loss', outputAmount: '19500000'}]});
      await giro(); const d4 = S.diario[S.diario.length - 1];
      atteso(!b.posizioni.length && d4 && Math.abs(d4.pnl - (19.5 - 20)) < 0.01 && /Jupiter/.test(d4.m), '4 esecuzione di Jupiter non registrata: ' + JSON.stringify(d4));
      // 5 scadenza: i token tornano, la protezione si rimette
      await compra(20); await giro(); pos = b.posizioni[0]; const id5 = pos.prot.id; ord[id5].orderState = 'expired'; bal[M] += ord[id5].amt;
      await giro(); atteso(!pos.prot, '5a dopo la scadenza la protezione doveva ripartire'); await giro();
      atteso(pos.prot && pos.prot.stato === 'attiva' && pos.prot.id !== id5, '5b protezione non rimessa dopo la scadenza');
      // 6 quantità cambiata (parte 2 del Rimbalzo lungo): tolgo e rimetto con la quantità nuova
      const id6 = pos.prot.id; bal[M] += 5000000n; pos.qtyRaw = String(BigInt(pos.qtyRaw) + 5000000n); pos.qty += 5; await giro();
      atteso(ord[id6].orderState === 'cancelled' && pos.prot && pos.prot.qtyRaw === pos.qtyRaw && ord[pos.prot.id].initialInputAmount === pos.qtyRaw, '6 protezione non aggiornata alla quantità nuova');
      // 7 Jupiter non risponde all'annullo: la vendita del bot viene RIMANDATA (lo stop su Jupiter resta) e riprova dopo
      rompiCancel = true; const v0 = vendite;
      const r7 = await BS.ordini.esegui(ctx, b, {lato: 'VENDI', sym: 'XUSDT', qty: pos.qty, prezzoRif: 2, posId: pos.id, motivo: 'regola'});
      atteso(r7 === 'fallito' && b.posizioni.length === 1 && vendite === v0 && pos.prot.stato === 'attiva' && S.log.some(l => /vendita rimandata/.test(l.testo)), '7 con errore la vendita doveva essere rimandata');
      rompiCancel = false; await BS.ordini.esegui(ctx, b, {lato: 'VENDI', sym: 'XUSDT', qty: pos.qty, prezzoRif: 2, posId: pos.id, motivo: 'regola'});
      atteso(!b.posizioni.length && vendite === v0 + 1, '7b al secondo tentativo doveva vendere');
      // 8 sotto 10 $: nessuna protezione, con il motivo
      await compra(6); await giro(); pos = b.posizioni[0];
      atteso(pos.prot && pos.prot.stato === 'nessuna' && /10/.test(pos.prot.motivo) && bal[M] > 0n, '8 sotto 10 $ non doveva proteggere');
      // 9 l'app si ferma a metà creazione: al giro dopo l'ordine esistente viene ripreso, non duplicato
      BS.ordini.chiudiPosizione(ctx, b, pos, {ricavo: 6, prezzo: 2, qty: pos.qty}, 'prova'); bal[M] = 0n;
      await compra(20); pos = b.posizioni[0]; const n9 = Object.keys(ord).length; await giro(); const id9 = pos.prot.id; pos.prot = {stato: 'creazione', t: now}; await giro();
      atteso(pos.prot.stato === 'attiva' && pos.prot.id === id9 && Object.keys(ord).length === n9 + 1, '9 ordine ripreso male dopo un arresto a metà');
    } finally { BS.reale.controlla = c0; BS.reale.firma = f0; }
    return 'attiva · stop segue · uscita bot · eseguita da Jupiter · scadenza · quantità · errore rimanda · sotto 10 $ · ripresa';
  }}
,
  {nome: '⏱ Giro abbandonato: quando si risveglia NON vende e NON compra (mai due giri che agiscono insieme)', async fn() {
    const {S, ctx, F} = BS.prove.ambiente({prezzi: {SOLUSDT: 90}}), b = BS.prove.bot(S), H = 3600e3;
    BS.prove.posizione(S, b, {stop: 97});
    const p0 = ctx.fonte.prezzi, C = new AbortController(); BS.u.giro.c = C;
    ctx.fonte.prezzi = async x => { C.abort(); return p0(x); };   // la rete «si sblocca» dopo che il giro è stato abbandonato
    let errore = ''; try { await BS.motore.giro(ctx); } catch (e) { errore = e.message; } finally { BS.u.giro.c = null; }
    atteso(/interrotto/.test(errore) && b.posizioni.length === 1 && !S.log.some(l => /venduto/.test(l.testo)), 'il giro abbandonato ha agito: ' + errore);
    ctx.fonte.prezzi = p0; await BS.motore.giro(ctx);
    atteso(!b.posizioni.length, 'il giro nuovo doveva vendere');
    return 'abbandonato: nessuna azione · nuovo: vende';
  }},
  {nome: '🧩 Giro a pezzi: posizioni sempre, segnali a turno con ripresa, prima le strategie veloci', async fn() {
    const H = 3600e3, c = BS.prove.serie(260, 5), cand = {AUSDT: c, BUSDT: c, CUSDT: c, DUSDT: c};
    const {S, ctx, F} = BS.prove.ambiente({candele: cand, prezzi: {AUSDT: 50, BUSDT: 1, CUSDT: 1, DUSDT: 1}, t: 260 * H + 5000});
    const lento = BS.prove.bot(S, {nome: 'lento', strategia: 'trend', tf: '1h', lista: ['BUSDT', 'CUSDT', 'DUSDT']});
    const vel = BS.prove.bot(S, {nome: 'veloce', strategia: 'capitolazione', tf: '1h', lista: ['AUSDT']});
    lento.soldi.frenoUsd = 1e9; BS.prove.posizione(S, lento, {sym: 'AUSDT', nome: 'A', stop: 60, entry: 70, costo: 70, high: 70, lastCandleT: 259 * H});
    ctx.budgetSegnaliMs = -1;   // tempo dei segnali già finito: ogni bot guarda UNA crypto per giro
    const visti = [], c0 = ctx.fonte.candele; ctx.fonte.candele = async (sym, tf, n) => { visti.push(sym); return c0(sym, tf, n); };
    await BS.motore.giro(ctx);
    atteso(!lento.posizioni.length, 'la posizione sotto lo stop doveva essere venduta anche con il tempo finito');
    const seg = visti.filter((x, k) => k > 0 || x !== 'AUSDT');
    atteso(visti.indexOf('AUSDT', 1) < visti.indexOf('BUSDT') || (visti.indexOf('AUSDT') >= 0 && visti.indexOf('AUSDT') < visti.indexOf('BUSDT')), 'il bot veloce doveva cercare per primo: ' + visti.join(','));
    atteso(!visti.includes('CUSDT') && lento._cur === 1, 'doveva fermarsi dopo una crypto e riprendere dalla seconda: ' + visti.join(',') + ' cur ' + lento._cur);
    visti.length = 0; await BS.motore.giro(ctx); atteso(visti.includes('CUSDT') && !visti.includes('DUSDT') && lento._cur === 2, 'secondo giro: doveva guardare C: ' + visti.join(','));
    visti.length = 0; await BS.motore.giro(ctx); atteso(visti.includes('DUSDT') && lento._cur === 0, 'terzo giro: doveva guardare D e ricominciare');
    delete ctx.budgetSegnaliMs; lento._cur = 0; lento.ultimaCandela = {}; visti.length = 0; await BS.motore.giro(ctx);
    atteso(['BUSDT', 'CUSDT', 'DUSDT'].every(x => visti.includes(x)), 'con tempo sufficiente doveva guardare tutte le crypto in un giro');
    return 'posizioni sempre · 1 crypto per giro con ripresa · veloce prima · tutto se c\'è tempo';
  }},
  {nome: '🛑 Prezzo d\'ingresso diverso: lo stop del segnale NON si allarga', async fn() {
    const {S, ctx} = BS.prove.ambiente({prezzi: {SOLUSDT: 100}}), b = BS.prove.bot(S);
    await BS.ordini.esegui(ctx, b, {lato: 'COMPRA', sym: 'SOLUSDT', importo: 50, prezzoRif: 100, motivo: 'prova'},
      {sig: {livelli: {tipo: 'prezzo', stop: 98.5, obiettivo: 101.5}, rrMin: 2}, atr: 1, tf: '1h', strategia: 'rimbalzo', stopPrevisto: 98.5, obiettivoPrevisto: 101.5});
    const p = b.posizioni[0];
    atteso(p && Math.abs(p.stop - 98.5) < 1e-9 && Math.abs(p.obiettivo - 101.5) < 1e-9, 'stop allargato: ' + (p && p.stop));
    return 'stop ' + p.stop + ' (prima sarebbe stato 97)';
  }},
  {nome: '🛡 Bot reale: posizione portata a 10,5 $ per la protezione Jupiter solo se l\'importo pieno lo consentiva, altrimenti salto', async fn() {
    const imp = []; const reale = {reale: true, preflight: async () => '', verifica: async () => ({stato: 'incerto'}),
      invia: async r => { imp.push(r.importo); return {stato: 'confermato', firma: 'f', fill: {costo: r.importo, qty: r.importo / 100, qtyRaw: String(Math.round(r.importo * 1e4)), prezzo: 100}}; }};
    const {S, ctx} = BS.prove.ambiente({esecutori: {reale}, prezzi: {SOLUSDT: 100}}), b = BS.prove.bot(S); b.modo = 'reale'; b.soldi.budget = 100;
    S.impostazioni.reale.protezioneJup = true; S.mercato.btcRibasso = true;
    b.smart = Object.assign(b.smart || {}, {attivo: true, rischioPct: 0, mercatoPct: 71, gruppoMax: 0, impattoPct: 0, frenoGiornoPct: 0});
    const d = {sym: 'SOLUSDT', nome: 'SOL', tf: '1h', sig: {livelli: {tipo: 'prezzo', stop: 97, obiettivo: 106}}, atr: 1, motivo: 'prova'};
    b.soldi.importo = 30; await BS.motore.compra(ctx, b, d, 100);
    atteso(imp.length === 1 && Math.abs(imp[0] - 10.5) < 1e-6 && S.log.some(l => /alzato a 10,5/.test(l.testo)), '30 $ −71% doveva diventare 10,5 $: ' + imp.join(','));
    b.posizioni = []; b.soldi.importo = 5; await BS.motore.compra(ctx, b, d, 100);
    atteso(imp.length === 1 && S.log.some(l => /minimi della protezione Jupiter/.test(l.testo)), 'con 5 $ doveva saltare');
    S.impostazioni.reale.protezioneJup = false; await BS.motore.compra(ctx, b, d, 100);
    atteso(imp.length === 2, 'con la protezione spenta compra anche sotto 10 $');
    return '30 $→8,7 $ alzato a 10,5 $ · 5 $ saltato · protezione spenta: compra';
  }},
  {nome: '⏸ Candele ferme da oltre un mese: pausa di 30 giorni per tutti i bot (una riga sola)', async fn() {
    const H = 3600e3, c = BS.prove.serie(200, 2);
    const {S, ctx, F} = BS.prove.ambiente({candele: {XMRUSDT: c}, prezzi: {}, t: (200 + 40 * 24) * H});
    const a = BS.prove.bot(S, {lista: ['XMRUSDT']}), b2 = BS.prove.bot(S, {lista: ['XMRUSDT']});
    let n = 0; const c0 = ctx.fonte.candele; ctx.fonte.candele = async (...x) => { if (x[0] === 'XMRUSDT') n++; return c0(...x); };
    await BS.motore.giro(ctx); await BS.motore.giro(ctx);
    atteso(S.fermeLunghe && S.fermeLunghe.XMRUSDT > F.t && n === 1 && S.log.filter(l => /30 giorni/.test(l.testo)).length === 1, 'pausa lunga non applicata: richieste ' + n);
    return 'una richiesta, una riga, 30 giorni';
  }}
,
  {nome: '🐻 BTC in ribasso: regola ⚡ rapida (3 chiusure sopra la media 50) e 🐢 lenta (media 200), scelta per bot', async fn() {
    const D = 86400e3, mk = (giorniSopra) => { const c = []; for (let k = 0; k < 260; k++) { const px = k < 260 - giorniSopra ? 100000 - k * 200 : 62000; c.push({t: k * D, o: px, h: px, l: px, c: px, v: 1, ct: k * D + D - 1}); } return c; };
    const prova = async n => {
      const {S, ctx} = BS.prove.ambiente({candele: {BTCUSDT: mk(n)}, t: 260 * D + 5000});
      const a = BS.prove.bot(S), b = BS.prove.bot(S); b.regimeBtc = 'lento';
      await BS.motore.regimeBtc(ctx); return {S, a, b};
    };
    let {S, a, b} = await prova(3);
    atteso(S.mercato.btcRibassoLento === true && S.mercato.btcRibassoRapido === false, '3 chiusure sopra la 50: lenta ribasso, rapida no: ' + JSON.stringify(S.mercato));
    atteso(BS.motore.ribassoDi(a, S) === false && BS.motore.ribassoDi(b, S) === true, 'ogni bot deve usare la sua regola');
    atteso(S.log.some(l => /ribasso lento/.test(l.testo)) && !S.log.some(l => /⚡ ribasso rapido:/.test(l.testo)), 'righe del log sbagliate');
    ({S} = await prova(2));
    atteso(S.mercato.btcRibassoRapido === true, 'con solo 2 chiusure sopra la 50 il ribasso rapido deve restare');
    return 'rapida: finita dopo 3 chiusure · lenta: ancora ribasso · ogni bot la sua';
  }}
,
  {nome: '🐢📈 Trend lento: compra alla PRIMA chiusura sopra il massimo di 20, esce sotto il minimo di 10; 🔄 Rotazione: classifica per salita, tenuta 7 giorni', async fn() {
    const D = 86400e3, c = []; for (let k = 0; k < 120; k++) { const px = k < 100 ? 100 + (k % 5) : 110 + (k - 100) * 2; c.push({t: k * D, o: px - 0.5, h: px + 0.5, l: px - 1, c: px, v: 100, ct: k * D + D - 1}); }
    const A0 = BS.ind.analyze(c), P = BS.strategie.parametri('tartarugaTrend'); let primo = -1, n = 0;
    for (let i = 60; i < 120; i++) { const s = BS.strategie.segnale('tartarugaTrend', BS.strategie.vista(A0, c, i), P); if (s) { n++; if (primo < 0) primo = i; } }
    atteso(primo === 100 && n === 1, 'trend lento: doveva entrare solo alla candela 100, entrate ' + n + ' prima ' + primo);
    const giu = c.slice(0, 120).concat(Array.from({length: 15}, (_, j) => { const px = 148 - j * 3; return {t: (120 + j) * D, o: px + 1, h: px + 1.5, l: px - 1, c: px, v: 100, ct: (120 + j) * D + D - 1}; }));
    const A1 = BS.ind.analyze(giu); let usc = null; for (let i = 120; i < giu.length && !usc; i++) usc = BS.strategie.esci('tartarugaTrend', BS.strategie.vista(A1, giu, i), P);
    atteso(/minimo di 10/.test(usc || ''), 'trend lento: uscita sotto il minimo di 10 mancante');
    // rotazione nel bot: tiene le più salite, tutte valutate anche con il tempo del giro finito, tenuta 7 giorni
    const sale = (r) => Array.from({length: 220}, (_, k) => { const px = 100 * Math.pow(1 + r, k); return {t: k * D, o: px, h: px * 1.01, l: px * 0.99, c: px, v: 100, ct: k * D + D - 1}; });
    const {S, ctx} = BS.prove.ambiente({candele: {AUSDT: sale(0.002), BUSDT: sale(0.01), CUSDT: sale(0.006)}, prezzi: {AUSDT: 100 * Math.pow(1.002, 219), BUSDT: 100 * Math.pow(1.01, 219), CUSDT: 100 * Math.pow(1.006, 219)}, t: 220 * D + 5000});   // 220 giorni: su 1d servono almeno 200 candele
    const b = BS.prove.bot(S, {strategia: 'rotazione', tf: '1d', lista: ['AUSDT', 'BUSDT', 'CUSDT']}); b.soldi.posMax = 1; b.uscite.regola = true; ctx.budgetSegnaliMs = -1;
    await BS.motore.giro(ctx);
    atteso(b.posizioni.length === 1 && b.posizioni[0].sym === 'BUSDT' && b.posizioni[0].maxCandele === 7, 'rotazione: doveva comprare la più salita (B) con tenuta 7: ' + JSON.stringify(b.posizioni.map(p => [p.sym, p.maxCandele])));
    return 'trend lento: 1 entrata, uscita al minimo · rotazione: B (+1%/giorno), 7 giorni';
  }},
  {nome: '🦎🩸 Modalità crollo: BTC −9% in 24h → i Camaleonte guardano SOLO i supporti su 4h e 1d, con ordine limite, anche in pausa BTC; gli altri bot no', async fn() {
    const {S, ctx, F} = BS.prove.ambiente({candele: {SOLUSDT: BS.prove.serie(300, 3)}, prezzi: {SOLUSDT: 100}, btc: -9});
    const cam = BS.prove.bot(S, {nome: 'cam', tf: '1h'}); cam.profilo = {tipo: 'camaleonte'};
    const nor = BS.prove.bot(S, {nome: 'nor', tf: '1h'});
    const visti = [], s0 = BS.strategie.segnale;
    BS.strategie.segnale = (id, A, P) => { visti.push(id + '|' + (A.t != null ? 'x' : '')); return id === 'crollo' ? {score: 1, livello: 90, dimensione: 0.5, livelli: {tipo: 'prezzo', stop: 85, obiettivo: 110}, motivo: 'prova crollo'} : null; };
    const c0 = ctx.fonte.candele, tfs = []; ctx.fonte.candele = async (sym, tf, n) => { tfs.push(tf); return c0(sym, tf, n); };
    try { await BS.motore.giro(ctx); } finally { BS.strategie.segnale = s0; }
    atteso(S.mercato.crolloT && S.log.some(l => /modalità crollo/.test(l.testo)), 'modalità crollo non attivata');
    atteso(cam.ordini.length === 1 && cam.ordini[0].livello === 90 && cam.ordini[0].sig.strategia === 'crollo', 'il Camaleonte doveva mettere un ordine limite sul supporto: ' + JSON.stringify(cam.ordini.map(o => o.livello)));
    atteso(tfs.includes('4h') && tfs.includes('1d'), 'doveva guardare 4h e 1d: ' + tfs.join(','));
    atteso(!nor.ordini.length && !nor.posizioni.length && nor.blocco && /pausa/.test(nor.blocco), 'il bot normale doveva restare in pausa BTC');
    atteso(BS.motore.crolloAttivo(S, F.t + 47 * 3600e3) && !BS.motore.crolloAttivo(S, F.t + 49 * 3600e3), 'durata 48 ore');
    return 'Camaleonte: ordine limite al supporto (4h/1d) · bot normale: in pausa';
  }}
,
  {nome: '⏪ Simulato onesto: app chiusa → la posizione esce al livello dello stop (come su Jupiter), non al prezzo del risveglio', async fn() {
    const H = 3600e3, c = []; for (let k = 0; k < 12; k++) { const lo = k === 6 ? 95 : 99.5, op = k === 6 ? 98.5 : 100; c.push({t: k * H, o: op, h: 100.5, l: lo, c: k >= 6 ? 96 : 100, v: 10, ct: k * H + H - 1}); }
    const {S, ctx, F} = BS.prove.ambiente({candele: {SOLUSDT: c}, prezzi: {SOLUSDT: 90}, t: 12 * H + 5000});
    const b = BS.prove.bot(S); BS.prove.posizione(S, b, {stop: 97, obiettivo: 110, entry: 100, costo: 100, high: 100, t: 2 * H, lastCandleT: 2 * H});
    S.ultimoGiro = F.t - 8 * H;
    await BS.motore.giro(ctx);
    const l = S.log.find(x => /venduto/.test(x.testo)) || {};
    atteso(!b.posizioni.length && /ricostruita/.test(l.testo || '') && /97/.test(l.testo || ''), 'doveva uscire a 97 «ricostruita»: ' + l.testo);
    return l.testo;
  }},
  {nome: '🧪 Lab: scaricamento fallito per la rete → «scaricamento fallito», riprova, e non «nessuna storia»; 🚦 PUMP non trovato ma su Binance → giallo', async fn() {
    const S = BS.config.nuovoStato ? BS.config.nuovoStato() : {impostazioni: BS.config.impostazioniBase ? BS.config.impostazioniBase() : null};
    let prove = 0; const fonte = {storia: async () => { prove++; throw new Error('nessuna risposta'); }, candele: async () => { throw new Error('nessuna risposta'); }};
    const {S: S2} = BS.prove.ambiente({});
    await BS.lab.esegui({S: S2, fonte, strategie: ['trend'], simboli: ['ZZZUSDT'], tfs: ['1h'], ordine: null, ora: () => 1e12, pause: [0, 0]});
    const r = S2.lab.righe[0];
    atteso(prove === 6 && /scaricamento fallito/.test(r.nota) && S2.lab.falliti.includes('ZZZUSDT') && !S2.lab.senzaStoria.includes('ZZZUSDT') && S2.lab.errori['ZZZUSDT|1h'] === 'nessuna risposta', 'Lab: ' + prove + ' prove · ' + r.nota + ' · ' + JSON.stringify(S2.lab.errori));
    atteso(/dopo 3 tentativi: ZZZ 1h \(motivo: nessuna risposta\)/.test(BS.lab.riassunto(S2.lab)), 'riassunto: ' + BS.lab.riassunto(S2.lab));
    const m0 = BS.dex.MAPPA; BS.dex.MAPPA = Object.assign({}, m0, {pumpX: {s: 'PUMPUSDT'}});
    try {
      atteso(BS.antitruffa.valuta(null, {mint: 'pumpX'}).livello === 'giallo' && BS.antitruffa.valuta(null, {mint: 'altro'}).livello === 'rosso', 'semaforo: su Binance doveva essere giallo');
    } finally { BS.dex.MAPPA = m0; }
    return 'Lab: 3 giri di tentativi, motivo salvato · semaforo: giallo se su Binance';
  }},
  {nome: '📊 Ordine limite scappato: si segue anche «e se avessi comprato a mercato»', async fn() {
    const {S, ctx} = BS.prove.ambiente({candele: {SOLUSDT: BS.prove.serie(300, 1)}, prezzi: {SOLUSDT: 120}});
    const b = BS.prove.bot(S);
    b.ordini.push({id: 99, sym: 'SOLUSDT', nome: 'SOL', tf: '1h', livello: 100, p0: 103, t0: ctx.ora(), scade: ctx.ora() + 4 * 3600e3, toccato: false, atr: 2,
      sig: {livelli: {tipo: 'prezzo', stop: 97, obiettivo: 109}}, motivo: 'prova'});
    await BS.motore.giro(ctx);
    const om = (S.ombre || []).filter(o => o.sym === 'SOLUSDT');
    atteso(!b.ordini.length && om.some(o => o.cat === 'scappati') && om.some(o => o.cat === 'scappati → a mercato' && o.attiva && o.p === 103), 'ombre: ' + JSON.stringify(om.map(o => [o.cat, o.attiva, o.p])));
    return 'scappato: seguito al livello e a mercato (103)';
  }}
,
  {nome: '🪞 Specchio: la pagina manda solo le differenze; il motore le applica senza perdere quello che ha fatto nel frattempo', async fn() {
    const {S} = BS.prove.ambiente({}); const b1 = BS.prove.bot(S, {nome: 'A'}), b2 = BS.prove.bot(S, {nome: 'B'});
    S.diario = [{t: 1, p: 1}];
    const base = JSON.parse(JSON.stringify(S)), pag = JSON.parse(JSON.stringify(S)), mot = JSON.parse(JSON.stringify(S));
    // pagina: cambia un'impostazione del bot A, toglie B, aggiunge C, scrive nel diario e nel log
    pag.bots[0].soldi.importo = 77; pag.bots = pag.bots.filter(x => x.nome !== 'B'); pag.bots.push(Object.assign(JSON.parse(JSON.stringify(b1)), {id: 99, nome: 'C'}));
    pag.diario.push({t: 2, p: 2}); pag.log.push({t: 5, testo: 'dalla pagina'}); pag.seq = 3;
    // motore, nel frattempo: compra con A, scrive nel log e nel diario, seq più alto
    mot.bots[0].posizioni.push({id: 50, sym: 'SOLUSDT'}); mot.log.push({t: 6, testo: 'dal motore'}); mot.diario.push({t: 3, p: 3}); mot.seq = 60;
    const ops = BS.specchio.diff(base, pag);
    atteso(!ops.some(o => o.p[0] === 'log'), 'il log non deve passare dallo specchio');
    BS.specchio.applica(mot, ops);
    const A = mot.bots.find(x => x.nome === 'A');
    atteso(A.soldi.importo === 77 && A.posizioni.length === 1, 'A: importo nuovo e posizione del motore conservata');
    atteso(!mot.bots.some(x => x.nome === 'B') && mot.bots.some(x => x.id === 99), 'B tolto, C aggiunto');
    atteso(mot.diario.length === 3 && mot.log.some(l => l.testo === 'dal motore') && mot.seq === 60, 'diario in coda, log e seq del motore intatti: ' + JSON.stringify([mot.diario.length, mot.seq]));
    return ops.length + ' operazioni · niente perso';
  }},
  {nome: '🧠 Motore nel servizio (Node): parte solo dopo il «ciao» della pagina, adotta lo stato più recente, applica le modifiche, salva su file, si ferma con «stop»', async fn() {
    if (typeof require !== 'function' || !BS.creaMotoreNode) return 'solo su Node (prove del computer)';
    const fs = require('fs'), os = require('os'), path = require('path'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aitol-'));
    const {S, ctx} = BS.prove.ambiente({candele: {SOLUSDT: BS.prove.serie(300, 1)}, prezzi: {SOLUSDT: 100}}); BS.prove.bot(S, {nome: 'A'}); S.tSalvato = 5e12;
    const fonte = Object.assign(ctx.fonte, {ping: async () => true, sincOra: async () => {}});
    const posta = [], gestori = {}, canale = {on: (e, f) => { gestori[e] = f; }, post: (e, m) => posta.push(m)};
    const M = BS.creaMotoreNode({canale, dir, fonte, deps: {tok: {}, jup: {}, rpc: {}}, avvia: false});
    try {
      await M.giroOra(); atteso(M.giri === 0, 'prima del ciao non deve fare giri');
      await M.ricevi({tipo: 'ciao', visibile: true, stato: JSON.stringify(S), walletSalvato: ''});
      atteso(M.S.bots.length === 1 && M.S.bots[0].nome === 'A', 'doveva adottare lo stato più recente della pagina');
      for (let k = 0; k < 50 && M.occupato; k++) await new Promise(r => setTimeout(r, 20));
      const st = posta.filter(m => m.tipo === 'stato'); atteso(st.length >= 1, 'doveva mandare lo stato alla pagina');
      const base = JSON.parse(st[st.length - 1].S), pag = JSON.parse(st[st.length - 1].S); pag.bots[0].soldi.importo = 33;
      await M.ricevi({tipo: 'patch', ops: BS.specchio.diff(base, pag)});
      atteso(M.S.bots[0].soldi.importo === 33, 'modifica della pagina non applicata');
      const salvato = JSON.parse(fs.readFileSync(path.join(dir, 'stato', encodeURIComponent(BS.stato.CHIAVE) + '.json'), 'utf8'));
      atteso(salvato.bots[0].soldi.importo === 33, 'stato non salvato su file');
      await M.ricevi({tipo: 'log', bot: M.S.bots[0].id, testo: '▶️ dalla pagina', tipoLog: 'info'}); atteso(M.S.log.some(l => /dalla pagina/.test(l.testo)), 'riga di log della pagina mancante');
      await M.ricevi({tipo: 'stop'}); const g0 = M.giri; await M.giroOra(); atteso(M.giri === g0, 'dopo «stop» non deve fare giri');
      const M2 = BS.creaMotoreNode({canale: {on: () => {}, post: () => {}}, dir, fonte, deps: {tok: {}, jup: {}, rpc: {}}, avvia: false});
      atteso(M2.S.bots[0].soldi.importo === 33, 'al riavvio doveva ritrovare lo stato dal file');
    } finally { M.ferma(); }
    return 'ciao → stato · patch → salvato · stop · riavvio dal file';
  }},
  {nome: '🛟 Motore nuovo: al primo «ciao» prende SEMPRE i bot della pagina (anche senza data di salvataggio, come prima della 2.3.38)', async fn() {
    if (typeof require !== 'function' || !BS.creaMotoreNode) return 'solo su Node (prove del computer)';
    const fs = require('fs'), os = require('os'), path = require('path'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aitol-'));
    const {S, ctx} = BS.prove.ambiente({candele: {SOLUSDT: BS.prove.serie(300, 1)}, prezzi: {SOLUSDT: 100}}); BS.prove.bot(S, {nome: 'Vecchio'}); BS.prove.bot(S, {nome: 'Vecchio 2'}); delete S.tSalvato;
    const fonte = Object.assign(ctx.fonte, {ping: async () => true, sincOra: async () => {}}), canale = {on: () => {}, post: () => {}};
    const M = BS.creaMotoreNode({canale, dir, fonte, deps: {tok: {}, jup: {}, rpc: {}}, avvia: false});
    try {
      M.salva(); atteso(M.S.tSalvato > 0 && !M.S.bots.length, 'il motore nuovo doveva avere uno stato vuoto più «recente»');
      await M.ricevi({tipo: 'ciao', visibile: false, stato: JSON.stringify(S), walletSalvato: ''});
      atteso(M.S.bots.length === 2 && M.S.bots[0].nome === 'Vecchio', 'i bot della pagina sono stati persi: ' + M.S.bots.length);
      // dal secondo «ciao» vale la data: una copia vecchia della pagina non torna indietro
      M.S.bots.pop(); M.salva(); const vecchia = JSON.parse(JSON.stringify(S)); vecchia.tSalvato = 1;
      await M.ricevi({tipo: 'ciao', visibile: false, stato: JSON.stringify(vecchia), walletSalvato: ''});
      atteso(M.S.bots.length === 1, 'una copia più vecchia della pagina non deve sostituire quella del motore');
    } finally { M.ferma(); }
    // recupero: unisci aggiunge i bot con id nuovi e porta con sé le loro operazioni chiuse
    const A = BS.stato.nuovoStato(1), R = BS.stato.nuovoStato(1); A.seq = 50; BS.prove.bot(A, {nome: 'Nuovo'});
    const rb = BS.prove.bot(R, {nome: 'Recuperato'}); R.diario = [{b: rb.id, s: 'trend', tf: '1h', sym: 'SOLUSDT', pnl: 1, pnlPct: 1, t: 5}, {b: 999, pnl: 2, t: 6}];
    const n = BS.stato.unisci(A, R), nb = A.bots.find(b => b.nome === 'Recuperato');
    atteso(n === 1 && nb && nb.id !== rb.id && A.diario.length === 1 && A.diario[0].b === nb.id, 'unisci: ' + JSON.stringify([n, nb && nb.id, A.diario]));
    return 'primo ciao → bot della pagina · poi vince il più recente · recupero con id nuovi';
  }},
  {nome: '📦 Pacchetto: token × strategie = bot in simulazione accesi, massimo 20, risultati per casella, elimina solo i simulati', async fn() {
    const {S} = BS.prove.ambiente({candele: {}, prezzi: {}}), PK = BS.pacchetto, st = PK.strategie().slice(0, 4);
    atteso(!PK.strategie().includes('rotazione'), 'la rotazione (classifica) non ha senso su un token solo');
    const r = PK.crea(S, {tokens: ['SOLUSDT', 'JUPUSDT', 'BONKUSDT', 'WIFUSDT'], strategie: st, tf: 'auto', budget: 50}, 1000);
    atteso(r.bots.length === 16 && S.bots.length === 16, 'dovevano essere 16 bot: ' + S.bots.length);
    atteso(S.bots.every(b => b.modo === 'sim' && b.acceso && b.pacchetto === r.pacchetto.id && b.universo.lista.length === 1 && b.soldi.budget === 50 && !BS.config.controllaBot(b).length), 'bot del pacchetto non validi');
    atteso(new Set(S.bots.map(b => b.universo.lista[0].sym + b.strategia)).size === 16, 'combinazioni doppie');
    const tt = S.bots.find(b => b.strategia === 'tartarugaTrend'); if (tt) atteso(tt.tf === '4h', 'il Trend lento doveva usare il suo timeframe: ' + tt.tf);
    let errore = ''; try { PK.crea(S, {tokens: PK.token().slice(0, 7).map(t => t.sym), strategie: st}, 1); } catch (e) { errore = e.message; }
    atteso(/massimo 20/.test(errore) && S.bots.length === 16, 'oltre 20 bot doveva rifiutare: ' + errore);
    const b0 = S.bots[0]; S.diario = [{b: b0.id, pnl: 2, pnlPct: 4, dur: 2 * 3600e3, t: 2000}, {b: b0.id, pnl: -1, pnlPct: -2, dur: 3600e3, t: 3000}];
    const ra = PK.rapporto(S, r.pacchetto, 1000 + 86400e3), riga = ra.bot.find(x => x.bot === b0.id);
    atteso(riga.operazioni === 2 && riga.pnlUsd === 1 && riga.vincentiPct === 50 && riga.caloMaxUsd === 1 && riga.oreMedieInPosizione === 1.5 && ra.giorni === 1, 'rapporto: ' + JSON.stringify(riga));
    atteso(ra.perStrategia[b0.strategia].operazioni === 2 && Object.keys(ra.perToken).length === 4, 'totali per strategia/token');
    const diag = JSON.parse(BS.diagnosi.crea(S, {ora: 5000})); atteso(diag.pacchetti && diag.pacchetti[0].bot.length === 16, 'il pacchetto deve essere nella diagnosi');
    PK.accendi(S, r.pacchetto.id, false, 1); atteso(S.bots.every(b => !b.acceso), 'spegni tutti');
    S.bots[1].modo = 'reale'; const n = PK.elimina(S, r.pacchetto.id);
    atteso(n === 15 && S.bots.length === 1 && S.bots[0].modo === 'reale' && !S.bots[0].pacchetto && !S.pacchetti.length, 'elimina: doveva restare solo il bot reale, fuori dal pacchetto');
    // il pacchetto creato nella pagina arriva al motore con le operazioni dello specchio
    const base = BS.stato.nuovoStato(1), pag = JSON.parse(JSON.stringify(base)); PK.crea(pag, {tokens: ['SOLUSDT'], strategie: st.slice(0, 2)}, 1);
    const mot = JSON.parse(JSON.stringify(base)); BS.specchio.applica(mot, BS.specchio.diff(base, pag));
    atteso(mot.bots.length === 2 && mot.pacchetti.length === 1 && mot.bots[0].pacchetto === mot.pacchetti[0].id, 'pacchetto non arrivato al motore');
    return '16 bot · tetto 20 · rapporto · diagnosi · spegni · elimina · specchio';
  }},
  {nome: '📦 Pacchetto indipendente: «già in mano» non blocca i bot del pacchetto (in simulazione); tra bot normali sì', async fn() {
    const {S, ctx} = BS.prove.ambiente({candele: {SOLUSDT: BS.prove.serie(300, 1)}, prezzi: {SOLUSDT: 100}});
    const a = BS.prove.bot(S, {nome: 'Normale'}), p1 = BS.prove.bot(S, {nome: 'Pac 1'}), p2 = BS.prove.bot(S, {nome: 'Pac 2'}), n2 = BS.prove.bot(S, {nome: 'Normale 2'});
    p1.pacchetto = p2.pacchetto = 'P1';
    a.posizioni.push({id: 1, sym: 'SOLUSDT', tf: a.tf, qty: 1, costo: 100, entry: 100});
    const c = BS.motore.conflitto;
    atteso(c, 'BS.motore.conflitto non esportato');
    atteso(!c(S, p1, 'SOLUSDT', null, a.tf), 'il bot del pacchetto non doveva essere bloccato dal bot normale');
    p1.posizioni.push({id: 2, sym: 'SOLUSDT', tf: a.tf, qty: 1, costo: 100, entry: 100}); a.posizioni = [];
    atteso(!c(S, p2, 'SOLUSDT', null, a.tf) && !c(S, a, 'SOLUSDT', null, a.tf), 'il pacchetto non deve bloccare né i suoi bot né i bot normali');
    a.posizioni.push({id: 3, sym: 'SOLUSDT', tf: a.tf, qty: 1, costo: 100, entry: 100});
    atteso(/già in mano/.test(c(S, n2, 'SOLUSDT', null, a.tf) || ''), 'tra bot normali la regola resta');
    return 'pacchetto libero · bot normali ancora protetti';
  }},
  {nome: '↗️ Ordine limite sul supporto lontano: non si annulla subito; si annulla solo se il prezzo sale 1 ATR sopra quello di partenza', async fn() {
    const H = 3600e3, c = BS.prove.piatte(200);
    const prova = async prezzo => { const E = BS.prove.ambiente({candele: {SOLUSDT: c}, prezzi: {SOLUSDT: prezzo}}), b = BS.prove.bot(E.S, {ordine: 'limite'}); b.ultimaCandela.SOLUSDT = 1e15;
      b.ordini.push({id: 900, sym: 'SOLUSDT', nome: 'SOL', livello: 95, p0: 100, t0: 199 * H + 1, scade: 1e18, toccato: false, sig: {livelli: {tipo: 'atr', slK: 1.5, tpK: 3}}, atr: 1, stopP: 93.5, tCandela: 198 * H, motivo: 'prova'});
      await BS.motore.giro(E.ctx); return b; };
    let b = await prova(100.5); atteso(b.ordini.length === 1, 'limite 5 ATR sotto il prezzo: non doveva essere annullato subito');
    b = await prova(101.5); atteso(b.ordini.length === 0, 'salito di oltre 1 ATR sopra il prezzo di partenza: doveva annullare');
    return 'resta in attesa · annulla solo se scappa davvero';
  }},
  {nome: '🚪 Lab con uscite diverse: una prova per variante (uscite vere del bot), Holm più severo, confronto, la conferma vale per le uscite provate', async fn() {
    const {S} = BS.prove.ambiente({}), K = BS.prove.serie(2000, 7);
    const fonte = {storia: async () => K, candele: async () => K};
    const b4 = BS.prove.bot(S, {nome: 'Bot 4'}); b4.uscite.trailing.distAtr = 1.3; b4.uscite.pareggio.attivaAtr = 0.74;
    const varianti = [{id: 'base'}, {id: 'soloStopObiettivo'}, {id: 'bot:' + b4.id, nome: 'uscite di «Bot 4»', uscite: BS.u.copia(b4.uscite)}];
    await BS.lab.esegui({S, fonte, strategie: ['trend', 'rottura'], simboli: ['SOLUSDT', 'JUPUSDT'], tfs: ['1h'], ordine: null, ora: () => 1e12, varianti, pause: [0, 0]});
    const R = S.lab.righe;
    atteso(R.length === 6 && S.lab.m === 6 && new Set(R.map(r => r.variante)).size === 3, 'dovevano essere 2 strategie × 3 uscite: ' + R.map(r => r.strat + '/' + r.variante).join(' '));
    const t = R.filter(r => r.strat === 'trend'); atteso(t.some(r => r.nS > 0), 'nessuna operazione');
    atteso(new Set(t.map(r => r.mS.toFixed(6))).size > 1, 'le uscite diverse dovevano dare risultati diversi');
    atteso(R.find(r => r.variante === 'soloStopObiettivo').uscite.pareggio.attivo === false && !R.find(r => r.variante === 'base').uscite, 'uscite salvate nella riga');
    atteso(BS.lab.confrontoUscite(S.lab).length === 2 && BS.lab.confrontoUscite(S.lab)[0].v.length === 3, 'confronto delle uscite');
    // riconoscere la variante di un bot e far valere la conferma solo per le uscite provate
    const nuovo = BS.prove.bot(S, {nome: 'Nuovo'}), senza = BS.prove.bot(S, {nome: 'Senza'}); senza.uscite = BS.lab.usciteDi('soloStopObiettivo');
    atteso(BS.lab.varianteDi(nuovo.uscite) === 'base' && BS.lab.varianteDi(senza.uscite) === 'soloStopObiettivo' && BS.lab.varianteDi(b4.uscite) === null, 'varianteDi');
    const rS = R.find(r => r.strat === 'trend' && r.variante === 'soloStopObiettivo'), rB = R.find(r => r.strat === 'trend' && r.variante === 'base'), rBot = R.find(r => r.strat === 'trend' && r.variante.startsWith('bot:'));
    atteso(BS.lab.valePer(rS, senza) && !BS.lab.valePer(rS, nuovo) && BS.lab.valePer(rB, nuovo) && !BS.lab.valePer(rB, senza) && BS.lab.valePer(rBot, b4) && !BS.lab.valePer(rBot, nuovo), 'valePer');
    R.forEach(r => { r.label = 'scartata'; }); rS.label = 'confermata'; senza.strategia = nuovo.strategia = 'trend'; senza.tf = nuovo.tf = '1h';
    atteso(BS.motore.strategiaConfermata(S, senza) && !BS.motore.strategiaConfermata(S, nuovo), 'la conferma «solo stop e obiettivo» non deve valere per un bot con il pareggio');
    // dal vivo: contano solo le operazioni fatte con le stesse uscite
    rS.base = 'candidata'; rS.tCand = 1; S.diario = Array.from({length: 20}, (_, i) => ({s: 'trend', tf: '1h', sym: 'SOLUSDT', pnlPct: 1 + i % 3, t: 10 + i, b: i < 10 ? senza.id : nuovo.id, uv: i < 10 ? 'soloStopObiettivo' : 'base'}));
    BS.lab.dalVivo(S, rS); atteso(rS.nVivo === 10, 'dal vivo doveva contare 10 operazioni con le stesse uscite: ' + rS.nVivo);
    // Lab automatico: il bot LAB nasce con le uscite della variante
    S.impostazioni.labAuto = true; R.forEach(r => { r.base = r.label = 'scartata'; }); rS.base = rS.label = 'candidata'; rS.crypto = ['SOLUSDT']; S.diario = [];
    const {ctx} = BS.prove.ambiente({}); ctx.S = S; BS.lab.automatico(ctx);
    const lb = S.bots.find(b => b.lab); atteso(lb && lb.lab.variante === 'soloStopObiettivo' && !lb.uscite.pareggio.attivo && !lb.uscite.trailing.attivo && /solo stop e obiettivo/.test(lb.nome), 'bot LAB: ' + (lb && lb.nome));
    return '6 prove · uscite diverse = risultati diversi · confronto · conferma e dal vivo per variante · bot LAB con le uscite giuste';
  }},
  {nome: '🧠 Lab nel motore: parte con un messaggio della pagina, salva il giudizio e manda l\'avanzamento', async fn() {
    if (typeof require !== 'function' || !BS.creaMotoreNode) return 'solo su Node (prove del computer)';
    const fs = require('fs'), os = require('os'), path = require('path'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aitol-'));
    const K = BS.prove.serie(1500, 3), {ctx} = BS.prove.ambiente({candele: {SOLUSDT: K}, prezzi: {SOLUSDT: 100}}), posti = [];
    const fonte = Object.assign(ctx.fonte, {ping: async () => true, sincOra: async () => {}, storia: async () => K}), canale = {on: () => {}, post: (ev, m) => posti.push(m)};
    const M = BS.creaMotoreNode({canale, dir, fonte, deps: {tok: {}, jup: {}, rpc: {}}, avvia: false});
    try {
      await M.ricevi({tipo: 'ciao', visibile: true, stato: null, walletSalvato: ''});
      await M.ricevi({tipo: 'lab', o: {strategie: ['trend'], simboli: ['SOLUSDT'], tfs: ['1h'], varianti: [{id: 'base'}, {id: 'senzaPareggio'}]}});
      for (let i = 0; i < 50 && !(M.S.lab && !M.labProg); i++) await BS.u.dorme(20);
      atteso(M.S.lab && M.S.lab.righe.length === 2 && !M.labProg, 'giudizio del Lab non salvato nel motore');
      atteso(posti.some(m => m.tipo === 'labProg' && m.prog === null) && M.S.log.some(l => /🧪 Lab: 2 prove/.test(l[3] || l.testo || JSON.stringify(l))), 'avanzamento o riga del log mancanti');
      const st = posti.filter(m => m.tipo === 'stato').pop(); atteso(st && st.versione && st.node, 'lo stato deve portare versione e Node');
    } finally { M.ferma(); }
    return 'Lab nel motore · fine → log e stato · versione e Node nello stato';
  }},
  {nome: '📋 Diagnosi del Lab: tutte le prove, dalla migliore, con uscite, errori e confronto', async fn() {
    const {S} = BS.prove.ambiente({}), K = BS.prove.serie(1500, 5), fonte = {storia: async () => K};
    await BS.lab.esegui({S, fonte, strategie: BS.strategie.attive().slice(0, 12), simboli: ['SOLUSDT'], tfs: ['1h', '4h'], varianti: [{id: 'base'}, {id: 'senzaPareggio'}], ora: () => 1e12, pause: [0, 0]});
    const n = S.lab.righe.length; atteso(n > 30, 'servono più di 30 prove per la prova: ' + n);
    S.lab.errori = {'ZZZUSDT|1d': 'nessuna risposta'};
    const L = JSON.parse(BS.diagnosi.crea(S, {ora: 1e12})).lab;
    atteso(L.righe.length === n && L.prove === n, 'la diagnosi deve avere tutte le ' + n + ' prove: ' + L.righe.length);
    const vere = L.righe.filter(r => r.g !== 'pochi dati'), pd = L.righe.findIndex(r => r.g === 'pochi dati');
    atteso(vere.every((r, i) => i === 0 || (vere[i - 1].tV ?? -99) >= (r.tV ?? -99)), 'prove non ordinate dalla migliore');
    atteso(pd === -1 || L.righe.slice(pd).every(r => r.g === 'pochi dati'), 'le prove con pochi dati devono stare in fondo');
    atteso(L.righe[0].u && L.righe[0].g && 'mV' in L.righe[0] && L.errori['ZZZUSDT|1d'] === 'nessuna risposta' && Array.isArray(L.confrontoUscite), 'campi mancanti');
    return n + ' prove tutte presenti · ordinate · errori · confronto';
  }},
  {nome: '🧠 Strategia di Claude: compra la pausa di una crypto più forte di BTC, solo alla ripartenza; niente dati dal futuro', async fn() {
    const D = 86400e3, c = [], b = []; let p = 100;
    for (let i = 0; i < 200; i++) { const o = p; p *= 1.006; c.push({t: i * D, o, h: Math.max(o, p) * 1.01, l: Math.min(o, p) * 0.99, c: p, v: 1000}); b.push({t: i * D, c: 50000}); }
    for (let i = 200; i < 205; i++) { const o = p; p *= 0.985; c.push({t: i * D, o, h: o * 1.003, l: p * 0.995, c: p, v: 900}); b.push({t: i * D, c: 50000}); }
    const o = p; p = c[204].h * 1.01; c.push({t: 205 * D, o, h: p * 1.004, l: o * 0.998, c: p, v: 1500}); b.push({t: 205 * D, c: 50000});
    const P = BS.strategie.parametri('claude'), rif = BS.strategie.mappaRif(b), A0 = BS.ind.analyze(c);
    const sig = BS.strategie.segnale('claude', BS.strategie.vista(A0, c, 205, rif), P);
    atteso(sig && sig.livelli.stop < c[205].c && sig.livelli.obiettivo > c[205].c && /più forte di BTC/.test(sig.motivo), 'doveva comprare alla ripartenza: ' + JSON.stringify(sig));
    const r = (sig.livelli.obiettivo - c[205].c) / (c[205].c - sig.livelli.stop); atteso(Math.abs(r - 2.5) < 0.01, 'obiettivo a 2,5 volte il rischio: ' + r);
    atteso(!BS.strategie.segnale('claude', BS.strategie.vista(A0, c, 204, rif), P), 'durante la pausa (senza ripartenza) non deve comprare');
    atteso(!BS.strategie.segnale('claude', BS.strategie.vista(A0, c, 205, null), P), 'senza i dati di BTC non deve comprare');
    const bForte = b.map((x, i) => ({t: x.t, c: 50000 * Math.pow(1.01, i)}));
    atteso(!BS.strategie.segnale('claude', BS.strategie.vista(A0, c, 205, BS.strategie.mappaRif(bForte)), P), 'se BTC è salito di più non deve comprare');
    // niente dati dal futuro: stesso segnale calcolando solo con le candele fino a quel giorno
    const cut = c.slice(0, 206), s2 = BS.strategie.segnale('claude', BS.strategie.vista(BS.ind.analyze(cut), cut, 205, rif), P);
    atteso(s2 && s2.livelli.stop === sig.livelli.stop, 'segnale diverso con le sole candele passate');
    atteso(BS.strategie.esci('claude', Object.assign(BS.strategie.vista(A0, c, 205, rif), {close: 1}), P) === 'sotto la media 50', 'uscita sotto la media 50');
    // nel Lab: scarica anche BTC 1d e passa la forza relativa; nel pacchetto: c'è
    const {S} = BS.prove.ambiente({}), chiesti = [], fonte = {storia: async (sym, tf) => { chiesti.push(sym + '|' + tf); return sym === 'BTCUSDT' ? b.map(x => ({t: x.t, o: x.c, h: x.c, l: x.c, c: x.c, v: 1})) : c; }};
    BS.lab.svuotaStoria(); let q = c[205].c;
    for (let i = 206; i < 230; i++) { const o2 = q; q *= 1.01; c.push({t: i * D, o: o2, h: q * 1.005, l: o2 * 0.997, c: q, v: 1000}); b.push({t: i * D, c: 50000}); }
    for (let i = 230; i < 236; i++) { const o2 = q; q *= 0.9; c.push({t: i * D, o: o2, h: o2 * 1.001, l: q * 0.99, c: q, v: 3000}); b.push({t: i * D, c: 50000}); }   // poi crolla: la posizione si chiude
    await BS.lab.esegui({S, fonte, strategie: ['claude'], simboli: ['SOLUSDT'], tfs: ['1h'], varianti: [{id: 'base'}], ora: () => 1e12, pause: [0, 0]});
    atteso(chiesti.includes('BTCUSDT|1d') && S.lab.righe[0].tf === '1d' && S.lab.righe[0].nS + S.lab.righe[0].nV >= 1, 'Lab: ' + JSON.stringify(chiesti) + ' ' + JSON.stringify(S.lab.righe[0]));
    atteso(BS.pacchetto.strategie().includes('claude') && BS.pacchetto.tfDi('claude', 'auto') === '1d', 'deve poter entrare nel pacchetto, su 1d');
    // 🤖 bot dalla riga del Lab: simulazione, stesse uscite e stesse crypto del Lab
    S.lab.righe[0].variante = 'soloStopObiettivo'; S.lab.righe[0].uscite = BS.lab.usciteDi('soloStopObiettivo'); S.lab.righe[0].label = 'debole';
    const nb = BS.lab.botDaRiga(S, S.lab.righe[0], 5);
    atteso(nb.modo === 'sim' && nb.acceso && nb.strategia === 'claude' && nb.tf === '1d' && !nb.uscite.pareggio.attivo && nb.universo.lista.map(x => x.sym).join() === 'SOLUSDT' && !nb.lab, 'bot dalla riga: ' + JSON.stringify([nb.modo, nb.tf, nb.universo.lista]));
    return 'compra alla ripartenza · rischio/obiettivo 2,5 · filtro BTC · niente futuro · Lab · pacchetto · bot dalla riga';
  }},
  {nome: '📚 Lab: uscite uguali provate una volta, prove dei giri precedenti conservate; 🕐 timeframe non accettato corretto', async fn() {
    const {S} = BS.prove.ambiente({}), K = BS.prove.serie(1500, 9), fonte = {storia: async () => K};
    const b1 = BS.prove.bot(S, {nome: 'Bot 1'}); b1.uscite = BS.lab.usciteDi('base');
    // giro 1: trend e rottura con 2 uscite; giro 2: solo trend, con «uscite di Bot 1» uguali a quelle di base
    await BS.lab.esegui({S, fonte, strategie: ['trend', 'rottura'], simboli: ['SOLUSDT'], tfs: ['1h'], varianti: [{id: 'base'}, {id: 'soloStopObiettivo'}], ora: () => 1000, pause: [0, 0]});
    atteso(S.lab.righe.length === 4 && S.lab.righe.every(r => r.tLab === 1000), 'giro 1: ' + S.lab.righe.length);
    await BS.lab.esegui({S, fonte, strategie: ['trend'], simboli: ['SOLUSDT'], tfs: ['1h'], varianti: [{id: 'base'}, {id: 'bot:' + b1.id, nome: 'uscite di «Bot 1»', uscite: BS.u.copia(b1.uscite)}], ora: () => 2000, pause: [0, 0]});
    const L = S.lab;
    atteso(L.m === 1 && L.rifatte === 1 && L.doppie.length === 1 && L.doppie[0].uguali[0] === 'uscite di «Bot 1»', 'le uscite uguali dovevano essere provate una volta sola: ' + JSON.stringify([L.m, L.doppie]));
    atteso(L.righe.length === 4 && L.tenute === 3, 'dovevano restare le 3 prove del giro 1 non rifatte: ' + L.righe.length + '/' + L.tenute);
    const tr = L.righe.find(r => r.strat === 'trend' && r.variante === 'base'), vec = L.righe.find(r => r.strat === 'rottura' && r.variante === 'soloStopObiettivo');
    atteso(tr.tLab === 2000 && tr.mLab === 1 && vec && vec.tLab === 1000 && vec.mLab === 4, 'date e numero di prove per giro');
    const rr = BS.lab.riassunto(L); atteso(/^🧪 Lab: 1 prove/.test(rr) && /uscite uguali provate una volta: uscite di «Bot 1» = uscite di base/.test(rr) && /3 prove dei giri precedenti conservate/.test(rr), 'riassunto: ' + rr);
    const D = JSON.parse(BS.diagnosi.crea(S, {ora: 3000})).lab; atteso(D.conservate === 3 && D.righe.filter(r => r.giro).length === 3, 'diagnosi: prove conservate con la data del giro');
    // timeframe: 🧠 Claude solo 1d
    const bc = BS.prove.bot(S, {nome: 'C'}); bc.strategia = 'claude'; bc.tf = '4h';
    atteso(BS.config.sistemaTf(bc) === '4h' && bc.tf === '1d' && BS.config.sistemaTf(bc) === null, 'sistemaTf');
    const S2 = BS.stato.nuovoStato(1), b2 = BS.prove.bot(S2, {nome: 'Bot 25'}); b2.strategia = 'claude'; b2.tf = '4h';
    const S3 = BS.stato.completa(JSON.parse(JSON.stringify(S2)));
    atteso(S3.bots[0].tf === '1d' && S3.log.some(l => /timeframe 4h non accettato/.test(l.testo)), 'al caricamento il bot su 4h doveva passare a 1d con una riga nel log');
    return 'doppie unite · storico · date · riassunto · diagnosi · timeframe corretto';
  }},
  {nome: '🩸 In ₿ pausa il bot «Supporto nel crollo» lavora (ordine limite), gli altri no; la pausa è scritta una volta sola, non una riga per bot', async fn() {
    const {S, ctx} = BS.prove.ambiente({candele: {SOLUSDT: BS.prove.serie(300, 3)}, prezzi: {SOLUSDT: 100}, btc: -4});
    const cr = BS.prove.bot(S, {nome: 'crollo', tf: '4h'}); cr.strategia = 'crollo';   // impostato a mercato, come il Bot 3: deve usare comunque il limite
    const altri = [1, 2, 3, 4, 5].map(i => BS.prove.bot(S, {nome: 'n' + i, tf: '1h'}));
    const s0 = BS.strategie.segnale;
    BS.strategie.segnale = (id, A, P) => id === 'crollo' ? {score: 1, livello: 90, dimensione: 0.5, livelli: {tipo: 'prezzo', stop: 85, obiettivo: 110}, motivo: 'prova crollo'} : null;
    try { await BS.motore.giro(ctx); } finally { BS.strategie.segnale = s0; }
    atteso(cr.ordini.length === 1 && !cr.blocco, 'il bot del crollo doveva mettere l\'ordine limite anche in pausa: ' + JSON.stringify([cr.blocco, cr.ordini.length]));
    atteso(altri.every(b => /₿ pausa/.test(b.blocco || '') && !b.ordini.length && !b.posizioni.length), 'gli altri bot dovevano restare in pausa');
    atteso(S.log.filter(l => /nuovi acquisti fermi/.test(l.testo)).length === 0 && S.log.filter(l => /⏸ ₿ pausa/.test(l.testo)).length === 1, 'la pausa doveva essere scritta una volta sola: ' + S.log.map(l => l.testo).join(' | '));
    return 'crollo lavora in pausa · altri fermi · una riga sola nel log';
  }},
  {nome: '🩸 Quasi crolli: discesa vicina alla soglia o supporto non adatto → motivo salvato per la diagnosi (una riga per crypto e candela)', async fn() {
    const c = BS.prove.serie(300, 4), A0 = BS.ind.analyze(c), P = BS.strategie.parametri('crollo');
    let trovati = 0, motivi = new Set();
    for (let i = 100; i < 299; i++) { const A = BS.strategie.vista(A0, c, i); const sig = BS.strategie.segnale('crollo', A, P); if (!sig && A._scarto) { trovati++; motivi.add(A._scarto.motivo.split(' ')[0]); atteso(A._scarto.giu >= P.crolloK * 2 / 3, 'registrato un caso troppo lontano dal crollo'); } }
    atteso(trovati > 0, 'nessun quasi crollo su una serie mossa');
    const {S, ctx} = BS.prove.ambiente({candele: {SOLUSDT: c}, prezzi: {SOLUSDT: c[299].c}});
    [1, 2].forEach(i => { const b = BS.prove.bot(S, {nome: 'cr' + i, tf: '1h'}); b.strategia = 'crollo'; });
    const s0 = BS.strategie.segnale; BS.strategie.segnale = (id, A) => { A._scarto = {giu: 2.5, motivo: 'discesa 2.5 ATR, ne servono 3'}; return null; };
    try { await BS.motore.giro(ctx); } finally { BS.strategie.segnale = s0; }
    atteso(S.quasiCrolli && S.quasiCrolli.length === 1 && S.quasiCrolli[0].sym === 'SOLUSDT', 'doveva esserci una riga sola (due bot, stessa candela): ' + JSON.stringify(S.quasiCrolli));
    const D = JSON.parse(BS.diagnosi.crea(S, {ora: 1})); atteso(D.quasiCrolli[0].scartata === 'discesa 2.5 ATR, ne servono 3' && D.quasiCrolli[0].discesaAtr === 2.5, 'quasi crolli nella diagnosi');
    return trovati + ' quasi crolli sulla serie (' + Array.from(motivi).join(', ') + ') · una riga per candela · diagnosi';
  }},
  {nome: '📚 Storico del Lab: le vecchie righe con uscite uguali a una variante appena provata vengono tolte', async fn() {
    const {S} = BS.prove.ambiente({}), K = BS.prove.serie(1500, 9), fonte = {storia: async () => K};
    const b1 = BS.prove.bot(S, {nome: 'Bot 1'}); b1.uscite = BS.lab.usciteDi('base');
    await BS.lab.esegui({S, fonte, strategie: ['trend'], simboli: ['SOLUSDT'], tfs: ['1h'], varianti: [{id: 'bot:' + b1.id, nome: 'uscite di «Bot 1»', uscite: BS.u.copia(b1.uscite)}, {id: 'soloStopObiettivo'}], ora: () => 1000, pause: [0, 0]});
    atteso(S.lab.righe.some(r => r.variante === 'bot:' + b1.id), 'giro 1');
    await BS.lab.esegui({S, fonte, strategie: ['trend'], simboli: ['SOLUSDT'], tfs: ['1h'], varianti: [{id: 'base'}], ora: () => 2000, pause: [0, 0]});
    atteso(!S.lab.righe.some(r => r.variante === 'bot:' + b1.id) && S.lab.righe.some(r => r.variante === 'soloStopObiettivo') && S.lab.righe.length === 2, 'la vecchia riga «uscite di Bot 1» (= base) doveva sparire: ' + S.lab.righe.map(r => r.variante).join(','));
    return 'doppione tolto · altre righe conservate';
  }},
  {nome: '🎯 Trailing e pareggio dal vivo: niente uscite «fantasma» col minimo di una candela venuto PRIMA del rialzo; uscita vera quando il prezzo scende dopo', async fn() {
    const H = 3600e3, T1 = 1000 * H, c = [];
    for (let i = 900; i < 1000; i++) c.push({t: i * H, o: 100, h: 100.3, l: 99.7, c: 100, v: 1, ct: (i + 1) * H - 1});
    const S = BS.stato.nuovoStato(0); S.impostazioni.costi = {feePct: 0, slipPct: 0, prioUsd: 0}; S.impostazioni.pausaBtc.attiva = false;
    const b = BS.prove.bot(S, {nome: 'T', tf: '1h'}); b.uscite = BS.lab.usciteDi('base'); b.uscite.regola = false; b.uscite.scadenzaCandele = 0;
    b.uscite.pareggio.attivaAtr = 1; b.uscite.trailing.attivaAtr = 2; b.uscite.trailing.distAtr = 1.5;
    b.posizioni.push({id: 77, sym: 'SOLUSDT', nome: 'SOL', tf: '1h', strategia: 'trend', qty: 1, entry: 100, costo: 100, t: T1 - H / 2, tCandela: T1 - 2 * H, lastCandleT: 0, stop: 98, stop0: 98, obiettivo: 110, high: 100, candele: 0, atr0: 1, costoPct: 0.4});
    const F = {t: T1 + 60e3, p: 101.2}, ctx = BS.creaCtx({S, fonte: {ora: () => F.t, candele: async () => c.filter(k => k.ct < F.t), prezzi: async () => ({SOLUSDT: F.p}), btc24h: async () => 0}});
    const pos = b.posizioni[0];
    (S.ultimoGiro = F.t - 20e3, await BS.motore.giro(ctx));   // il prezzo sale a 101,2 durante la candela: lo stop va a pareggio (100,45)
    atteso(pos.pareggioFatto && Math.abs(pos.stop - 100.45) < 1e-9 && pos.stopK === 98 && pos.stopKt === T1, 'pareggio dal vivo: ' + JSON.stringify([pos.stop, pos.stopK, pos.stopKt]));
    c.push({t: T1, o: 100, h: 101.3, l: 99.5, c: 101, v: 1, ct: T1 + H - 1});   // la candela si chiude: il minimo 99,5 era PRIMA del rialzo
    F.t = T1 + H + 10e3; F.p = 101; (S.ultimoGiro = F.t - 20e3, await BS.motore.giro(ctx));
    atteso(b.posizioni.length === 1, 'uscita fantasma: ha venduto col minimo venuto prima del pareggio · ' + S.log.map(l => l.testo).join(' | '));
    atteso(pos.stopK === pos.stop && pos.stopKm === 'pareggio', 'stop di inizio candela aggiornato');
    // il prezzo sale fino a +3 ATR: trailing attivo (stop = massimo − 1,5 ATR)
    F.t = T1 + H + 600e3; F.p = 103; (S.ultimoGiro = F.t - 20e3, await BS.motore.giro(ctx));
    atteso(pos.trailingAttivo && Math.abs(pos.stop - 101.5) < 1e-9, 'trailing: stop ' + pos.stop);
    // la candela successiva scende sotto lo stop di inizio candela (pareggio 100,45): esce, e il motivo è quello di inizio candela
    c.push({t: T1 + H, o: 101, h: 103.1, l: 100.2, c: 100.5, v: 1, ct: T1 + 2 * H - 1});
    F.t = T1 + 2 * H + 10e3; F.p = 100.5; (S.ultimoGiro = F.t - 20e3, await BS.motore.giro(ctx));
    atteso(b.posizioni.length === 0 && S.log.some(l => /venduto SOL/.test(l.testo) && /pareggio/.test(l.testo)), 'doveva uscire a pareggio: ' + S.log.map(l => l.testo).join(' | '));
    // stessa cosa ma prezzo dal vivo sotto lo stop del trailing: esce subito come trailing
    const b2 = BS.prove.bot(S, {nome: 'T2', tf: '1h'}); b2.uscite = BS.u.copia(b.uscite);
    b2.posizioni.push({id: 78, sym: 'SOLUSDT', nome: 'SOL', tf: '1h', strategia: 'trend', qty: 1, entry: 100, costo: 100, t: F.t, tCandela: T1, lastCandleT: 0, stop: 98, stop0: 98, obiettivo: 110, high: 100, candele: 0, atr0: 1, costoPct: 0.4});
    F.p = 103; F.t += 20e3; (S.ultimoGiro = F.t - 20e3, await BS.motore.giro(ctx)); atteso(b2.posizioni[0].trailingAttivo, 'trailing b2');
    F.p = 101.4; F.t += 20e3; (S.ultimoGiro = F.t - 20e3, await BS.motore.giro(ctx));
    atteso(b2.posizioni.length === 0 && S.log.some(l => /T2|venduto SOL/.test(l.testo) && /trailing/.test(l.testo)), 'il trailing dal vivo doveva vendere sotto 101,5');
    return 'nessuna uscita fantasma · pareggio e trailing dal vivo · uscita vera nella candela dopo';
  }},
  {nome: '⏸ ₿ pausa stabile: si accende a −3%, finisce sopra −2,5%, una riga quando si accende e una quando finisce; senza dato resta com\'era', async fn() {
    const {S, ctx, F} = BS.prove.ambiente({candele: {SOLUSDT: BS.prove.serie(300, 3)}, prezzi: {SOLUSDT: 100}, btc: -3.3});
    BS.prove.bot(S, {nome: 'a', tf: '1h'});
    const giro = async v => { F.btc = v; ctx.fonte.btc24h = async () => { if (v === null) throw new Error('rete'); return v; }; await BS.motore.giro(ctx); return S.mercato.pausa; };
    atteso(await giro(-3.3), 'doveva accendersi a −3,3%');
    atteso(await giro(-4.1) && await giro(-2.8), 'a −2,8% deve restare accesa (finisce sopra −2,5%)');
    atteso(await giro(null), 'senza il dato di BTC deve restare com\'era');
    atteso(!(await giro(-2.4)), 'a −2,4% deve finire');
    atteso(!(await giro(-2.9)), 'spenta: a −2,9% non si riaccende (serve −3%)');
    const righe = S.log.filter(l => /₿ pausa|pausa BTC finita/.test(l.testo));
    atteso(righe.length === 2, 'dovevano esserci 2 righe (accesa, finita): ' + righe.map(l => l.testo).join(' | '));
    return 'accesa −3,3 · resta a −4,1 −2,8 e senza dato · finisce −2,4 · 2 righe';
  }},
  {nome: '🧭 Opportunista: usa ogni strategia solo sui timeframe che accetta (Trend lento non su 15m/1h)', async fn() {
    const E = BS.strategie.ELENCO, spia = {}, orig = {}, P = BS.strategie.parametri('opportunista');
    for (const id of Object.keys(E)) if (id !== 'opportunista') { orig[id] = E[id].segnale; E[id].segnale = function (A, K) { spia[id] = (spia[id] || 0) + 1; return orig[id].call(this, A, K); }; }
    const prova = c => { const A0 = BS.ind.analyze(c); Object.keys(spia).forEach(k => delete spia[k]); for (let i = 100; i < c.length - 1; i += 3) BS.strategie.segnale('opportunista', BS.strategie.vista(A0, c, i), P); return Object.assign({}, spia); };
    let s1, s2;
    try {
      const c = BS.prove.serie(400, 11); s1 = prova(c);
      const D = 864e5; s2 = prova(c.map((k, i) => Object.assign({}, k, {t: i * D, ct: i * D + D - 1})));
    } finally { for (const id in orig) E[id].segnale = orig[id]; }
    atteso(Object.keys(s1).length > 0, 'su 1h doveva provare qualche strategia');
    atteso(!s1.tartarugaTrend && !s1.claude && !s1.crollo, 'su 1h non deve usare Trend lento, Claude o Crollo: ' + JSON.stringify(s1));
    atteso(Object.keys(s2).length > 0, 'su 1d doveva provare qualche strategia: ' + JSON.stringify(s2));
    return 'su 1h: ' + Object.keys(s1).join(', ') + ' · su 1d: ' + Object.keys(s2).join(', ');
  }},
  {nome: '🚪 Uscite consigliate: Trend lento, Rotazione e Claude nascono senza pareggio né trailing; le altre come prima; il Lab «di base» non cambia', async fn() {
    const t = BS.config.nuovoBot({strategia: 'tartarugaTrend', tf: '1d'}), r = BS.config.nuovoBot({strategia: 'rotazione', tf: '1d'}), c = BS.config.nuovoBot({strategia: 'claude', tf: '1d'}), n = BS.config.nuovoBot({strategia: 'trend'});
    atteso([t, r, c].every(b => !b.uscite.pareggio.attivo && !b.uscite.trailing.attivo && b.uscite.regola), 'uscite consigliate non applicate');
    atteso(n.uscite.pareggio.attivo && n.uscite.trailing.attivo, 'il Trend deve restare con pareggio e trailing');
    atteso(BS.lab.usciteDi('base').pareggio.attivo && BS.lab.varianteDi(t.uscite) === 'soloStopObiettivo', 'Lab: base invariata, il bot nuovo del Trend lento = «solo stop e obiettivo»');
    const {S} = BS.prove.ambiente({}); S.lab = {righe: [], lista: ['SOLUSDT']};
    const nb = BS.lab.botDaRiga(S, {strat: 'tartarugaTrend', tf: '1d', variante: 'base', label: 'debole'}, 1);
    atteso(nb.uscite.pareggio.attivo, 'il bot dalla riga «uscite di base» deve avere le uscite di base, non quelle consigliate');
    return 'Trend lento · Rotazione · Claude: senza pareggio/trailing · Trend: come prima · Lab coerente';
  }},
  {nome: '🕰 Su 1d niente acquisti su crypto con meno di 200 candele (come il Lab); su 1h nessun limite nuovo', async fn() {
    const D = 864e5, corta = Array.from({length: 150}, (_, k) => { const px = 100 * Math.pow(1.01, k); return {t: k * D, o: px, h: px * 1.01, l: px * 0.99, c: px, v: 100, ct: k * D + D - 1}; });
    const {S, ctx} = BS.prove.ambiente({candele: {NUOVAUSDT: corta}, prezzi: {NUOVAUSDT: corta[149].c}, t: 150 * D + 5000});
    const b = BS.prove.bot(S, {strategia: 'tartarugaTrend', tf: '1d', lista: ['NUOVAUSDT']});
    const s0 = BS.strategie.segnale; let chiesto = 0; BS.strategie.segnale = () => { chiesto++; return {score: 1, livelli: {tipo: 'atr', slK: 1.5, tpK: 3}, motivo: 'prova'}; };
    try { await BS.motore.giro(ctx); } finally { BS.strategie.segnale = s0; }
    atteso(!b.posizioni.length && !chiesto && S.log.some(l => /storia troppo corta su 1d \(150 candele/.test(l.testo)), 'doveva saltare la crypto con 150 giorni: ' + S.log.map(l => l.testo).join(' | '));
    return '150 giorni su 1d: saltata con una riga nel log';
  }},
  {nome: '📌 Ordine limite toccato e in attesa: una riga sola nel log, non una per giro', async fn() {
    const H = 3600e3, c = BS.prove.piatte(200); c[199] = Object.assign({}, c[199], {l: 99.0});
    const E = BS.prove.ambiente({candele: {SOLUSDT: c}, prezzi: {SOLUSDT: 99.8}}), b = BS.prove.bot(E.S, {ordine: 'limite'}); b.ultimaCandela.SOLUSDT = 1e15;
    b.ordini.push({id: 902, sym: 'SOLUSDT', nome: 'SOL', livello: 99.4, t0: 195 * H, scade: E.F.t + 10 * H, toccato: false, sig: {livelli: {tipo: 'atr', slK: 1.5, tpK: 3}}, atr: 1, tCandela: 194 * H, motivo: 'prova'});
    for (const p of [99.8, 99.9, 99.85, 99.95]) { E.F.prezzi.SOLUSDT = p; await BS.motore.giro(E.ctx); }
    const n = E.S.log.filter(l => /toccato, ma il prezzo/.test(l.testo)).length;
    atteso(n === 1 && b.ordini.length === 1, 'righe «toccato, aspetto»: ' + n);
    return '4 giri in attesa → 1 riga';
  }},
  {nome: '🔓 Posizione al sicuro (stop sopra l\'ingresso) non occupa il posto; mai oltre il doppio delle posizioni massime', async fn() {
    const c = BS.prove.piatte(300, 100), {S, ctx} = BS.prove.ambiente({candele: {AUSDT: c}, prezzi: {AUSDT: 100}}), b = BS.prove.bot(S, {strategia: 'trend', tf: '1h'});
    b.soldi.posMax = 1; b.soldi.budget = 1000; b.soldi.importo = 10; b.soldi.frenoUsd = 1e6;
    const z = {id: 99, sym: 'ZUSDT', nome: 'Z', qty: 1, costo: 10, entry: 10, stop: 9, obiettivo: 12, high: 10, t: 0, candele: 0, tf: '1h'}; b.posizioni.push(z);
    const d = {sym: 'AUSDT', nome: 'A', tf: '1h', sig: {livelli: {tipo: 'prezzo', stop: 95, obiettivo: 110}}, atr: 2, tCandela: 0, motivo: 'prova'};
    await BS.motore.compra(ctx, b, d, 100);
    atteso(b.posizioni.length === 1, 'con lo stop sotto l\'ingresso la posizione occupa il posto');
    z.stop = 10.05; await BS.motore.compra(ctx, b, d, 100);
    atteso(b.posizioni.length === 2 && BS.motore.occupati(b) === 1, 'al sicuro: doveva comprare A');
    const w = Object.assign({}, z, {id: 98, sym: 'WUSDT', nome: 'W'}); b.posizioni.push(w); b.posizioni[1].stop = b.posizioni[1].entry * 1.01;   // 3 aperte, tutte al sicuro: oltre il doppio di 1
    await BS.motore.compra(ctx, Object.assign(b, {}), Object.assign({}, d, {sym: 'BUSDT', nome: 'B'}), 100);
    atteso(b.posizioni.length === 3 && S.log.some(l => /posizioni massime \(1 \+ \d al sicuro\)/.test(l.testo)), 'tetto del doppio non rispettato: ' + b.posizioni.length);
    return 'al sicuro non conta · tetto 2× posizioni massime';
  }},
  {nome: '₿ Filtro BTC spento per un bot: in pausa compra e niente taglio con BTC in ribasso; gli altri restano fermi', async fn() {
    const {S, ctx} = BS.prove.ambiente({candele: {SOLUSDT: BS.prove.serie(300, 3)}, prezzi: {SOLUSDT: 100}, btc: -4});
    const off = BS.prove.bot(S, {nome: 'off', tf: '1h'}), on = BS.prove.bot(S, {nome: 'on', tf: '1h'}); off.filtroBtc = false;
    S.mercato.btcRibassoLento = true; S.mercato.btcRibassoRapido = true;
    atteso(BS.motore.ribassoDi(off, S) === false && BS.motore.ribassoDi(on, S) === true, 'ribasso per bot');
    atteso(BS.config.nuovoBot().filtroBtc === true, 'il filtro deve nascere acceso');
    await BS.motore.giro(ctx);
    atteso(!off.blocco && /₿ pausa/.test(on.blocco || ''), 'pausa: ' + JSON.stringify([off.blocco, on.blocco]));
    return 'filtro spento: niente pausa né taglio · acceso: in pausa';
  }},
  {nome: '🔎 Occasioni: crypto salite nel giorno con il perché (comprata, motivi, nessun segnale) e le più salite fuori dalle liste', async fn() {
    const D = 864e5, {S, ctx, F} = BS.prove.ambiente({prezzi: {AUSDT: 100, BUSDT: 10, CUSDT: 5}});
    F.t = 10 * D + 3600e3; const b = BS.prove.bot(S, {nome: 'x', tf: '1h', lista: ['AUSDT', 'BUSDT', 'CUSDT']});
    const fonte = {variazioni24h: async () => [{nome: 'COW', sym: 'COWUSDT', pct: 26, volUsd: 9e6}, {nome: 'A', sym: 'AUSDT', pct: 9, volUsd: 9e6}, {nome: 'PICCOLA', sym: 'PICCOLAUSDT', pct: 40, volUsd: 1e5}]};
    await BS.diagnosi.occGiro(S, {AUSDT: 100, BUSDT: 10, CUSDT: 5}, F.t, fonte);
    BS.diagnosi.occasione(S, 'AUSDT', 'posizioni massime', F.t); BS.diagnosi.occasione(S, 'AUSDT', 'posizioni massime', F.t); BS.diagnosi.occComprata(S, 'BUSDT', F.t);
    await BS.diagnosi.occGiro(S, {AUSDT: 109, BUSDT: 10.6, CUSDT: 5.4}, F.t + 3600e3, fonte);
    const oggi = BS.diagnosi.occRapporto(S).oggi; atteso(oggi.salite.length === 3, 'oggi: ' + JSON.stringify(oggi));
    await BS.diagnosi.occGiro(S, {AUSDT: 108, BUSDT: 10, CUSDT: 5}, 11 * D + 60e3, fonte);
    const g = S.occGiorni[0], A = g.salite.find(x => x.crypto === 'A'), B = g.salite.find(x => x.crypto === 'B'), C = g.salite.find(x => x.crypto === 'C');
    atteso(A && A.perche === 'posizioni massime 2' && Math.round(A.chiusuraPct) === 9, 'A: ' + JSON.stringify(A));
    atteso(B && /comprata 1/.test(B.perche) && C && C.perche === 'nessun segnale delle strategie', 'B/C: ' + JSON.stringify(g.salite));
    atteso(g.fuoriDalleListe && g.fuoriDalleListe.length === 1 && /^COW/.test(g.fuoriDalleListe[0]), 'fuori dalle liste: ' + JSON.stringify(g.fuoriDalleListe));
    atteso(JSON.parse(BS.diagnosi.crea(S)).occasioni.giorni.length === 1, 'occasioni nella diagnosi');
    return 'A: posizioni massime · B: comprata · C: nessun segnale · COW fuori dalle liste';
  }}
);
})(globalThis.BS = globalThis.BS || {});
