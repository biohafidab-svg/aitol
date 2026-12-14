/* m81-ui-bot.js — pagina BOT, come aioiii Lite: rettangolo dei totali, card del bot (anello di stato, LED di salute, riga radar con LED,
   tabella live delle posizioni, pillole, Accendi/Spegni, Dettagli con impostazioni e ultime operazioni) + sezione ▌RADAR (m85).
   Ogni cosa in un solo posto: niente posizioni ripetute, niente curve doppie, niente riquadri che ripetono le impostazioni. */
(function (BS) {
'use strict';
const u = BS.u, h = u.esc, UI = BS.ui;
const trovaBot = id => BS.app.S.bots.find(b => String(b.id) === String(id));
const oggiDi = b => b.giorno === new Date(BS.app.ctx.ora()).toLocaleDateString('it-IT') ? (b.pnlGiorno || 0) : 0;
const totale = b => b.pnl + BS.motore.nonRealizzato(b);
const ultimaAttivita = b => { const L = BS.app.S.log; for (let i = L.length - 1; i >= 0; i--) if (L[i].bot === b.id) return L[i].t; return 0; };
const LIVN = k => (BS.LIVELLI[k] || {}).nome || k;

// ---------- riga radar con LED (stessa logica dell'originale: spento / bloccato / errore / lavora / in ascolto) ----------
function rigaRadar(b) {
  const A = BS.app, now = A.ctx.ora(), err = A.ctx.erroriRete(), R = (led, t) => '<div class="bs-rad ' + led + '"><i class="bs-led"></i><span class="bs-rt">' + h(t) + '</span></div>';
  if (!b.acceso && !b.posizioni.length) return R('off', 'spento · si accende solo se lo accendi tu');
  if (b.inCorso.length) return R('warn', 'ordine in verifica su ' + b.inCorso.map(o => o.nome).join(', ') + ' · nuovi ordini su quella crypto fermi, le altre restano sorvegliate');
  if (!b.acceso) return R('warn', 'spento · non compra, ma le ' + b.posizioni.length + ' posizioni aperte restano sorvegliate');
  if (b.blocco && b.blocco !== 'bot spento') return R('warn', 'acquisti bloccati · ' + b.blocco.replace(/^[^\w₿]+/, ''));
  if (err.length) return R('err', 'Binance non raggiungibile (' + err.join(', ') + ') · riprovo da solo');
  const parti = [];
  if (b.ordini.length) { const ex = Math.min(...b.ordini.map(o => o.scade)); parti.push(b.ordini.length + ' ordin' + (b.ordini.length === 1 ? 'e' : 'i') + ' limite in attesa · il primo scade tra ' + UI.durata(ex - now)); }
  if (b.posizioni.length) parti.push(b.posizioni.length + ' posizion' + (b.posizioni.length === 1 ? 'e aperta' : 'i aperte') + ' · aspetto obiettivo o stop');
  if (parti.length) return R('', parti.join(' · '));
  return R('', 'in ascolto · ' + b.universo.lista.length + ' crypto su ' + b.tf + ' · aspetto segnale «' + BS.strategie.ELENCO[b.strategia].nome + '»');
}
// ---------- tabella live (posizioni + ordini limite) ----------
function tabellaLive(b) {
  if (!b.posizioni.length && !b.ordini.length) return '';
  const rig = b.posizioni.map(p => {
    const px = p.ultimo || p.entry, pct = (px / p.entry - 1) * 100, dS = (p.stop / px - 1) * 100, dT = (p.obiettivo / px - 1) * 100;
    const prot = p.trailingAttivo || p.pareggioFatto ? '<span class="bs-prot">🛡</span>' : '';
    return '<div class="bs-lr" data-az="apriGrafico" data-sym="' + h(p.sym) + '"><span class="bs-ls">' + h(p.nome) + '</span><span>' + u.prezzo(px) + '</span><span>' + u.prezzo(p.entry) + ' ' + UI.fq(pct, 1) + '</span>' +
      '<span>' + u.prezzo(p.stop) + ' ' + UI.fq(dS, 0) + prot + '</span><span>' + u.prezzo(p.obiettivo) + ' ' + UI.fq(dT, 0) + '</span><span>' + (p.costo >= 100 ? Math.round(p.costo) : p.costo.toFixed(1)) + '</span></div>';
  }).concat(b.ordini.map(o => {
    const px = BS.app.prezzi[o.sym], pct = px ? (o.livello / px - 1) * 100 : null;
    return '<div class="bs-lr" data-az="apriGrafico" data-sym="' + h(o.sym) + '"><span class="bs-ls">' + h(o.nome) + '</span><span>' + (px ? u.prezzo(px) : '—') + '</span><span>' + u.prezzo(o.livello) + ' ' + UI.fq(pct) + (o.toccato ? ' <span class="yel">✓</span>' : '') + '</span><span class="mu">stop —</span><span class="mu">—</span><span class="mu">—</span></div>';
  }));
  return '<div class="bs-lv"><div class="bs-lr bs-lh"><span class="bs-lw"><i></i>live</span><span>ora</span><span>ingr./limite</span><span>stop</span><span>obiettivo</span><span>USD</span></div>' + rig.join('') + '</div>';
}

// ---------- impostazioni del bot (dentro Dettagli) ----------
function impostazioniBot(b) {
  const id = b.id, B = p => 'bot:' + id + ':' + p, S = b.soldi, U = b.uscite, O = b.ordine, st = BS.strategie.ELENCO[b.strategia];
  const strategia = () => UI.seg(B('strategia'), b.strategia, Object.values(BS.strategie.ELENCO).map(s => [s.id, s.nome])) +
    UI.et('TIMEFRAME', 'Durata di ogni candela. Il bot decide solo quando una candela si chiude.') + UI.seg(B('tf'), b.tf, BS.TF_ELENCO.map(t => [t, t])) +
    UI.et('ORDINE', 'Mercato: compra subito al prezzo attuale. Limite: aspetta che il prezzo scenda al livello; compra solo se, quando lo tocca, il prezzo attuale non supera livello + tolleranza (limite onesto). Contano solo le candele dopo l\'ordine.') +
    UI.seg(B('ordine.tipo'), O.tipo, [['mercato', '🛒 a mercato'], ['limite', '🎯 limite']]) +
    (O.tipo === 'limite' ? '<div class="bs-f">' + (b.strategia === 'rimbalzo' ? '' : UI.campo('distanza (ATR)', B('ordine.distAtr'), O.distAtr, {tipo: 'num', aiuto: 'Il limite sta sotto la chiusura del segnale di questa distanza (ATR = movimento tipico di una candela). Con Rimbalzo il livello è il bordo alto del supporto.'})) +
      UI.campo('tolleranza %', B('ordine.tolPct'), O.tolPct, {tipo: 'num', aiuto: 'Dopo il tocco compra solo se il prezzo attuale è al massimo livello + questa percentuale.'}) +
      UI.campo('scade dopo (candele)', B('ordine.scadenzaCandele'), O.scadenzaCandele, {tipo: 'int'}) + '</div>' : '') +
    UI.et('MODALITÀ', 'SIMULAZIONE: soldi finti, prezzi veri. REALE: compra e vende davvero con il wallet del bot (pagina REALE). Il reale è aperto solo se almeno una strategia è CONFERMATA dal Lab oppure con lo sblocco manuale in Impostazioni → Avanzate. Passare al reale chiede due conferme; tornare alla simulazione si può solo senza posizioni aperte.') +
    '<div class="bs-seg"><button data-az="modoSim" data-bot="' + id + '"' + (b.modo === 'sim' ? ' class="on"' : '') + '>🧪 SIMULAZIONE</button><button data-az="modoReale" data-bot="' + id + '"' + (b.modo === 'reale' ? ' class="on bs-re"' : '') + '>' + (BS.motore.realeAperto(BS.app.S) ? '💰' : '🔒') + ' REALE</button></div>' +
    '<div class="bs-f">' + UI.campo('nome del bot', B('nome'), b.nome, {lungo: true, max: 24}) + '</div>';
  const crypto = () => { const L = b.universo.lista, tipo = b.universo.tipo, sem = BS.app.S.semafori || {};
    const ic = x => String(x.sym).startsWith('sol:') ? (sem[x.mint] ? BS.antitruffa.ICONA[sem[x.mint].livello] : '⏳') + ' ' : '';
    return UI.seg('', tipo, Object.keys(BS.UNIVERSI).map(k => [k, BS.UNIVERSI[k].nome]), 'universo', ' data-bot="' + id + '"') +
      (tipo === 'auto' ? '<div class="bs-blu">🤖 classifica Jupiter «punteggio organico» filtrata (verificate, liquidità ≥ ' + u.usd(BS.universi.FILTRI.auto.liqMin).replace(',00', '') + ', età ≥ ' + BS.universi.FILTRI.auto.etaGiorni + ' giorni) · si rinnova ogni 6 ore' + (b.universo.aggiornato ? ' · ultima ' + UI.fa(BS.app.ctx.ora() - b.universo.aggiornato) : ' · in arrivo') + '</div>' : '') +
      (tipo === 'nate' ? '<div class="bs-gialla"><span>🐣 token nati da ' + BS.universi.FILTRI.nate.oreMin + '–' + BS.universi.FILTRI.nate.oreMax + ' ore: rischio altissimo. ' + (b.modo === 'reale' && !BS.app.S.impostazioni.nateReale ? 'In reale servono lo sblocco apposito e il tetto per token (Avanzate).' : 'Di base solo in simulazione.') + '</span></div>' : '') +
      '<div class="bs-chips">' + (L.length ? L.map(x => '<span' + (String(x.sym).startsWith('sol:') ? ' data-az="semaforo" data-mint="' + h(x.mint) + '"' : '') + '>' + ic(x) + h(x.nome) + '<b data-az="togliCrypto" data-bot="' + id + '" data-sym="' + h(x.sym) + '">✕</b></span>').join('') : '<span class="mut">' + (BS.UNIVERSI[tipo] && BS.UNIVERSI[tipo].dex ? 'in caricamento…' : 'nessuna') + '</span>') + '</div>' +
      '<div class="bs-f" style="margin-top:7px"><label class="bs-lungo"><span class="bs-lt">aggiungi crypto · nome o indirizzo' + UI.qm('Scrivi il nome (es. JUP) o incolla l\'indirizzo (mint). Risultati da Binance e da Jupiter (✓ = verificata). Il bot salva e usa sempre l\'INDIRIZZO, mai il nome: due token possono avere lo stesso nome. Le crypto solo-Solana hanno il semaforo anti-truffa (🟢🟡🔴, tocca per i motivi): con 🔴 il bot non compra.') + '</span>' +
      '<input class="bs-inp" data-cerca="' + id + '" placeholder="es. JUP oppure indirizzo" autocomplete="off" autocapitalize="off"></label></div><div id="sugg' + id + '"></div>'; };
  const soldi = () => UI.seg('', S.livello, Object.keys(BS.LIVELLI).map(k => [k, BS.LIVELLI[k].icona + ' ' + BS.LIVELLI[k].nome]), 'livello', ' data-bot="' + id + '"') +
    '<div class="bs-f">' + UI.campo('budget $', B('soldi.budget'), S.budget, {tipo: 'num', aiuto: 'Soldi massimi che questo bot può impegnare. I guadagni non aumentano l\'esposizione; le perdite la riducono.'}) +
    UI.campo('posizioni max', B('soldi.posMax'), S.posMax, {tipo: 'int', aiuto: 'Posizioni aperte + ordini limite in attesa.'}) + '</div>' +
    UI.seg(B('soldi.importoModo'), S.importoModo, [['fisso', 'importo fisso'], ['rischio', 'in base al rischio %']]) +
    '<div class="bs-f">' + (S.importoModo === 'fisso' ? UI.campo('per operazione $', B('soldi.importo'), S.importo, {tipo: 'num'})
      : UI.campo('rischio per operazione %', B('soldi.rischioPct'), S.rischioPct, {tipo: 'num', aiuto: 'Quanto del budget accetti di perdere se scatta lo stop. L\'importo si calcola dalla distanza dello stop: stop vicino = importo più grande.'})) +
    UI.campo('freno: perdita max $', B('soldi.frenoUsd'), S.frenoUsd, {tipo: 'num', aiuto: 'Se la perdita totale (chiusa + ancora aperta) arriva qui, il bot non compra più. Le uscite continuano sempre.'}) + '</div>' +
    UI.ck('al freno vendi tutto', B('soldi.vendiAlFreno'), S.vendiAlFreno, 'Se acceso, quando scatta il freno vende anche le posizioni aperte.');
  const uscite = () => UI.et('STOP', 'Dalla strategia: ' + (st.id === 'rimbalzo' ? 'sotto la zona di supporto.' : 'a ' + BS.strategie.parametri(st.id, BS.app.S.impostazioni.paramStrategie[st.id]).slK + ' ATR dall\'ingresso.') + ' Oppure una percentuale fissa.') +
    UI.seg(B('uscite.stop.modo'), U.stop.modo, [['strategia', 'dalla strategia'], ['pct', 'percentuale']]) + (U.stop.modo === 'pct' ? '<div class="bs-f">' + UI.campo('stop −%', B('uscite.stop.pct'), U.stop.pct, {tipo: 'num'}) + '</div>' : '') +
    UI.et('OBIETTIVO') + UI.seg(B('uscite.obiettivo.modo'), U.obiettivo.modo, [['strategia', 'dalla strategia'], ['pct', 'percentuale']]) + (U.obiettivo.modo === 'pct' ? '<div class="bs-f">' + UI.campo('obiettivo +%', B('uscite.obiettivo.pct'), U.obiettivo.pct, {tipo: 'num'}) + '</div>' : '') +
    UI.ck('pareggio', B('uscite.pareggio.attivo'), U.pareggio.attivo, 'Quando il guadagno arriva alla soglia, lo stop sale sopra il prezzo di ingresso (costi inclusi). Lo stop non scende mai.') +
    (U.pareggio.attivo ? '<div class="bs-f">' + UI.campo('a +%', B('uscite.pareggio.attivaPct'), U.pareggio.attivaPct, {tipo: 'num'}) + UI.campo('stop a +%', B('uscite.pareggio.livelloPct'), U.pareggio.livelloPct, {tipo: 'num'}) + '</div>' : '') +
    UI.ck('trailing', B('uscite.trailing.attivo'), U.trailing.attivo, 'Dalla soglia in poi lo stop segue il massimo raggiunto alla distanza scelta. Sale soltanto.') +
    (U.trailing.attivo ? '<div class="bs-f">' + UI.campo('si attiva a +%', B('uscite.trailing.attivaPct'), U.trailing.attivaPct, {tipo: 'num'}) + UI.campo('distanza %', B('uscite.trailing.distPct'), U.trailing.distPct, {tipo: 'num'}) + '</div>' : '') +
    '<div class="bs-f">' + UI.campo('tempo max (candele)', B('uscite.scadenzaCandele'), U.scadenzaCandele, {tipo: 'int', aiuto: 'Dopo questo numero di candele esce, se il trailing non sta già proteggendo un guadagno. 0 = spento.'}) +
    UI.campo('pausa dopo l\'uscita (candele)', B('uscite.cooldownCandele'), U.cooldownCandele, {tipo: 'int', aiuto: 'Dopo aver venduto una crypto, aspetta queste candele prima di ricomprarla.'}) + '</div>' +
    (st.esci ? UI.ck('uscita a regola della strategia', B('uscite.regola'), U.regola, st.id === 'trend' ? 'Esce anche quando la media 20 scende sotto la 50 (fine del trend).' : 'Esce anche quando la candela chiude sotto la media 20.') : '');
  return UI.sez('bs' + id, '🎯 Strategia e ordine', h(st.nome) + ' · ' + b.tf, strategia) +
    UI.sez('bu' + id, '🪙 Crypto', b.universo.lista.length + ' · ' + h((BS.UNIVERSI[b.universo.tipo] || {nome: ''}).nome.replace(/^\S+ /, '')), crypto) +
    UI.sez('bm' + id, '💰 Soldi e rischio', u.usd(S.budget) + ' · ' + (S.importoModo === 'fisso' ? u.usd(S.importo) : S.rischioPct + '%'), soldi) +
    UI.sez('bx' + id, '🛡 Uscite e protezione', [U.pareggio.attivo ? 'pareggio' : '', U.trailing.attivo ? 'trailing' : ''].filter(Boolean).join(' · ') || 'solo stop/obiettivo', uscite);
}

function dettagli(b) {
  const err = BS.app.ctx.erroriRete(), sal = err.length ? '🟠 Binance non raggiungibile: ' + err.join(', ') : b.blocco && b.blocco !== 'bot spento' ? '🟡 ' + b.blocco : '🟢 nessun problema rilevato';
  const ops = BS.app.S.log.filter(l => l.bot === b.id).sort((x, y) => y.t - x.t).slice(0, 15);
  return '<div class="bs-det">' + UI.sez('bi' + b.id, '⚙️ Impostazioni · strategia, crypto, soldi, uscite', '', () => impostazioniBot(b), false) +
    '<h3>Salute</h3><div class="mut" style="font-size:12px">' + h(sal) + '</div>' +
    '<h3>Ultime operazioni</h3>' + (ops.length ? ops.map(l => '<div class="bs-op ' + h(l.tipo) + '"><span class="t">' + u.dataOra(l.t) + '</span>' + h(l.testo) + '</div>').join('') : '<div class="mut" style="font-size:12px">ancora niente</div>') +
    '<h3>🗑 Elimina</h3><button class="bs-q bs-dg" data-az="eliminaBot" data-bot="' + b.id + '">🗑 Elimina bot</button></div>';
}

function card(b) {
  const tot = totale(b), oggi = oggiDi(b), now = BS.app.ctx.ora(), lavora = b.posizioni.length || b.ordini.length || b.inCorso.length, err = BS.app.ctx.erroriRete().length;
  const ls = !b.acceso && !b.posizioni.length ? 'off' : lavora ? 'work' : 'listen';
  const hl = !b.acceso ? 'off' : err ? 'h2' : b.blocco && b.blocco !== 'bot spento' ? 'h1' : '';
  const stato = b.acceso ? '<i class="bs-hl ' + hl + '"></i>acceso' : '<i class="bs-hl off"></i>spento';
  const att = b.acceso && b.accesoDa ? '⏱ attivo da ' + UI.durata(now - b.accesoDa) : b.creato > 0 ? 'creato ' + UI.fa(now - b.creato) : '';
  const ap = UI.aperta('det' + b.id, false);
  return '<div class="bs-card' + (b.acceso ? '' : ' bs-spento') + '"><div class="bs-r"><b><i class="bs-anello" data-lv="man" data-ls="' + ls + '"></i>' + h(b.nome) + '<i class="bs-dir">▲</i></b>' +
    '<span class="bs-tags">' + (b.modo === 'reale' ? '<span class="bs-tag bs-re">REALE</span>' : '<span class="bs-tag">SIM</span>') + '<span class="bs-tag bs-man">MAN</span></span>' +
    '<span class="bs-stato">' + stato + '</span>' + (att ? '<span class="bs-attivo">' + att + '</span>' : '') +
    '<span class="bs-tkl">oggi <span class="' + UI.k(oggi) + '">' + UI.n(oggi) + '</span> · totale <span class="' + UI.k(tot) + '">' + UI.n(tot) + '</span> USD · Op <b>' + b.nOp + '</b></span>' +
    '<span class="bs-s">posizioni ' + b.posizioni.length + ' · attività ' + (ultimaAttivita(b) ? UI.fa(now - ultimaAttivita(b)) : 'mai') + '</span></div>' +
    rigaRadar(b) + (b.modo === 'reale' && !BS.motore.strategiaConfermata(BS.app.S, b) ? '<div class="bs-gialla"><span>⚠ strategia non confermata</span>' + UI.qm('La strategia di questo bot non è CONFERMATA dal Lab su ' + b.tf + '. È solo un promemoria: non blocca niente.') + '</div>' : '') +
    (b.modo === 'reale' && !BS.app.wallet ? '<div class="bs-gialla" style="color:var(--badv);border-color:#5a1d22"><span>🔐 wallet bloccato: il bot NON può comprare né vendere · sbloccalo nella pagina REALE</span></div>' : '') + tabellaLive(b) +
    '<div class="bs-pl"><span class="bs-pp">' + h(BS.strategie.ELENCO[b.strategia].nome) + '</span><span class="bs-pp">⏱ ' + b.tf + '</span><span class="bs-pp">⚖️ ' + h(LIVN(b.soldi.livello)) + '</span>' +
    '<span class="bs-pp">' + (b.ordine.tipo === 'limite' ? '🎯 Limite' : '🛒 Mercato') + '</span><span class="bs-pp">💰 ' + u.usd(b.soldi.budget).replace(',00', '') + '</span></div>' +
    '<div class="bs-riga"><button class="bs-q bs-pw' + (b.acceso ? ' bs-off' : '') + '" data-az="accendi" data-bot="' + b.id + '">' + (b.acceso ? '⏹ Spegni' : '▶ Accendi') + '</button>' +
    '<button class="bs-q" data-az="vendiTutto" data-bot="' + b.id + '"' + (b.posizioni.length || b.ordini.length ? '' : ' disabled') + '>🧹 Vendi e annulla</button></div>' +
    '<button class="bs-q bs-larga" data-az="sez" data-id="det' + b.id + '" style="margin-top:6px">' + (ap ? '▲ Chiudi' : '▼ Dettagli') + '</button>' +
    (ap ? dettagli(b) : '') + '</div>';
}

function hud(B, reale) {
  const tot = B.map(totale), gu = tot.filter(x => x > 0).reduce((a, x) => a + x, 0), pe = tot.filter(x => x < 0).reduce((a, x) => a + x, 0), net = gu + pe;
  const nOp = B.reduce((a, b) => a + b.nOp, 0), vin = B.reduce((a, b) => a + b.vinte, 0), aperte = B.reduce((a, b) => a + b.posizioni.length, 0);
  return UI.hh(reale ? 'BOT REALE' : 'BOT SIMULAZIONE') +
    '<div class="bs-hud' + (reale ? ' bs-hud-re' : '') + '"><div><i>GUADAGNO</i><b>' + UI.n(gu) + '</b></div><div><i>PERDITA</i><b class="' + (pe < 0 ? 'neg' : '') + '">' + Math.abs(pe).toFixed(2) + '</b></div>' +
    '<div><i>NETTO</i><b class="' + (net < 0 ? 'neg' : '') + '">' + UI.n(net) + '</b></div><div><i>BOT</i><b>' + B.filter(b => b.acceso).length + '/' + B.length + '</b></div>' +
    '<div><i>OPERAZIONI</i><b>' + nOp + (nOp ? ' · ' + Math.round(vin / nOp * 100) + '%' : '') + '</b></div><div><i>APERTE</i><b>' + aperte + '</b></div>' +
    '<div class="bs-hq"><span>' + (reale ? 'SOLDI VERI · USD' : 'SOLDI FINTI · USD') + '</span>' + UI.qm((reale ? 'Somma dei bot in REALE (soldi veri, commissioni incluse).' : 'Somma di tutti i bot in simulazione.') + ' Guadagno e perdita contano i bot in positivo e quelli in negativo (chiuso + ancora aperto). Nella pagina web il bot lavora solo con l\'app aperta: quando la riapri controlla subito le posizioni.') + '</div></div>';
}
UI.pagine.bot = function () {
  const S = BS.app.S, B = S.bots, BR = B.filter(b => b.modo === 'reale');
  let x = (BR.length ? hud(BR, true) : '') + hud(B.filter(b => b.modo !== 'reale'), false) +
    '<div class="bs-riga" style="justify-content:flex-start"><button class="bs-hb" style="flex:none" data-az="nuovoBot">＋ CREA BOT</button>' + UI.qm('Crea un bot spento con impostazioni pronte: controllale in Dettagli → Impostazioni e accendilo. Per partire guidati: Impostazioni → Avanzate → procedura guidata.') + '<span></span></div>';
  x += B.length ? B.map(card).join('') : '<div class="bs-b bs-vuoto">Nessun bot.<br><button class="bs-hb" style="margin-top:8px" data-az="guida">🧭 PROCEDURA GUIDATA</button></div>';
  x += UI.radarSezione ? UI.radarSezione() : '';
  return x;
};

// ---------- azioni ----------
Object.assign(UI.azioni, {
  accendi: el => {
    const b = trovaBot(el.dataset.bot), A = BS.app;
    if (!b.acceso) { const e = BS.config.controllaBot(b); if (e.length) { UI.avvisa('Non posso accendere: ' + e[0]); return; } b.acceso = true; b.accesoDa = A.ctx.ora(); A.ctx.log(b, '▶️ bot acceso (' + BS.strategie.ELENCO[b.strategia].nome + ' · ' + b.tf + ')', 'info'); A.salva(); UI.render(); A.giroOra(); return; }
    b.acceso = false; b.accesoDa = 0; const n = b.ordini.length; b.ordini = [];
    A.ctx.log(b, '⏸ bot spento: niente nuovi acquisti' + (n ? ', ' + n + ' ordini limite annullati' : '') + (b.posizioni.length ? ' · le posizioni aperte restano sorvegliate' : ''), 'info'); A.salva(); UI.render();
  },
  modoSim: async el => {
    const b = trovaBot(el.dataset.bot), A = BS.app; if (b.modo === 'sim') return;
    if (b.posizioni.length || b.inCorso.length || b.ordini.length) { UI.avvisa('Prima vendi le posizioni reali di ' + b.nome + ' (o lasciale chiudere)'); return; }
    b.modo = 'sim'; A.ctx.log(b, '🧪 ' + b.nome + ' torna in SIMULAZIONE', 'info'); A.salva(); UI.render();
  },
  modoReale: async el => {
    const b = trovaBot(el.dataset.bot), A = BS.app, S = A.S; if (b.modo === 'reale') return;
    if (!BS.motore.realeAperto(S)) { UI.info('Reale chiuso', 'Nessuna strategia è ancora CONFERMATA dal Lab (prova severa sul passato + operazioni dal vivo in simulazione).\n\nPuoi aspettare la conferma, oppure usare lo sblocco manuale in Impostazioni → Avanzate → Reale (doppia conferma).'); return; }
    if (!BS.wallet.salvato(A.storage)) { UI.info('Manca il wallet', 'Crea o importa il wallet del bot nella pagina REALE, poi torna qui.'); return; }
    if (b.posizioni.length || b.inCorso.length || b.ordini.length) { UI.avvisa('Prima chiudi le posizioni simulate di ' + b.nome); return; }
    const prova = u.copia(b); prova.modo = 'reale'; const e = BS.config.controllaBot(prova); if (e.length) { UI.info('Non ancora', e.join('\n')); return; }
    const conf = BS.motore.strategiaConfermata(S, prova);
    if (!await UI.chiedi({titolo: '1/2 · Soldi veri', testo: b.nome + ' comprerà e venderà DAVVERO con il wallet del bot.\n\nBudget ' + u.usd(b.soldi.budget) + ' · per operazione ' + (b.soldi.importoModo === 'fisso' ? u.usd(b.soldi.importo) : b.soldi.rischioPct + '% di rischio') + ' · freno ' + u.usd(b.soldi.frenoUsd) + '.\nStrategia ' + BS.strategie.ELENCO[b.strategia].nome + ' su ' + b.tf + (conf ? ': CONFERMATA dal Lab.' : ': NON confermata dal Lab.') + '\n\nNessun guadagno è garantito: puoi perdere i soldi messi.', ok: 'HO CAPITO', rosso: true})) return;
    if (!await UI.chiedi({titolo: '2/2 · Conferma finale', testo: 'Passo ' + b.nome + ' in REALE. Il bot resta ' + (b.acceso ? 'acceso' : 'spento') + '. Nella pagina web vende e compra solo con l\'app aperta e il wallet sbloccato.', ok: 'PASSA AL REALE', rosso: true})) return;
    b.modo = 'reale'; b.pnl = 0; b.nOp = 0; b.vinte = 0; b.pnlGiorno = 0; b.cool = {}; b.ultimaCandela = {};
    A.ctx.log(b, '💰 ' + b.nome + ' passato in REALE (doppia conferma)' + (conf ? '' : ' · ⚠ strategia non confermata'), 'avviso'); A.salva(); UI.render();
  },
  semaforo: el => { const s = (BS.app.S.semafori || {})[el.dataset.mint]; UI.info('Semaforo anti-truffa · ' + (BS.nomi['sol:' + el.dataset.mint] || u.corto(el.dataset.mint)), (s ? s.motivi.join('\n') + '\n\ncontrollato ' + UI.fa(BS.app.ctx.ora() - s.t) : 'Non ancora controllato: il controllo parte da solo (una crypto per giro). Finché non è controllata il bot non la compra.') + '\n\nIndirizzo: ' + el.dataset.mint + '\n\nÈ un aiuto, non una garanzia.'); },
  vendiTutto: async el => {
    const b = trovaBot(el.dataset.bot); if (!b.posizioni.length && !b.ordini.length) return;
    if (!await UI.chiedi({titolo: 'Vendi e annulla · ' + b.nome, testo: (b.posizioni.length ? 'Vendo ' + b.posizioni.length + ' posizioni al prezzo di mercato' : '') + (b.ordini.length ? (b.posizioni.length ? ' e ' : '') + 'annullo ' + b.ordini.length + ' ordini limite' : '') + ' (simulazione).', ok: 'VENDI', rosso: true})) return;
    b.posizioni.forEach(p => { p.vendiOra = true; }); const n = b.ordini.length; b.ordini = [];
    BS.app.ctx.log(b, '✋ vendi e annulla: ' + b.posizioni.length + ' vendite richieste' + (n ? ', ' + n + ' ordini limite annullati' : ''), 'info'); BS.app.salva(); UI.render(); BS.app.giroOra();
  },
  nuovoBot: () => {
    const A = BS.app, b = BS.config.nuovoBot({ora: A.ctx.ora()}); b.id = A.S.seq++; b.nome = 'Bot ' + (A.S.bots.length + 1);
    A.S.bots.push(b); UI.V.aperte['det' + b.id] = true; UI.V.aperte['bi' + b.id] = true; UI.salvaUI();
    A.ctx.log(b, '＋ creato ' + b.nome + ' (spento: controlla le impostazioni e accendilo)', 'info'); A.salva(); UI.render();
    setTimeout(() => { const c = document.querySelectorAll('.bs-card'); const el = c[c.length - 1]; if (el) el.scrollIntoView({behavior: 'smooth'}); }, 50);
  },
  eliminaBot: async el => {
    const b = trovaBot(el.dataset.bot), A = BS.app;
    if (b.posizioni.length || b.inCorso.length) { UI.avvisa('Prima vendi le posizioni aperte di ' + b.nome); return; }
    if (!await UI.chiedi({titolo: 'Eliminare ' + b.nome + '?', testo: 'Il bot e le sue impostazioni spariscono. Il registro resta.', ok: 'ELIMINA', rosso: true})) return;
    A.S.bots = A.S.bots.filter(x => x !== b); A.ctx.log(null, '🗑 eliminato ' + b.nome, 'info'); A.salva(); UI.render();
  },
  livello: el => { const b = trovaBot(el.dataset.bot), prova = u.copia(b); BS.config.applicaLivello(prova, el.dataset.v); const e = BS.config.controllaBot(prova); if (e.length) { UI.avvisa(e[0]); return; } BS.config.applicaLivello(b, el.dataset.v); BS.app.salva(); UI.render(); },
  universo: async el => {
    const b = trovaBot(el.dataset.bot), k = el.dataset.v, A = BS.app; b.universo.tipo = k; b.universo.aggiornato = 0;
    if (k === 'meme') { b.universo.lista = []; UI.render(); UI.avvisa('Cerco le meme affermate su Jupiter…', true); try { b.universo.lista = await BS.universi.meme(A.deps.tok); } catch (e) { UI.avvisa('Jupiter non raggiungibile: ' + e.message); } }
    else if (k === 'auto' || k === 'nate') b.universo.lista = b.universo.lista.filter(x => b.posizioni.some(p => p.sym === x.sym));
    else if (k !== 'mia') b.universo.lista = u.copia(BS.UNIVERSI[k].lista);
    A.salva(); UI.render(); if (k === 'auto' || k === 'nate') A.giroOra();
  },
  togliCrypto: el => { const b = trovaBot(el.dataset.bot); b.universo.lista = b.universo.lista.filter(x => x.sym !== el.dataset.sym); b.universo.tipo = 'mia'; BS.app.salva(); UI.render(); },
  aggiungiDex: el => {
    const b = trovaBot(el.dataset.bot), mint = el.dataset.mint, t = (UI.V.risDex || []).find(x => x.mint === mint); if (!t || !u.MINT_RE.test(mint)) return;
    const v = BS.universi.voce(t), gia = b.universo.lista.find(x => x.sym === v.sym || x.mint === mint);
    if (gia) { UI.avvisa(gia.nome + ' è già nella lista (stesso indirizzo)'); return; }
    b.universo.lista.push(v); b.universo.tipo = 'mia'; BS.app.ctx.log(b, '＋ ' + v.nome + ' aggiunta tramite indirizzo ' + u.corto(mint) + (t.verificato ? ' (verificata)' : ' (NON verificata)'), 'info'); BS.app.salva(); UI.render();
  },
  aggiungiCrypto: el => {
    const b = trovaBot(el.dataset.bot), sym = el.dataset.sym; if (!/^[A-Z0-9]{2,12}USDT$/.test(sym)) return;
    if (!b.universo.lista.some(x => x.sym === sym)) { const noto = Object.values(BS.UNIVERSI).flatMap(x => x.lista).find(x => x.sym === sym); b.universo.lista.push(noto ? u.copia(noto) : {sym, nome: u.nome(sym), mint: null}); }
    b.universo.tipo = 'mia'; BS.app.salva(); UI.render();
  },
  cerca: async el => {
    const box = document.getElementById('sugg' + el.dataset.cerca), raw = el.value.trim(), q = raw.toUpperCase().replace(/[^A-Z0-9]/g, ''), mint = u.MINT_RE.test(raw);
    if (!box) return; if (!q) { box.innerHTML = ''; return; }
    clearTimeout(UI._tCerca); await new Promise(r => { UI._tCerca = setTimeout(r, 450); }); if (el.value.trim() !== raw) return;   // aspetta che smetti di scrivere (Jupiter: poche richieste)
    let rb = [], rd = [], err = [];
    if (!mint) { try { const L = await BS.app.fonte.elencoSimboli(); rb = L.filter(x => x.nome.includes(q)).sort((a, b) => (a.nome === q ? -1 : 0) - (b.nome === q ? -1 : 0) || a.nome.indexOf(q) - b.nome.indexOf(q) || a.nome.length - b.nome.length).slice(0, 5); } catch (e) { err.push('Binance: ' + e.message); } }
    try { rd = await BS.universi.cerca(BS.app.deps.tok, raw); UI.V.risDex = rd; } catch (e) { err.push('Jupiter: ' + e.message); }
    const bid = h(el.dataset.cerca);
    box.innerHTML = '<div class="bs-sugg">' + rb.map(x => '<div data-az="aggiungiCrypto" data-bot="' + bid + '" data-sym="' + h(x.sym) + '"><b class="bia">' + h(x.nome) + '</b><span class="mut">Binance · ' + u.prezzo(x.prezzo) + ' $</span></div>').join('') +
      rd.slice(0, 8).map(t => '<div data-az="aggiungiDex" data-bot="' + bid + '" data-mint="' + h(t.mint) + '"><b class="bia">' + h(t.simbolo) + (t.verificato ? ' <span class="up">✓</span>' : ' <span class="yel">?</span>') + '</b><span class="mut">' + h(t.nome).slice(0, 18) + ' · ' + u.corto(t.mint) + ' · liq ' + u.usd(t.liquidita).replace(/,\d\d$/, '') + '</span></div>').join('') +
      (rb.length || rd.length ? '' : '<div class="mut">nessun risultato</div>') + (err.length ? '<div class="mut" style="padding:4px 6px">' + h(err.join(' · ')) + '</div>' : '') + '</div>';
  }
});
})(globalThis.BS = globalThis.BS || {});
