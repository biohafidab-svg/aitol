/* m86-ui-reale.js — pagina REALE: wallet del bot (crea / importa / sblocca / blocca / backup), indirizzo di deposito con QR,
   saldi, riserva di SOL per le commissioni, stato del cancello del reale, crypto «orfane» nel wallet (PRENDI IN GESTIONE / VENDI).
   La chiave privata non compare mai nello stato, nei log o nei backup dell'app: solo cifrata in questa memoria del telefono. */
(function (BS) {
'use strict';
const u = BS.u, h = u.esc, UI = BS.ui;
UI.V.re = {saldi: null, tSaldi: 0, errSaldi: '', nuovo: null, mostra: null};
const pw = id => { const el = document.getElementById(id); const v = el ? el.value : ''; if (el) el.value = ''; return v; };

async function aggiornaSaldi(forza) {
  const A = BS.app, R = UI.V.re, bl = BS.wallet.salvato(A.storage); if (!bl) return;
  if (!forza && Date.now() - R.tSaldi < 30e3) return; R.tSaldi = Date.now();
  try {
    const [sol, conti] = await Promise.all([A.deps.rpc.saldoSol(bl.pub), A.deps.rpc.contiToken(bl.pub)]);
    const prima = R.saldi; R.saldi = {sol: Number(sol) / 1e9, usdc: Number(conti.filter(c => c.mint === BS.reale.USDC).reduce((a, c) => a + c.raw, 0n)) / 1e6, conti, t: Date.now()}; R.errSaldi = '';
    if (prima && (R.saldi.usdc > prima.usdc + 0.009 || R.saldi.sol > prima.sol + 1e-6)) { A.ctx.log(null, '📥 deposito ricevuto: ' + (R.saldi.usdc > prima.usdc ? u.usd(R.saldi.usdc - prima.usdc) + ' USDC ' : '') + (R.saldi.sol > prima.sol ? (R.saldi.sol - prima.sol).toFixed(4) + ' SOL' : ''), 'info'); UI.avvisa('📥 deposito arrivato', true); }
  } catch (e) { R.errSaldi = e.message; }
  if (UI.V.pag === 'reale') UI.aggiorna();
}
UI.dopo.push(() => { if (UI.V.pag === 'reale') aggiornaSaldi(false); });

function orfane() {
  const A = BS.app, R = UI.V.re; if (!R.saldi) return [];
  const gestite = new Set(A.S.bots.filter(b => b.modo === 'reale').flatMap(b => b.posizioni.concat(b.inCorso).map(p => p.mint)).filter(Boolean));
  return R.saldi.conti.filter(c => c.raw > 0n && c.mint !== BS.reale.USDC && c.mint !== BS.reale.WSOL && !gestite.has(c.mint));
}

UI.pagine.reale = function () {
  const A = BS.app, S = A.S, bl = BS.wallet.salvato(A.storage), R = UI.V.re, I = S.impostazioni.reale, aperto = BS.motore.realeAperto(S);
  let x = UI.hh('REALE', 'Soldi veri. Il wallet del bot è SOLO su questo telefono, cifrato con la tua password: nessun server lo vede, nessuno custodisce i tuoi soldi. Ogni operazione passa da Jupiter; prima di firmare il bot simula la transazione e la rifiuta se toccherebbe qualcosa che non deve. Nessun guadagno è garantito.');
  // cancello
  x += '<div class="bs-b">' + (aperto ? '<div class="bs-rad"><i class="bs-led"></i><span class="bs-rt">reale APERTO · ' + (I.sbloccoManuale ? 'sblocco manuale' : 'almeno una strategia confermata dal Lab') + '</span></div>'
    : '<div class="bs-rad warn"><i class="bs-led"></i><span class="bs-rt">reale CHIUSO · nessuna strategia confermata dal Lab · sblocco manuale in Impostazioni → Avanzate</span></div>') +
    '<div class="mut" style="font-size:10.5px;margin-top:4px">limiti fissi: budget ≤ ' + BS.reale.LIMITI.budgetMax + ' $ per bot · operazione ≤ ' + BS.reale.LIMITI.quotaOperazioneMax * 100 + '% del budget · slippage ≤ ' + BS.reale.LIMITI.slippageMaxPct + '% · si compra solo tramite indirizzo</div></div>';
  if (!bl) {
    if (R.nuovo) return x + '<div class="bs-b"><h3 class="bs-h3">🔑 SALVA LA CHIAVE ADESSO</h3><div class="bs-gialla" style="color:var(--badv)"><span>Scrivila su carta o salvala in un posto sicuro. Chi ha questa chiave ha i soldi. Se perdi telefono e chiave, i soldi sono persi. Si può importare in Phantom (Importa chiave privata).</span></div>' +
      '<div class="bs-chiave">' + h(R.nuovo.testo) + '</div><div class="bs-riga"><button class="bs-q" data-az="copiaChiave">📋 COPIA</button></div>' +
      '<div class="bs-f" style="margin-top:8px"><label class="bs-lungo"><span class="bs-lt">per controllo, incolla qui la chiave che hai salvato</span><input class="bs-inp" id="wVerif" autocomplete="off" autocapitalize="off"></label></div>' +
      '<button class="bs-hb bs-larga" style="justify-content:center" data-az="wConferma">✓ L\'HO SALVATA: CREA IL WALLET</button><button class="bs-q bs-larga" style="margin-top:6px" data-az="wAnnulla">annulla</button></div>';
    return x + '<div class="bs-b"><h3 class="bs-h3">WALLET DEL BOT</h3><div class="mut" style="font-size:11.5px">Un wallet nuovo, solo per il bot: ci metti solo quello che vuoi rischiare. Non usare il tuo wallet principale.</div>' +
      '<div class="bs-f" style="margin-top:8px"><label class="bs-lungo"><span class="bs-lt">password (almeno 8 caratteri)</span><input class="bs-inp" type="password" id="wPw1" autocomplete="new-password"></label>' +
      '<label class="bs-lungo"><span class="bs-lt">ripeti la password</span><input class="bs-inp" type="password" id="wPw2" autocomplete="new-password"></label></div>' +
      '<button class="bs-hb bs-larga" style="justify-content:center" data-az="wCrea">＋ CREA WALLET NUOVO</button>' +
      UI.sez('wimp', '⬇️ Importa una chiave esistente', '', () => '<div class="bs-f"><label class="bs-lungo"><span class="bs-lt">chiave privata (base58, 64 byte — come «esporta chiave privata» di Phantom)' + UI.qm('Le 12/24 parole non sono supportate. Usa un wallet dedicato al bot.') + '</span><input class="bs-inp" type="password" id="wImp" autocomplete="off"></label></div><button class="bs-q bs-larga" data-az="wImporta">IMPORTA (con la password sopra)</button>') +
      '<div class="mut" style="font-size:10.5px;margin-top:8px">Phantom come firmatario esterno non è incluso: richiede una libreria di cifratura esterna. La chiave del bot però si importa in Phantom, così vedi tutto anche lì.</div></div>';
  }
  const sb = A.wallet, S0 = R.saldi;
  x += '<div class="bs-b"><div class="bs-r"><b>' + (sb ? '🔓' : '🔐') + ' wallet ' + h(u.corto(bl.pub)) + '</b><span class="bs-tags"><span class="bs-tag bs-re">' + (sb ? 'SBLOCCATO' : 'BLOCCATO') + '</span></span></div>' +
    (sb ? '<button class="bs-q bs-larga" style="margin-top:6px" data-az="wBlocca">🔐 BLOCCA</button>'
      : '<div class="bs-f" style="margin-top:6px"><label class="bs-lungo"><span class="bs-lt">password</span><input class="bs-inp" type="password" id="wPw" autocomplete="current-password"></label></div><button class="bs-hb bs-larga" style="justify-content:center" data-az="wSblocca">🔓 SBLOCCA</button><div class="mut" style="font-size:10.5px;margin-top:4px">Bloccato = il bot non può comprare né vendere in reale. Nella pagina web si blocca da solo quando chiudi l\'app.</div>') +
    '<div class="bs-tk" style="margin-top:8px"><div><b>' + (S0 ? S0.usdc.toFixed(2) : '—') + '</b>USDC</div><div><b class="' + (S0 && S0.sol < I.riservaSol ? 'dn' : '') + '">' + (S0 ? S0.sol.toFixed(4) : '—') + '</b>SOL (commissioni)</div><div><b>' + (S0 ? orfane().length : '—') + '</b>orfane</div></div>' +
    (S0 && S0.sol < I.riservaSol ? '<div class="bs-gialla"><span>⚠ SOL sotto la riserva per le commissioni (' + I.riservaSol + '): il bot non compra. Deposita un po\' di SOL.</span></div>' : '') +
    (R.errSaldi ? '<div class="bs-gialla"><span>saldi non letti: ' + h(R.errSaldi) + '</span></div>' : '') +
    '<button class="bs-q bs-larga" style="margin-top:4px" data-az="wSaldi">↻ AGGIORNA SALDI' + (S0 ? ' · ' + UI.fa(Date.now() - S0.t) : '') + '</button>' +
    UI.sez('wdep', '📥 Deposita', 'indirizzo e QR', () => '<div class="mut" style="font-size:11px">Manda <b>USDC</b> (per comprare) e un po\' di <b>SOL</b> (commissioni, almeno ' + I.riservaSol + ') a questo indirizzo, SOLO sulla rete Solana. I saldi si aggiornano da soli ogni 30 secondi con questa pagina aperta.</div>' +
      '<div class="bs-qr">' + BS.qr.svg(bl.pub, 5) + '</div><div class="bs-chiave">' + h(bl.pub) + '</div><button class="bs-q bs-larga" data-az="copiaInd">📋 COPIA INDIRIZZO</button>') +
    UI.sez('worf', '🧩 Crypto orfane', S0 ? orfane().length + '' : '—', () => {
      const L = orfane(); if (!L.length) return '<div class="mut" style="padding:4px">nessuna: ogni crypto nel wallet è seguita da un bot</div>';
      return '<div class="mut" style="font-size:11px">Crypto nel wallet che nessun bot sta seguendo (deposito, ordine rimasto in verifica, vecchie operazioni).</div>' + L.map(c => {
        const nome = BS.nomi['sol:' + c.mint] || (Object.values(BS.UNIVERSI).flatMap(x => x.lista).find(x => x.mint === c.mint) || {}).nome || u.corto(c.mint);
        return '<div class="bs-tr"><span><b>' + h(nome) + '</b></span><span>' + (Number(c.raw) / 10 ** c.dec).toLocaleString('it-IT', {maximumFractionDigits: 6}) + '</span><span class="mut">' + u.corto(c.mint) + '</span></div>' +
          '<div class="bs-riga"><button class="bs-q" data-az="orfanaGestisci" data-mint="' + h(c.mint) + '">PRENDI IN GESTIONE</button><button class="bs-q bs-dg" data-az="orfanaVendi" data-mint="' + h(c.mint) + '">VENDI</button></div>';
      }).join('');
    }) +
    UI.sez('wsic', '🔑 Sicurezza', I.keystore ? 'Keystore' : '', () => (BS.nativo.presente() ? UI.ck('sblocco automatico con il Keystore di Android', 'v:ks', I.keystore, 'Serve al bot in sottofondo: all\'apertura dell\'app il wallet si sblocca da solo, senza password. Il segreto è cifrato con una chiave del telefono che non si può copiare fuori. Attenzione: chi sblocca il tuo telefono e apre AITOL può usare il bot (l\'app non ha una funzione per mandare soldi altrove: solo scambi). Per attivarlo scrivi la password qui sotto.', 'wKeystore') : '') +
      '<div class="bs-f"><label class="bs-lungo"><span class="bs-lt">password</span><input class="bs-inp" type="password" id="wPwS" autocomplete="current-password"></label></div>' +
      '<div class="bs-riga"><button class="bs-q" data-az="wMostra">MOSTRA CHIAVE (backup)</button><button class="bs-q bs-dg" data-az="wElimina">ELIMINA WALLET</button></div>' +
      (R.mostra ? '<div class="bs-chiave">' + h(R.mostra) + '</div><button class="bs-q bs-larga" data-az="wNascondi">nascondi</button>' : '')) + '</div>';
  // 🧪 collaudo degli ordini di protezione Jupiter (solo con il wallet sbloccato)
  if (sb) x += '<div class="bs-b">' + UI.sez('colJ', '🧪 Collaudo protezione Jupiter', UI.V.collaudo && UI.V.collaudo.attivo ? '⏳ in corso' : (S.collaudo ? 'ultimo: ' + h(String(S.collaudo.conclusione || '').split(':')[0]) : 'mai fatto'), () => colSez(S)) + '</div>';
  return x;
};

function colSez(S) {
  const C = UI.V.collaudo, R = C ? C.R : S.collaudo, ico = {ok: '✅', errore: '❌', avviso: '⚠️', info: 'ℹ️'};
  return '<div class="mut" style="font-size:11.5px">Prova in reale con circa ' + BS.collaudoTrigger.IMPORTO + ' $ di JUP: protezione stop + obiettivo su Jupiter, spostamento dello stop, errori voluti, 2 minuti «a telefono spento», trailing di Jupiter, scadenza, esecuzione vera e uscita del bot. Alla fine ritira e rivende tutto e calcola il costo. Durata 10–15 minuti con l\'app aperta.' + UI.qm('Servono circa ' + (BS.collaudoTrigger.IMPORTO + 0.5) + ' USDC e 0,01 SOL nel wallet del bot e la chiave API di Jupiter. Ogni transazione viene controllata con una simulazione prima della firma: esce solo il token previsto. Se qualcosa va storto o premi STOP, il collaudo annulla gli ordini, ritira i token e rivende in USDC. Durante la protezione i JUP stanno nel vault di Jupiter (custodito da Privy), non nel tuo wallet.') + '</div>' +
    (C && C.attivo ? '<button class="bs-q bs-dg bs-larga" style="margin-top:6px" data-az="colStop">■ STOP (recupero)</button>' : '<button class="bs-hb bs-larga" style="justify-content:center;margin-top:6px" data-az="colAvvia">🧪 AVVIA IL COLLAUDO</button>') +
    (R ? '<div style="font-size:11.5px;margin-top:8px;line-height:1.5">' + R.passi.map(p => ico[p.esito] + ' <b>' + h(String(p.n)) + '</b> ' + h(p.titolo) + (p.dettaglio ? ' <span class="mut">· ' + h(p.dettaglio) + '</span>' : '')).join('<br>') +
      (R.conclusione ? '<div class="bs-blu" style="margin-top:6px"><b>Pronto per il reale:</b> ' + h(R.conclusione) + '</div>' : '') + '</div>' +
      (!(C && C.attivo) ? '<button class="bs-q bs-larga" style="margin-top:6px" data-az="colScarica">⬇️ SCARICA IL RESOCONTO</button>' : '') : '');
}
async function venditore() { const A = BS.app; if (!A.wallet) throw new Error('sblocca prima il wallet'); return A.esecutori.reale; }
async function prezzoJup(mint) { const t = await BS.app.deps.tok.perMint(mint); if (!t || !t.prezzo) throw new Error('prezzo non disponibile su Jupiter'); return t; }
Object.assign(UI.azioni, {
  colAvvia: async () => {
    const A = BS.app; if (!A.wallet) { UI.avvisa('Sblocca prima il wallet'); return; }
    if (!(await UI.chiedi({titolo: '🧪 Collaudo con soldi VERI', testo: 'Userà circa ' + BS.collaudoTrigger.IMPORTO + ' $ del wallet del bot: compra JUP, li mette in protezione su Jupiter, prova gli errori e alla fine rivende tutto. Costo previsto: pochi centesimi. Durata 10–15 minuti: tieni l\'app aperta.', ok: 'CONTINUA', rosso: true}))) return;
    if (!(await UI.chiedi({titolo: 'Seconda conferma', testo: 'Confermi il collaudo in reale?', ok: 'AVVIA', rosso: true}))) return;
    const C = BS.collaudoTrigger.creaCollaudo({wallet: A.wallet, rpc: A.deps.rpc, esecutore: A.esecutori.reale, tok: A.deps.tok, chiave: () => A.S.impostazioni.reale.jupKey,
      log: t => A.ctx.log(null, t, 'info'), avanzamento: R => { A.S.collaudo = R; A.salva(); UI.render(); }});
    UI.V.collaudo = {attivo: true, R: C.R, C}; UI.render();
    try { await C.avvia(); } finally { UI.V.collaudo.attivo = false; A.S.collaudo = C.R; A.salva(); UI.render(); }
  },
  colStop: () => { const C = UI.V.collaudo; if (C && C.C) { C.C.ferma(); UI.avvisa('Fermo il collaudo e faccio il recupero…', true); } },
  colScarica: () => { const R = (UI.V.collaudo && UI.V.collaudo.R) || BS.app.S.collaudo; if (!R) return; const ico = {ok: '✅', errore: '❌', avviso: '⚠️', info: 'ℹ️'};
    const t = 'AITOL · collaudo protezione Jupiter · ' + new Date(R.inizio).toLocaleString('it-IT') + '\n\n' + R.passi.map(p => ico[p.esito] + ' ' + p.n + ' ' + p.titolo + (p.dettaglio ? ' — ' + p.dettaglio : '')).join('\n') + '\n\nPronto per il reale: ' + R.conclusione + '\n\nDati: ' + JSON.stringify(R.costi, (k, v) => typeof v === 'bigint' ? v.toString() : v);
    UI.scarica ? UI.scarica('aitol-collaudo-jupiter.txt', t) : UI.info('Resoconto', t); },
  wCrea: async () => {
    const a = pw('wPw1'), b = pw('wPw2'); if (a.length < 8) { UI.avvisa('Password: almeno 8 caratteri'); return; } if (a !== b) { UI.avvisa('Le due password non coincidono'); return; }
    const seg = await BS.wallet.crea(); UI.V.re.nuovo = {seg, testo: u.b58enc(seg), pw: a}; UI.render();
  },
  copiaChiave: async () => { try { await navigator.clipboard.writeText(UI.V.re.nuovo.testo); UI.avvisa('Copiata: incollala subito in un posto sicuro', true); } catch (e) { UI.avvisa('Copia non riuscita: selezionala a mano'); } },
  wAnnulla: () => { if (UI.V.re.nuovo) UI.V.re.nuovo.seg.fill(0); UI.V.re.nuovo = null; UI.render(); },
  wConferma: async () => {
    const N = UI.V.re.nuovo, v = pw('wVerif').trim(); if (!N) return;
    if (v !== N.testo) { UI.avvisa('La chiave incollata non corrisponde: salvala di nuovo e riprova'); return; }
    const bl = await BS.wallet.cifra(N.seg, N.pw); BS.wallet.salva(BS.app.storage, bl); N.seg.fill(0); UI.V.re.nuovo = null;
    BS.app.ctx.log(null, '🔑 wallet del bot creato: ' + u.corto(bl.pub) + ' (chiave cifrata solo su questo telefono)', 'info'); UI.render(); aggiornaSaldi(true);
  },
  wImporta: async () => {
    const t = pw('wImp'), a = pw('wPw1'), b = pw('wPw2');
    if (a.length < 8 || a !== b) { UI.avvisa('Scrivi due volte la stessa password (almeno 8 caratteri) nei campi sopra'); return; }
    let seg; try { seg = await BS.wallet.leggi(t); } catch (e) { UI.avvisa(e.message); return; }
    const bl = await BS.wallet.cifra(seg, a); seg.fill(0); BS.wallet.salva(BS.app.storage, bl);
    BS.app.ctx.log(null, '🔑 wallet importato: ' + u.corto(bl.pub), 'info'); UI.render(); aggiornaSaldi(true);
  },
  wSblocca: async () => {
    const A = BS.app, bl = BS.wallet.salvato(A.storage), p = pw('wPw');
    try { A.wallet = await BS.wallet.sblocca(bl, p); } catch (e) { UI.avvisa(e.message); return; }
    try { const g = await A.deps.rpc.genesi(); if (g !== BS.reale.GENESIS) { A.wallet = null; UI.info('Nodo sbagliato', 'Il nodo RPC impostato non è Solana mainnet: wallet richiuso. Controlla Impostazioni → Avanzate → Reale.'); UI.render(); return; } } catch (e) { UI.avvisa('Nodo RPC non raggiungibile: ' + e.message); }
    A.collegaReale(); A.ctx.log(null, '🔓 wallet sbloccato', 'info'); UI.render(); aggiornaSaldi(true);
    if (A.motore) { try { const sg = await BS.wallet.decifra(bl, p); A.motoreWallet(sg); sg.fill(0); } catch (e) { UI.avvisa('motore nel servizio: ' + e.message); } }   // 🧠 il motore riceve la chiave dentro il telefono
    A.giroOra();
  },
  wBlocca: () => { const A = BS.app; A.wallet = null; A.collegaReale(); A.ctx.log(null, '🔐 wallet bloccato: il reale è fermo', 'info'); UI.render(); },
  wSaldi: () => aggiornaSaldi(true),
  copiaInd: async () => { try { await navigator.clipboard.writeText(BS.wallet.salvato(BS.app.storage).pub); UI.avvisa('Indirizzo copiato', true); } catch (e) { UI.avvisa('Copia non riuscita'); } },
  wMostra: async () => { try { UI.V.re.mostra = await BS.wallet.chiaveBackup(BS.wallet.salvato(BS.app.storage), pw('wPwS')); UI.render(); } catch (e) { UI.avvisa(e.message); } },
  wNascondi: () => { UI.V.re.mostra = null; UI.render(); },
  wKeystore: async () => {
    const A = BS.app, I = A.S.impostazioni.reale, bl = BS.wallet.salvato(A.storage);
    if (I.keystore) { await BS.nativo.ksCancella().catch(() => {}); I.keystore = false; A.ctx.log(null, '🔐 sblocco automatico spento: serve di nuovo la password', 'info'); A.salva(); UI.render(); return; }
    const p = pw('wPwS'); if (!p) { UI.avvisa('Scrivi la password nel campo qui sotto, poi tocca di nuovo'); return; }
    let seg; try { seg = await BS.wallet.decifra(bl, p); } catch (e) { UI.avvisa(e.message); return; }
    if (!await UI.chiedi({titolo: 'Sblocco automatico', testo: 'Il wallet si sbloccherà da solo all\'apertura di AITOL, senza password, così il bot può lavorare in sottofondo.\n\nProteggi il telefono con PIN o impronta.', ok: 'ATTIVA'})) { seg.fill(0); return; }
    try { await BS.nativo.ksSalva(seg, bl.pub); } catch (e) { seg.fill(0); UI.avvisa(e.message); return; }
    seg.fill(0); I.keystore = true; A.ctx.log(null, '🔑 sblocco automatico con il Keystore di Android attivo', 'info'); A.salva(); UI.render();
  },
  wElimina: async () => {
    const A = BS.app, bl = BS.wallet.salvato(A.storage), p = pw('wPwS');
    try { await BS.wallet.decifra(bl, p); } catch (e) { UI.avvisa(e.message); return; }
    if (A.S.bots.some(b => b.modo === 'reale' && (b.posizioni.length || b.inCorso.length))) { UI.avvisa('Ci sono posizioni reali aperte: prima vendile'); return; }
    if (!await UI.chiedi({titolo: '1/2 · Eliminare il wallet?', testo: 'La chiave sparisce da questo telefono. I soldi restano sulla blockchain: li recuperi SOLO con la chiave che hai salvato.', ok: 'HO LA CHIAVE', rosso: true})) return;
    if (!await UI.chiedi({titolo: '2/2 · Conferma', testo: 'Elimino il wallet ' + u.corto(bl.pub) + ' da questo telefono.', ok: 'ELIMINA', rosso: true})) return;
    BS.wallet.cancella(A.storage); if (BS.nativo.presente()) await BS.nativo.ksCancella().catch(() => {}); A.S.impostazioni.reale.keystore = false; A.wallet = null; A.collegaReale(); UI.V.re = {saldi: null, tSaldi: 0, errSaldi: '', nuovo: null, mostra: null};
    A.ctx.log(null, '🗑 wallet eliminato dal telefono', 'avviso'); UI.render();
  },
  orfanaVendi: async el => {
    const A = BS.app, mint = el.dataset.mint, c = orfane().find(x => x.mint === mint); if (!c) return;
    let ex, t; try { ex = await venditore(); t = await prezzoJup(mint); } catch (e) { UI.avvisa(e.message); return; }
    const q = Number(c.raw) / 10 ** c.dec;
    if (!await UI.chiedi({titolo: '1/2 · Vendere ' + (t.simbolo || u.corto(mint)) + '?', testo: 'Vendo tutto (' + q.toLocaleString('it-IT') + ') in USDC tramite Jupiter, valore circa ' + u.usd(q * t.prezzo) + '. Soldi veri.', ok: 'AVANTI', rosso: true})) return;
    if (!await UI.chiedi({titolo: '2/2 · Conferma', testo: 'Vendita reale di ' + (t.simbolo || u.corto(mint)) + '.', ok: 'VENDI', rosso: true})) return;
    const r = await ex.invia({lato: 'VENDI', sym: 'sol:' + mint, mint, dec: c.dec, qty: q, qtyRaw: c.raw.toString(), prezzoRif: t.prezzo, nome: t.simbolo});
    A.ctx.log(null, r.stato === 'confermato' ? '✅ orfana venduta: ' + (t.simbolo || u.corto(mint)) + ' → ' + u.usd(r.fill.ricavo) : r.stato === 'incerto' ? '⏳ vendita orfana in verifica (firma ' + u.corto(r.firma) + '): controlla il saldo tra poco' : '⚠️ vendita orfana non fatta: ' + r.errore, r.stato === 'confermato' ? 'vinta' : 'avviso');
    aggiornaSaldi(true); UI.render();
  },
  orfanaGestisci: async el => {
    const A = BS.app, mint = el.dataset.mint, c = orfane().find(x => x.mint === mint), bots = A.S.bots.filter(b => b.modo === 'reale'); if (!c) return;
    if (!bots.length) { UI.avvisa('Nessun bot in reale a cui affidarla'); return; }
    let t; try { t = await prezzoJup(mint); } catch (e) { UI.avvisa(e.message); return; }
    const b = bots.find(x => !x.posizioni.some(p => p.mint === mint)) || bots[0], q = Number(c.raw) / 10 ** c.dec, U = b.uscite, sym = 'sol:' + mint;
    const cf = BS.motore.conflitto(A.S, b, sym, mint); if (cf) { UI.avvisa(cf); return; }
    if (!await UI.chiedi({titolo: 'Affidare a ' + b.nome + '?', testo: (t.simbolo || u.corto(mint)) + ' (' + q.toLocaleString('it-IT') + ', circa ' + u.usd(q * t.prezzo) + ') diventa una posizione di ' + b.nome + ' con prezzo d\'ingresso = prezzo attuale, stop −' + (U.stop.pct || 3) + '% e obiettivo +' + (U.obiettivo.pct || 4) + '%. Da lì valgono uscite e protezione del bot.', ok: 'AFFIDA'})) return;
    BS.nomi[sym] = t.simbolo || u.corto(mint);
    b.posizioni.push({id: A.S.seq++, sym, nome: BS.nomi[sym], mint, dec: c.dec, qtyRaw: c.raw.toString(), tf: b.tf, strategia: b.strategia, qty: q, entry: t.prezzo, costo: u.r6(q * t.prezzo), t: A.ctx.ora(), tCandela: 0, lastCandleT: A.ctx.ora(),
      stop: t.prezzo * (1 - (U.stop.pct || 3) / 100), stop0: t.prezzo * (1 - (U.stop.pct || 3) / 100), obiettivo: t.prezzo * (1 + (U.obiettivo.pct || 4) / 100), high: t.prezzo, candele: 0, pareggioFatto: false, trailingAttivo: false, ultimo: t.prezzo, firma: null, motivo: 'presa in gestione'});
    A.ctx.log(b, '🧩 ' + BS.nomi[sym] + ' presa in gestione da ' + b.nome + ' a ' + u.prezzo(t.prezzo), 'info'); A.salva(); UI.render();
  }
});
})(globalThis.BS = globalThis.BS || {});
