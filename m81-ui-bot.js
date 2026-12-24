/* m81-ui-bot.js — pagina BOT, come aioiii Lite: rettangolo dei totali, card del bot (anello di stato, LED di salute, riga radar con LED,
   tabella live delle posizioni, pillole, Accendi/Spegni, Dettagli con impostazioni e ultime operazioni) + sezione ▌RADAR (m85).
   Ogni cosa in un solo posto: niente posizioni ripetute, niente curve doppie, niente riquadri che ripetono le impostazioni. */
(function (BS) {
'use strict';
const u = BS.u, h = u.esc, UI = BS.ui;
// errori delle fonti che QUESTO bot usa davvero (un problema di GeckoTerminal non deve sembrare un guasto di Binance)
const erroriBot = b => { const dex = b.universo.lista.concat(b.posizioni).some(x => String(x.sym).startsWith('sol:')), cex = b.universo.lista.concat(b.posizioni).some(x => !String(x.sym).startsWith('sol:'));
  return BS.app.ctx.erroriRete().filter(k => /GeckoTerminal/.test(k) ? dex : /Binance · candele/.test(k) ? cex : /prezzi|BTC/.test(k)); };
UI.erroriBot = erroriBot;
const trovaBot = id => BS.app.S.bots.find(b => String(b.id) === String(id));
const oggiDi = b => b.giorno === new Date(BS.app.ctx.ora()).toLocaleDateString('it-IT') ? (b.pnlGiorno || 0) : 0;
const totale = b => b.pnl + BS.motore.nonRealizzato(b);
const ultimaAttivita = b => { const L = BS.app.S.log; for (let i = L.length - 1; i >= 0; i--) if (L[i].bot === b.id) return L[i].t; return 0; };
const LIVN = k => (BS.LIVELLI[k] || {}).nome || k;

// ---------- riga radar con LED (stessa logica dell'originale: spento / bloccato / errore / lavora / in ascolto) ----------
function rigaRadar(b) {
  const A = BS.app, now = A.ctx.ora(), err = erroriBot(b), R = (led, t) => '<div class="bs-rad ' + led + '"><i class="bs-led"></i><span class="bs-rt">' + h(t) + '</span></div>';
  if (!b.acceso && !b.posizioni.length) return R('off', 'spento · si accende solo se lo accendi tu');
  if (b.inCorso.length) return R('warn', 'ordine in verifica su ' + b.inCorso.map(o => o.nome).join(', ') + ' · nuovi ordini su quella crypto fermi, le altre restano sorvegliate');
  if (!b.acceso) return R('warn', 'spento · non compra, ma le ' + b.posizioni.length + ' posizioni aperte restano sorvegliate');
  if (b.blocco && b.blocco !== 'bot spento') return R('warn', 'acquisti bloccati · ' + b.blocco.replace(/^[^\w₿]+/, ''));
  if (err.length) return R('err', err.join(', ') + ' non raggiungibile · riprovo da solo · 🔔 per i dettagli');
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
      '<span>' + u.prezzo(p.stop) + ' ' + UI.fq(dS, 0) + prot + '</span><span>' + (p.obLibero ? '<span class="up">libero 🛡</span>' : u.prezzo(p.obiettivo) + ' ' + UI.fq(dT, 0)) + '</span><span>' + (p.costo >= 100 ? Math.round(p.costo) : p.costo.toFixed(1)) + '</span></div>';
  }).concat(b.ordini.map(o => {
    const px = BS.app.prezzi[o.sym], pct = px ? (o.livello / px - 1) * 100 : null;
    const resta = o.scade ? o.scade - BS.app.ctx.ora() : null;
    return '<div class="bs-lr" data-az="apriGrafico" data-sym="' + h(o.sym) + '"><span class="bs-ls">🎯 ' + h(o.nome) + '</span><span>' + (px ? u.prezzo(px) : '—') + '</span><span>' + u.prezzo(o.livello) + ' ' + UI.fq(pct) + (o.toccato ? ' <span class="yel">✓</span>' : '') + '</span><span class="mu">' + (o.stopP ? u.prezzo(o.stopP) : '—') + '</span><span class="mu">' + (resta == null ? 'senza scadenza' : resta > 0 ? UI.durata(resta) : 'scade ora') + '</span><span><b class="bs-x" data-az="annullaOrdine" data-bot="' + b.id + '" data-o="' + o.id + '">✕</b></span></div>';
  }));
  return '<div class="bs-lv"><div class="bs-lr bs-lh"><span class="bs-lw"><i></i>live</span><span>ora</span><span>ingr./limite</span><span>stop</span><span>obiettivo</span><span>USD</span></div>' + rig.join('') + '</div>';
}

// ---------- impostazioni del bot (dentro Dettagli) ----------
function impostazioniBot(b) {
  const id = b.id, B = p => 'bot:' + id + ':' + p, S = b.soldi, U = b.uscite, O = b.ordine, st = BS.strategie.ELENCO[b.strategia];
  const opp = b.strategia === 'opportunista', att = BS.strategie.attive();
  const strategia = () => UI.seg(B('strategia'), b.strategia, Object.values(BS.strategie.ELENCO).filter(s => att.includes(s.id) || s.id === b.strategia).map(s => [s.id, s.nome])) +
    (opp ? UI.et('TIMEFRAME (più di uno)', 'L\'Opportunista guarda tutti i timeframe accesi e per ogni crypto tiene il segnale migliore (una sola posizione per crypto). Spegni quelli che non vuoi. Per le crypto solo-Solana 30m e 2h non esistono e vengono saltati.') +
        '<div class="bs-seg">' + BS.TF_ELENCO.map(t => '<button data-az="oppTf" data-bot="' + id + '" data-v="' + t + '"' + (b.opp.tfs.includes(t) ? ' class="on"' : '') + '>' + t + '</button>').join('') + '</div>' +
        '<div class="mut" style="font-size:10.5px;margin:2px 0 4px">usa le strategie ACCESE nella pagina STRATEGIE: ' + h(att.filter(x => x !== 'opportunista').map(x => BS.strategie.ELENCO[x].nome).join(', ')) + '</div>'
      : st.lungo ? UI.et('ORIZZONTE (timeframe 1d fisso)', 'Quanto tempo al massimo tiene ogni posizione. A metà orizzonte, se una posizione è ferma e c\'è una crypto più promettente, la cambia; alla fine esce comunque.') +
        '<div class="bs-seg">' + [[7, '1 settimana'], [30, '1 mese'], [60, '2 mesi'], [90, '3 mesi']].map(([v, t]) => '<button data-az="lungoG" data-bot="' + id + '" data-v="' + v + '"' + ((b.lungo || {}).giorni === v ? ' class="on"' : '') + '>' + t + '</button>').join('') + '</div>'
      : UI.et('TIMEFRAME', 'Durata di ogni candela. Il bot decide solo quando una candela si chiude.') + UI.seg(B('tf'), b.tf, (BS.config.tfAmmessi(b.strategia) || BS.TF_ELENCO).map(t => [t, t]))) +
    UI.et('ORDINE', 'Mercato: compra subito al prezzo attuale. Limite: aspetta che il prezzo scenda al livello; compra solo se, quando lo tocca, il prezzo attuale non supera livello + tolleranza (limite onesto). Contano solo le candele dopo l\'ordine.') +
    (b.strategia === 'opportunista' ? '<div style="font-size:12px">🧭 ogni strategia usa il suo ordine consigliato: 🎯 limite per Rimbalzo, 🛒 mercato per Trend, Rottura, Slancio e Capitolazione</div>' : UI.seg(B('ordine.tipo'), O.tipo, [['mercato', '🛒 a mercato'], ['limite', '🎯 limite']])) +
    (O.tipo === 'limite' ? '<div class="bs-f">' + (b.strategia === 'rimbalzo' ? '' : UI.campo('distanza (ATR)', B('ordine.distAtr'), O.distAtr, {tipo: 'num', aiuto: 'Il limite sta sotto la chiusura del segnale di questa distanza (ATR = movimento tipico di una candela). Con Rimbalzo il livello è il bordo alto del supporto.'})) +
      UI.campo('tolleranza %', B('ordine.tolPct'), O.tolPct, {tipo: 'num', aiuto: 'Dopo il tocco compra solo se il prezzo attuale è al massimo livello + questa percentuale.'}) +
      '</div>' + UI.et('SCADENZA DELL\'ORDINE', 'Quanto aspetta l\'ordine limite. Con una scadenza si annulla anche prima, da solo, se il prezzo scappa di +1 ATR sopra il limite (occasione persa) così il posto si libera; mai meno di una candela del timeframe (su 4h e 1d vale la candela intera). Con «mai» aspetta il prezzo finché arriva: si annulla solo con la ✕ sulla card o se il prezzo scende sotto lo stop previsto. Un ordine in attesa occupa un posto tra le posizioni massime.') +
      '<div class="bs-seg">' + [[1, '1 ora'], [4, '4 ore'], [12, '12 ore'], [24, '24 ore'], [0, 'mai']].map(([v, t]) => '<button data-az="scadLim" data-bot="' + id + '" data-v="' + v + '"' + (O.scadenzaOre === v ? ' class="on"' : '') + '>' + t + '</button>').join('') + '</div>' : '') +
    UI.et('MODALITÀ', 'SIMULAZIONE: soldi finti, prezzi veri. REALE: compra e vende davvero con il wallet del bot (pagina REALE). Il reale è aperto solo se almeno una strategia è CONFERMATA dal Lab oppure con lo sblocco manuale in Impostazioni → Avanzate. Passare al reale chiede due conferme; tornare alla simulazione si può solo senza posizioni aperte.') +
    '<div class="bs-seg"><button data-az="modoSim" data-bot="' + id + '"' + (b.modo === 'sim' ? ' class="on"' : '') + '>🧪 SIMULAZIONE</button><button data-az="modoReale" data-bot="' + id + '"' + (b.modo === 'reale' ? ' class="on bs-re"' : '') + '>' + (BS.motore.realeAperto(BS.app.S) ? '💰' : '🔒') + ' REALE</button></div>' +
    '<div class="bs-f">' + UI.campo('nome del bot', B('nome'), b.nome, {lungo: true, max: 24}) + '</div>';
  const crypto = () => { const L = b.universo.lista, tipo = b.universo.tipo, sem = BS.app.S.semafori || {};
    const ic = x => String(x.sym).startsWith('sol:') ? (sem[x.mint] ? BS.antitruffa.ICONA[sem[x.mint].livello] : '⏳') + ' ' : '';
    return UI.seg('', tipo, Object.keys(BS.UNIVERSI).map(k => [k, BS.UNIVERSI[k].nome]), 'universo', ' data-bot="' + id + '"') +
      (tipo === 'grandi' ? UI.ck('includi anche 101–200', B('universo.top200'), !!b.universo.top200, 'Classifica per capitalizzazione aggiornata ogni giorno. Restano solo le crypto con coppia su Binance (le candele vengono da lì), senza stablecoin né azioni tokenizzate. Solo analisi e simulazione: in reale si comprano solo token di Solana (lista Ecosistema Solana).') +
        '<div class="bs-blu">🏆 ' + (BS.app.S.topCache ? 'classifica ' + h(BS.app.S.topCache.fonte) + ' · ' : '') + L.length + ' crypto analizzabili</div>' : '') +
      (tipo === 'auto' ? '<div class="bs-blu">🤖 classifica Jupiter «punteggio organico» filtrata (verificate, liquidità ≥ ' + u.usd(BS.universi.FILTRI.auto.liqMin).replace(',00', '') + ', età ≥ ' + BS.universi.FILTRI.auto.etaGiorni + ' giorni) · si rinnova ogni 6 ore' + (b.universo.aggiornato ? ' · ultima ' + UI.fa(BS.app.ctx.ora() - b.universo.aggiornato) : ' · in arrivo') + '</div>' : '') +
      (tipo === 'nate' ? '<div class="bs-gialla"><span>🐣 token nati da ' + BS.universi.FILTRI.nate.oreMin + '–' + BS.universi.FILTRI.nate.oreMax + ' ore: rischio altissimo. ' + (b.modo === 'reale' && !BS.app.S.impostazioni.nateReale ? 'In reale servono lo sblocco apposito e il tetto per token (Avanzate).' : 'Di base solo in simulazione.') + '</span></div>' : '') +
      '<div class="bs-chips">' + (L.length ? L.map(x => '<span' + (String(x.sym).startsWith('sol:') ? ' data-az="semaforo" data-mint="' + h(x.mint) + '"' : '') + '>' + ic(x) + h(x.nome) + '<b data-az="togliCrypto" data-bot="' + id + '" data-sym="' + h(x.sym) + '">✕</b></span>').join('') : '<span class="mut">' + vuotaDex(b) + '</span>') + '</div>' +
      '<div class="bs-f" style="margin-top:7px"><label class="bs-lungo"><span class="bs-lt">aggiungi crypto · nome o indirizzo' + UI.qm('Scrivi il nome (es. JUP) o incolla l\'indirizzo (mint). Risultati da Binance e da Jupiter (✓ = verificata). Il bot salva e usa sempre l\'INDIRIZZO, mai il nome: due token possono avere lo stesso nome. Le crypto solo-Solana hanno il semaforo anti-truffa (🟢🟡🔴, tocca per i motivi): con 🔴 il bot non compra.') + '</span>' +
      '<input class="bs-inp" data-cerca="' + id + '" placeholder="es. JUP oppure indirizzo" autocomplete="off" autocapitalize="off"></label></div><div id="sugg' + id + '"></div>'; };
  const lockP = UI.bloccoProfilo(b);
  const soldiLock = () => '<div class="bs-f">' + UI.campo('budget $', B('soldi.budget'), S.budget, {tipo: 'num', aiuto: 'Soldi massimi che questo bot può impegnare.'}) +
    UI.campo('freno: perdita max $', B('soldi.frenoUsd'), S.frenoUsd, {tipo: 'num', aiuto: 'Se la perdita totale (chiusa + ancora aperta) arriva qui, il bot non compra più. Le uscite continuano sempre.'}) + '</div>' +
    UI.ck('al freno vendi tutto', B('soldi.vendiAlFreno'), S.vendiAlFreno, 'Se acceso, quando scatta il freno vende anche le posizioni aperte.') +
    UI.bloccato(b, '<div style="font-size:12px">posizioni max ' + S.posMax + ' · importo dal rischio ' + String((b.smart || {}).rischioPct).replace('.', ',') + '% (max ' + u.usd(Math.min(S.budget / Math.max(1, S.posMax), S.importoModo === 'fisso' && S.importo > 0 ? S.importo : Infinity)) + ' per operazione)</div>');
  const soldi = () => lockP ? soldiLock() : UI.seg('', S.livello, Object.keys(BS.LIVELLI).map(k => [k, BS.LIVELLI[k].icona + ' ' + BS.LIVELLI[k].nome]), 'livello', ' data-bot="' + id + '"') +
    '<div class="bs-f">' + UI.campo('budget $', B('soldi.budget'), S.budget, {tipo: 'num', aiuto: 'Soldi massimi che questo bot può impegnare. I guadagni non aumentano l\'esposizione; le perdite la riducono.'}) +
    UI.campo('posizioni max', B('soldi.posMax'), S.posMax, {tipo: 'int', aiuto: 'Posizioni aperte + ordini limite in attesa. Una posizione già al sicuro (stop salito sopra il prezzo di ingresso con pareggio o trailing) non rischia più soldi e non occupa il posto: così in un rialzo il bot può prendere nuovi segnali. In tutto mai oltre il doppio di questo numero, e sempre dentro il budget.'}) + '</div>' +
    UI.seg(B('soldi.importoModo'), S.importoModo, [['fisso', 'importo fisso'], ['rischio', 'in base al rischio %']]) +
    '<div class="bs-f">' + (S.importoModo === 'fisso' ? UI.campo('per operazione $', B('soldi.importo'), S.importo, {tipo: 'num'})
      : UI.campo('rischio per operazione %', B('soldi.rischioPct'), S.rischioPct, {tipo: 'num', aiuto: 'Quanto del budget accetti di perdere se scatta lo stop. L\'importo si calcola dalla distanza dello stop: stop vicino = importo più grande.'})) +
    UI.campo('freno: perdita max $', B('soldi.frenoUsd'), S.frenoUsd, {tipo: 'num', aiuto: 'Se la perdita totale (chiusa + ancora aperta) arriva qui, il bot non compra più. Le uscite continuano sempre.'}) + '</div>' +
    UI.ck('al freno vendi tutto', B('soldi.vendiAlFreno'), S.vendiAlFreno, 'Se acceso, quando scatta il freno vende anche le posizioni aperte.');
  const Sm = b.smart || {};
  const RB = BS.app.S.mercato || {}, rbTxt = v => v === undefined ? '' : v ? ' 🐻' : ' 🐂';
  const filtro = () => UI.ck('₿ filtro BTC', B('filtroBtc'), b.filtroBtc !== false, 'Acceso (consigliato): se BTC scende del ' + BS.app.S.impostazioni.pausaBtc.sogliaPct + '% in 24 ore questo bot non compra (₿ pausa), e con BTC in ribasso compra meno (taglio smart, profili, Rimbalzo lungo). Spento: questo bot ignora BTC e compra come sempre. Le uscite non cambiano mai. Sulla card: ₿ ON lampeggia, ₿ OFF spento.', 'filtroBtc');
  const smart = () => UI.et('BTC IN RIBASSO', '⚡ Rapida: il ribasso finisce dopo 3 chiusure di BTC sopra la media dei 50 giorni (reagisce prima ai rialzi, ma nei mercati a scatti cambia più spesso). 🐢 Lenta: finisce solo quando BTC non è più sotto la media dei 200 giorni in discesa. Vale per la gestione smart, i profili, il Camaleonte e il Rimbalzo lungo. 🐻 = ora in ribasso, 🐂 = no.') +
    UI.seg(B('regimeBtc'), b.regimeBtc || 'rapido', [['rapido', '⚡ rapida' + rbTxt(RB.btcRibassoRapido)], ['lento', '🐢 lenta' + rbTxt(RB.btcRibassoLento)]]) +
    UI.ck('gestione smart', B('smart.attivo'), !!Sm.attivo, 'Un interruttore per più regole di protezione. Ogni valore a 0 spegne solo quella regola. Nei dettagli del bot vedi ogni giorno quanti acquisti ha fatto, ridotto o saltato: se blocca troppo, spegnila.') +
    (Sm.attivo ? '<div class="bs-f">' +
      UI.campo('rischio per operazione %', B('smart.rischioPct'), Sm.rischioPct, {tipo: 'num', aiuto: 'L\'importo si calcola dallo stop: se lo stop scatta perdi circa questa percentuale del budget. Stop vicino = importo più grande, stop lontano = più piccolo. Mai oltre l\'importo per operazione che hai scelto (né oltre budget ÷ posizioni max): la smart può solo ridurre. 0 = importo normale del bot.'}) +
      UI.campo('taglio con BTC in ribasso %', B('smart.mercatoPct'), Sm.mercatoPct, {tipo: 'num', aiuto: 'Con BTC in ribasso (regola scelta sopra: rapida o lenta) compra meno di questa percentuale (50 = metà). Non blocca: riduce. 100 = non compra. 0 = spenta.'}) +
      UI.campo('posizioni simili max', B('smart.gruppoMax'), Sm.gruppoMax, {tipo: 'int', aiuto: 'Crypto diverse che negli ultimi 30 giorni si sono mosse quasi uguali (correlazione ≥ 0,8) contano come la stessa scommessa: oltre questo numero salta la nuova. 0 = spenta.'}) +
      UI.campo('freno del giorno %', B('smart.frenoGiornoPct'), Sm.frenoGiornoPct, {tipo: 'num', aiuto: 'Se la perdita di oggi (chiusa + ancora aperta) supera questa percentuale del budget, niente nuovi acquisti fino a domani. Le uscite continuano. 0 = spento.'}) +
      UI.campo('impatto massimo sul prezzo %', B('smart.impattoPct'), Sm.impattoPct, {tipo: 'num', aiuto: 'Per le crypto solo-Solana: se il tuo ordine sposterebbe il prezzo più di così (liquidità bassa), non compra. 0 = spento.'}) + '</div>' : '');
  const uscite = () => UI.et('STOP', 'Dalla strategia: ' + (st.id === 'rimbalzo' ? 'sotto la zona di supporto.' : 'a ' + BS.strategie.parametri(st.id, BS.app.S.impostazioni.paramStrategie[st.id]).slK + ' ATR dall\'ingresso.') + ' Oppure una percentuale fissa.') +
    UI.seg(B('uscite.stop.modo'), U.stop.modo, [['strategia', 'dalla strategia'], ['pct', 'percentuale']]) + (U.stop.modo === 'pct' ? '<div class="bs-f">' + UI.campo('stop −%', B('uscite.stop.pct'), U.stop.pct, {tipo: 'num'}) + '</div>' : '') +
    UI.et('OBIETTIVO') + UI.seg(B('uscite.obiettivo.modo'), U.obiettivo.modo, [['strategia', 'dalla strategia'], ['pct', 'percentuale']]) + (U.obiettivo.modo === 'pct' ? '<div class="bs-f">' + UI.campo('obiettivo +%', B('uscite.obiettivo.pct'), U.obiettivo.pct, {tipo: 'num'}) + '</div>' : '') +
    UI.et('PROTEZIONI IN', 'ATR (consigliato) = misura del movimento tipico di quella crypto su quel timeframe: pareggio e trailing si adattano da soli alla volatilità, e il pareggio mette lo stop sopra i costi (un\'uscita in pareggio non è una perdita). % = valori fissi uguali per ogni crypto.') +
    UI.seg(B('uscite.prot'), U.prot, [['atr', 'ATR'], ['pct', '%']]) +
    UI.ck('pareggio', B('uscite.pareggio.attivo'), U.pareggio.attivo, U.prot === 'atr' ? 'Quando il guadagno arriva alla soglia (in ATR), lo stop sale sopra il prezzo di ingresso + i costi di entrata e uscita. Lo stop non scende mai.' : 'Quando il guadagno arriva alla soglia, lo stop sale al livello scelto sopra l\'ingresso. Attenzione: sotto circa +0,4% non copre i costi. Lo stop non scende mai.') +
    (U.pareggio.attivo ? '<div class="bs-f">' + (U.prot === 'atr' ? UI.campo('a + ATR', B('uscite.pareggio.attivaAtr'), U.pareggio.attivaAtr, {tipo: 'num'}) : UI.campo('a +%', B('uscite.pareggio.attivaPct'), U.pareggio.attivaPct, {tipo: 'num'}) + UI.campo('stop a +%', B('uscite.pareggio.livelloPct'), U.pareggio.livelloPct, {tipo: 'num'})) + '</div>' : '') +
    UI.ck('trailing', B('uscite.trailing.attivo'), U.trailing.attivo, 'Dalla soglia in poi lo stop segue il massimo raggiunto alla distanza scelta. Sale soltanto.') +
    (U.trailing.attivo ? UI.ck('obiettivo libero col trailing', B('uscite.trailing.libero'), !!U.trailing.libero, 'Quando il trailing si accende, l\'obiettivo si toglie: in un trend forte la posizione resta aperta finché il trend tiene, e decide solo il trailing. A volte si guadagna meno (se il prezzo tocca l\'obiettivo e poi crolla), ma i trend lunghi non vengono tagliati.') : '') +
    (U.trailing.attivo ? '<div class="bs-f">' + (U.prot === 'atr' ? UI.campo('si attiva a + ATR', B('uscite.trailing.attivaAtr'), U.trailing.attivaAtr, {tipo: 'num'}) + UI.campo('distanza ATR', B('uscite.trailing.distAtr'), U.trailing.distAtr, {tipo: 'num'}) : UI.campo('si attiva a +%', B('uscite.trailing.attivaPct'), U.trailing.attivaPct, {tipo: 'num'}) + UI.campo('distanza %', B('uscite.trailing.distPct'), U.trailing.distPct, {tipo: 'num'})) + '</div>' : '') +
    '<div class="bs-f">' + UI.campo('tempo max (candele)', B('uscite.scadenzaCandele'), U.scadenzaCandele, {tipo: 'int', aiuto: 'Dopo questo numero di candele esce, se il trailing non sta già proteggendo un guadagno. 0 = spento.'}) +
    UI.campo('pausa dopo l\'uscita (candele)', B('uscite.cooldownCandele'), U.cooldownCandele, {tipo: 'int', aiuto: 'Dopo aver venduto una crypto, aspetta queste candele prima di ricomprarla.'}) + '</div>' +
    (st.esci ? UI.ck('uscita a regola della strategia', B('uscite.regola'), U.regola, st.id === 'trend' ? 'Esce anche quando la media 20 scende sotto la 50 (fine del trend).' : 'Esce anche quando la candela chiude sotto la media 20.') : '');
  return UI.profiloSez(b) + UI.sez('bs' + id, '🎯 Strategia e ordine', h(st.nome) + ' · ' + b.tf, strategia) +
    UI.sez('bu' + id, '🪙 Crypto', b.universo.lista.length + ' · ' + h((BS.UNIVERSI[b.universo.tipo] || {nome: ''}).nome.replace(/^\S+ /, '')), crypto) +
    UI.sez('bg' + id, '🛡 Gestione smart', (b.filtroBtc === false ? '₿ off · ' : '') + (lockP ? '🔒' : Sm.attivo ? 'accesa' : 'spenta'), () => filtro() + UI.bloccato(b, smart())) +
    UI.sez('bm' + id, '💰 Soldi e rischio', u.usd(S.budget) + ' · ' + (lockP || (Sm.attivo && Sm.rischioPct > 0) ? 'rischio ' + String(Sm.rischioPct).replace('.', ',') + '%' : S.importoModo === 'fisso' ? u.usd(S.importo) : S.rischioPct + '%'), soldi) +
    UI.sez('bx' + id, '🛡 Uscite e protezione', lockP ? '🔒 profilo' : [U.pareggio.attivo ? 'pareggio' : '', U.trailing.attivo ? 'trailing' : ''].filter(Boolean).join(' · ') || 'solo stop/obiettivo', () => UI.bloccato(b, uscite()));
}

// riga 🛡 smart: cosa ha fatto oggi la gestione smart
function rigaSmart(b) {
  if (!(b.smart && b.smart.attivo)) return '';
  const g = new Date(BS.app.ctx.ora()).toLocaleDateString('it-IT'), c = b.sc && b.sc.g === g ? b.sc : {comprati: 0, ridotti: 0, saltati: {}};
  const sal = Object.entries(c.saltati), n = sal.reduce((s, [, v]) => s + v, 0);
  return '<div style="font-size:11.5px;margin-top:3px">🛡 smart · oggi: comprati ' + c.comprati + ' · ridotti ' + c.ridotti + ' · saltati ' + n + (n ? ' (' + h(sal.map(([k, v]) => k + ' ' + v).join(', ')) + ')' : '') +
    (BS.motore.ribassoDi(b, BS.app.S) ? ' · <span class="dn">BTC in ribasso (' + (b.regimeBtc === 'lento' ? '🐢' : '⚡') + ')</span>' : '') + '</div>';
}
// ---------- dettagli come aioiii Lite: Salute · Curva P/L · riquadri · posizioni aperte · ricomincia/elimina · ultime operazioni ----------
const tile = (ic, et, v) => '<div class="bs-tile"><i>' + ic + ' ' + h(et) + '</i><b>' + v + '</b></div>';
function curva(b) {
  const D = (BS.app.S.diario || []).filter(x => x.b === b.id).slice(-60); if (D.length < 2) return '<div class="mut" style="font-size:11.5px">servono almeno 2 operazioni chiuse</div>';
  let c = 0; const P = [0].concat(D.map(x => (c += x.pnl || 0))), mn = Math.min(...P), mx = Math.max(...P), r = mx - mn || 1, W = 300, H = 56;
  const pt = P.map((v, k) => (k / (P.length - 1) * W).toFixed(1) + ',' + (H - 4 - (v - mn) / r * (H - 8)).toFixed(1)).join(' ');
  return '<svg class="bs-spark" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none"><polyline points="' + pt + '" fill="none" stroke="' + (c >= 0 ? 'var(--okv)' : 'var(--badv)') + '" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>' +
    '<div class="mut" style="font-size:11.5px">P/L cumulato delle ultime ' + D.length + ' chiusure: <span class="' + UI.k(c) + '">' + UI.n(c) + '</span></div>';
}
function opsBot(b) {   // solo compravendite (come l'originale), non tutte le righe del log
  return BS.app.S.log.filter(l => l.bot === b.id && (l.tipo === 'compra' || l.tipo === 'vinta' || l.tipo === 'persa')).sort((x, y) => y.t - x.t);
}
function salute(b) {
  const err = erroriBot(b);
  if (err.length) return '<span class="dn">🔴</span> ' + h(err.join(', ') + ' non raggiungibile') + ' <span class="mut">· dettagli nella 🔔</span>';
  if (b.blocco && b.blocco !== 'bot spento') return '🟠 ' + h(b.blocco);
  const L = b.universo.lista, mot = L.map(x => BS.universi.vietato(BS.app.S, b, x)), ok = mot.filter(m => !m).length;
  if (L.length && !ok) return '<span class="dn">⚠️</span> nessuna crypto analizzabile (' + L.length + ' su ' + L.length + ' escluse) · es. ' + h(mot[0]);
  if (L.length && ok < L.length) return '🟢 analizza ' + ok + ' crypto su ' + L.length + ' <span class="mut">· ' + (L.length - ok) + ' escluse (vedi log)</span>';
  return '🟢 nessun problema rilevato';
}
function dettagli(b) {
  const S = BS.app.S, now = BS.app.ctx.ora(), so = b.soldi, ops = opsBot(b), n = UI.aperta('opn' + b.id, false) ? 25 : 5, sem = S.semafori || {};
  const attesa = b.universo.lista.filter(x => String(x.sym).startsWith('sol:') && !sem[x.mint]).length;
  const dd = BS.app.S.diario ? (() => { let c = 0, pk = 0, m = 0; S.diario.filter(x => x.b === b.id).forEach(x => { c += x.pnl || 0; pk = Math.max(pk, c); m = Math.max(m, pk - c); }); return m; })() : 0;
  const imp = so.importoModo === 'fisso' ? u.usd(so.importo) : so.rischioPct + '% di rischio';
  return '<div class="bs-det">' + UI.sez('bi' + b.id, '⚙️ Impostazioni · strategia, crypto, soldi, uscite', '', () => impostazioniBot(b) + salvato(b), false) +
    '<h3>Salute</h3><div style="font-size:12px">' + salute(b) + (attesa ? ' · ⏳ ' + attesa + ' crypto in attesa del semaforo' : '') + '</div>' + rigaSmart(b) +
    '<h3>Curva P/L</h3>' + curva(b) +
    '<h3>Dettagli</h3><div class="bs-tiles">' +
      tile('⏱', 'In esecuzione da', b.acceso && b.accesoDa ? UI.durata(now - b.accesoDa) : 'spento') + tile('🗂', 'Creato', b.creato > 0 ? UI.fa(now - b.creato) : '—') + tile('🔢', 'Posizioni massime', so.posMax || '—') +
      tile('💵', 'Per operazione', imp) + tile('🔴', 'Perdita giornaliera max (freno)', u.usd(so.frenoUsd)) + tile('🔴', 'Budget', u.usd(so.budget)) +
      tile('🔁', 'Ciclo', S.impostazioni.cicloSec + ' s') + tile('🏁', 'Chiuse · vinte', b.nOp + (b.nOp ? ' · ' + Math.round(b.vinte / b.nOp * 100) + '%' : '')) + tile('📉', 'Calo max', u.usd(dd)) +
    '</div>' +
    '<h3>Posizioni aperte</h3>' + (b.posizioni.length ? b.posizioni.map(p => { const px = p.ultimo || p.entry, pl = (px - p.entry) * p.qty;
      return '<div class="bs-opx"><b>' + h(p.nome) + '</b> · qtà ' + (+p.qty).toPrecision(5) + ' · ingresso ' + u.prezzo(p.entry) + ' · ora ' + u.prezzo(px) + ' · P/L <span class="' + UI.k(pl) + '">' + UI.n(pl) + '</span><br><span class="mut">stop ' + u.prezzo(p.stop) + (p.trailingAttivo || p.pareggioFatto ? ' 🛡' : '') + ' · obiettivo ' + (p.obLibero ? 'libero (decide il trailing)' : u.prezzo(p.obiettivo)) + ' · ' + p.tf + '</span>' + (b.modo === 'reale' ? '<br><span class="' + (p.prot && p.prot.stato === 'attiva' ? 'up' : 'dn') + '" style="font-size:11px">' + (p.prot && p.prot.stato === 'attiva' ? '🛡 Jupiter ✓ stop ' + u.prezzo(p.prot.sl) + ' (attivo anche senza l\'app)' : p.prot && p.prot.stato === 'creazione' ? '🛡 protezione Jupiter in creazione…' : p.prot && p.prot.stato === 'ritiro' ? '🛡 protezione Jupiter in ritiro…' : '⚠ senza protezione Jupiter' + (p.prot && p.prot.motivo ? ': ' + h(p.prot.motivo) : '')) + '</span>' : '') + '</div>'; }).join('') : '<div class="mut" style="font-size:12px">nessuna</div>') +
    '<h3>🔄 Ricomincia da capo / 🗑 Elimina</h3><div class="bs-riga"><button class="bs-q" data-az="azzeraBot" data-bot="' + b.id + '">🔄 Azzera e riparti</button><button class="bs-q bs-dg" data-az="eliminaBot" data-bot="' + b.id + '">🗑 Elimina bot</button></div>' +
    UI.sez('opn' + b.id, 'Ultime operazioni', ops.length ? ops.length + ' · ultima ' + u.ora(ops[0].t) : 'nessuna', () => (ops.length ? ops.slice(0, n).map(l => '<div class="bs-op ' + h(l.tipo) + '"><span class="t">' + u.dataOra(l.t) + '</span>' + h(l.testo) + '</div>').join('') : '<div class="mut" style="font-size:12px">ancora nessuna compravendita</div>') +
      '<div class="mut" style="font-size:10.5px;margin-top:4px">Il log completo del bot si scarica con ⬇ Log.</div>', false) + '</div>';
}
// riga fissa in fondo alle impostazioni: conferma che tutto è salvato e quando entra in uso
function vuotaDex(b) {   // lista vuota: dire PERCHÉ, mai un «in caricamento» che resta per sempre
  const t = b.universo.tipo, ag = b.universo.aggiornato, OG = BS.universi.OGNI[t];
  if (!(BS.UNIVERSI[t] || {}).dex) return 'nessuna';
  if (t === 'meme') return 'nessuna: Jupiter non ha risposto · tocca di nuovo «Meme affermate»';
  if (!ag) return 'primo controllo su Jupiter entro un giro…';
  return 'nessuna ' + (t === 'nate' ? 'nuova nata' : 'crypto') + ' adatta adesso · prossimo controllo alle ' + u.ora(ag + OG);
}
function salvato(b) {
  const t = UI.V.salvatoT && UI.V.salvatoT[b.id], usa = b.impUsate === b.impVer;
  return '<div class="bs-salv"><span class="up">✓ tutto salvato</span>' + (t ? ' · ' + u.ora(t) : '') + ' · ' + (!b.acceso ? 'il bot è spento' : usa ? '<span class="up">in uso</span>' : 'in uso dal prossimo giro') +
    UI.qm('Ogni scelta si salva nel momento in cui la tocchi: non serve un tasto Salva. Il bot la usa dal giro successivo (entro ' + BS.app.S.impostazioni.cicloSec + ' secondi). Le posizioni già aperte restano con le regole con cui sono nate: le impostazioni nuove valgono per i nuovi acquisti.') + '</div>';
}
// display delle crypto nella riga «oggi · totale · Op» (stesso formato dell'originale)
window.tkHtml = function (b) {
  const L = b && b.sims; if (!L || !L.length) return '';
  const fm = v => u.prezzo(v), pc = v => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(Math.abs(v) < 10 ? 2 : 1) + '%';
  const lv = l => { if (!l) return ''; let x = ' <span class="tlv"><u class="le">E ' + fm(l.e) + '</u>'; if (l.s) x += ' <u class="ls">SL ' + fm(l.s) + '<u class="lp"> ' + pc((l.s - l.e) / l.e * 100) + '</u></u>'; if (l.t) x += ' <u class="lt">TP ' + fm(l.t) + '<u class="lp"> ' + pc((l.t - l.e) / l.e * 100) + '</u></u>'; return x + '</span>'; };
  const it = (x, i, d) => '<span class="ti' + (x.w ? ' on' : '') + (d ? ' dup' : '') + '"' + (d ? '' : ' style="--i:' + i + '"') + '><b>' + h(x.s) + '</b>' + (x.p ? ' <em>' + fm(x.p) + '</em>' : '') + lv(x.l) + '</span>';
  return '<span class="tk" data-n="' + L.length + '"><span class="tkr">' + L.map((x, i) => it(x, i, 0)).join('') + L.map((x, i) => it(x, i, 1)).join('') + '</span></span>';
};
function simsDi(b) {
  const P = BS.app.prezzi, L = b.universo.lista.slice(0, 12).map(x => {
    const pos = b.posizioni.find(p => p.sym === x.sym), ord = b.ordini.find(o => o.sym === x.sym);
    return {s: x.nome, p: P[x.sym] || (pos && pos.ultimo) || 0, w: !!(pos || ord), l: pos ? {e: pos.entry, s: pos.stop, t: pos.obiettivo} : null, i0: pos || ord ? 0 : 1};
  });
  return window.TKORD === 'aperte' ? L.sort((x, y) => x.i0 - y.i0) : L;
}

// ₿ spia del filtro BTC sulla card: lampeggia se acceso, spenta se tolto
const tagBtc = b => b.filtroBtc === false ? '<span class="bs-tag bs-btc off">₿ OFF</span>' : '<span class="bs-tag bs-btc on">₿ ON</span>';
function card(b) {
  const tot = totale(b), oggi = oggiDi(b), now = BS.app.ctx.ora(), lavora = b.posizioni.length || b.ordini.length || b.inCorso.length, err = erroriBot(b).length;
  const ls = !b.acceso && !b.posizioni.length ? 'off' : lavora ? 'work' : 'listen';
  const hl = !b.acceso ? 'off' : err ? 'h2' : b.blocco && b.blocco !== 'bot spento' ? 'h1' : '';
  const stato = b.acceso ? '<i class="bs-hl ' + hl + '"></i>acceso' : '<i class="bs-hl off"></i>spento';
  const att = b.acceso && b.accesoDa ? '⏱ attivo da ' + UI.durata(now - b.accesoDa) : b.creato > 0 ? 'creato ' + UI.fa(now - b.creato) : '';
  const ap = UI.aperta('det' + b.id, false);
  const pl = tot > 1e-9 ? 'g' : tot < -1e-9 ? 'p' : '', o = ap || (document.body.classList.contains('mini') && UI.V.miniAperti && UI.V.miniAperti[b.id]);
  return '<div class="bs-card' + (b.acceso ? '' : ' bs-spento') + (o ? ' o' : '') + '" data-bt="' + (b.modo === 'reale' ? 'mreal' : 'msim') + '" data-on="' + (b.acceso ? 1 : 0) + '" data-pl="' + pl + '" data-bid="' + b.id + '"><div class="bs-r"><b><i class="bs-anello" data-lv="man" data-ls="' + ls + '"></i>' + h(b.nome) + '<i class="bs-dir">▲</i>' + (UI.aniTitolo ? UI.aniTitolo(b) : '') + '</b>' +
    '<span class="bs-tags">' + (b.modo === 'reale' ? '<span class="bs-tag bs-re">REALE</span>' : '<span class="bs-tag">SIM</span>') + '<span class="bs-tag bs-man">MAN</span>' + tagBtc(b) + '</span>' +
    '<span class="bs-stato">' + stato + '</span>' + (att ? '<span class="bs-attivo">' + att + '</span>' : '') +
    '<span class="bs-tkl">oggi <span class="' + UI.k(oggi) + '">' + UI.n(oggi) + '</span> · totale <span class="' + UI.k(tot) + '">' + UI.n(tot) + '</span> USD · Op <b>' + b.nOp + '</b>' + window.tkHtml({sims: simsDi(b)}) + '</span>' +
    '<span class="bs-s">posizioni ' + b.posizioni.length + ' · ' + (b.acceso && BS.app.S.ultimoGiro ? 'controllo ' + UI.fa(now - BS.app.S.ultimoGiro) : 'attività ' + (ultimaAttivita(b) ? UI.fa(now - ultimaAttivita(b)) : 'mai')) + '</span></div>' +
    rigaRadar(b) + (b.modo === 'reale' && !BS.motore.strategiaConfermata(BS.app.S, b) ? '<div class="bs-gialla"><span>⚠ strategia non confermata</span>' + UI.qm('La strategia di questo bot non è CONFERMATA dal Lab su ' + b.tf + '. È solo un promemoria: non blocca niente.') + '</div>'
      : b.modo === 'reale' && b.profilo ? '<div class="bs-gialla"><span>⚠ confermata con le uscite base, non con il profilo</span>' + UI.qm('Il Lab ha confermato la strategia usando le uscite base. Il tuo animale gestisce rischio e uscite in modo diverso: guarda l\'anteprima nella sezione Profilo. È solo un promemoria: non blocca niente.') + '</div>' : '') +
    (b.modo === 'reale' && !BS.app.wallet ? '<div class="bs-gialla" style="color:var(--badv);border-color:#5a1d22"><span>🔐 wallet bloccato: il bot NON può comprare né vendere · sbloccalo nella pagina REALE</span></div>' : '') + tabellaLive(b) +
    '<div class="bs-pl"><span class="bs-pp">' + h(BS.strategie.ELENCO[b.strategia].nome) + '</span><span class="bs-pp">⏱ ' + b.tf + '</span>' + (b.profilo ? '' : '<span class="bs-pp">⚖️ ' + h(LIVN(b.soldi.livello)) + '</span>') +
    '<span class="bs-pp">' + (b.ordine.tipo === 'limite' ? '🎯 Limite' : '🛒 Mercato') + '</span><span class="bs-pp">💰 ' + u.usd(b.soldi.budget).replace(',00', '') + '</span></div>' +
    '<div class="bs-riga"><button class="bs-q bs-pw' + (b.acceso ? ' bs-off' : '') + '" data-az="accendi" data-bot="' + b.id + '">' + (b.acceso ? '⏹ Spegni' : '▶ Accendi') + '</button>' +
    '<button class="bs-q" data-az="vendiTutto" data-bot="' + b.id + '"' + (b.posizioni.length || b.ordini.length ? '' : ' disabled') + '>🧹 Vendi e annulla</button></div>' +
    '<div class="bs-riga" style="margin-top:6px"><button class="bs-q" style="flex:0 0 auto" data-az="logBot" data-bot="' + b.id + '">⬇️ Log</button><button class="bs-q" data-az="dettagliBot" data-bot="' + b.id + '">' + (ap ? '▲ Chiudi' : '▼ Dettagli') + '</button></div>' +
    (ap ? dettagli(b) : '') + '</div>';
}

function hud(B, reale) {
  // GUADAGNO / PERDITA = somma delle operazioni chiuse in utile / in perdita (dal diario); NETTO = risultato dei bot, posizioni aperte comprese
  const ids = new Set(B.map(b => b.id)), D = (BS.app.S.diario || []).filter(x => ids.has(x.b));
  const gu = D.reduce((a, x) => a + (x.pnl > 0 ? x.pnl : 0), 0), pe = D.reduce((a, x) => a + (x.pnl < 0 ? x.pnl : 0), 0), net = B.reduce((a, b) => a + totale(b), 0);
  const nOp = B.reduce((a, b) => a + b.nOp, 0), vin = B.reduce((a, b) => a + b.vinte, 0), aperte = B.reduce((a, b) => a + b.posizioni.length, 0);
  return UI.hh(reale ? 'BOT REALE' : 'BOT SIMULAZIONE') +
    '<div class="bs-hud' + (reale ? ' bs-hud-re' : '') + '"><div><i>GUADAGNO</i><b>' + UI.n(gu) + '</b></div><div><i>PERDITA</i><b class="' + (pe < 0 ? 'neg' : '') + '">' + Math.abs(pe).toFixed(2) + '</b></div>' +
    '<div><i>NETTO</i><b class="' + (net < 0 ? 'neg' : '') + '">' + UI.n(net) + '</b></div><div><i>BOT</i><b>' + B.filter(b => b.acceso).length + '/' + B.length + '</b></div>' +
    '<div><i>OPERAZIONI</i><b>' + nOp + (nOp ? ' · ' + Math.round(vin / nOp * 100) + '%' : '') + '</b></div><div><i>APERTE</i><b>' + aperte + '</b></div>' +
    '<div class="bs-hq"><span>' + (reale ? 'SOLDI VERI · USD' : 'SOLDI FINTI · USD') + '</span>' + UI.qm((reale ? 'Bot in REALE (soldi veri, commissioni incluse).' : 'Bot in simulazione (i bot dei pacchetti hanno il loro riquadro).') + ' GUADAGNO: somma delle operazioni chiuse in utile. PERDITA: somma di quelle chiuse in perdita. NETTO: guadagno − perdita + quello che stanno facendo le posizioni ancora aperte. OPERAZIONI: chiuse · percentuale di vincenti. Con il motore nel servizio i bot lavorano anche a schermo spento; nella pagina web (senza APK) solo con l\'app aperta.') + '</div></div>';
}
// ---------- 📦 PACCHETTO: griglia token × strategie in simulazione ----------
const PV = () => UI.V.pac = UI.V.pac || (() => { const st = BS.pacchetto.strategie(), pref = ['tartarugaTrend', 'crollo', 'trend', 'opportunista'].filter(x => st.includes(x));
  st.forEach(x => { if (pref.length < 4 && !pref.includes(x)) pref.push(x); });
  return {tokens: ['SOLUSDT', 'JUPUSDT', 'BONKUSDT', 'WIFUSDT'], strategie: pref, tf: 'auto', budget: 100}; })();
function formPacchetto() {
  const V = PV(), P = BS.pacchetto, n = V.tokens.length * V.strategie.length, troppi = n > P.MAX;
  const chip = (az, v, on, t) => '<button data-az="' + az + '" data-v="' + h(v) + '"' + (on ? ' class="on"' : '') + '>' + h(t) + '</button>';
  return '<div class="bs-b" style="margin-top:6px">' + UI.hh('📦 NUOVO PACCHETTO', 'Crea un bot per ogni combinazione token × strategia, tutti in SIMULAZIONE, accesi e con lo stesso capitale finto: così si vede quale strategia funziona su quale tipo di token nello stesso periodo. Per un confronto serio servono almeno 2–3 settimane. I risultati finiscono nella 📋 Diagnosi e le operazioni contano anche per la prova dal vivo del Lab. Massimo ' + P.MAX + ' bot: oltre, i giri diventano lenti.') +
    '<div class="mut" style="font-size:11px">token</div><div class="bs-seg">' + P.token().map(t => chip('pacTok', t.sym, V.tokens.includes(t.sym), t.nome)).join('') + '</div>' +
    '<div class="mut" style="font-size:11px">strategie</div><div class="bs-seg">' + P.strategie().map(id => chip('pacStr', id, V.strategie.includes(id), P.nomeStrat(id))).join('') + '</div>' +
    '<div class="mut" style="font-size:11px">timeframe' + UI.qm('CONSIGLIATO usa per ogni strategia il suo timeframe preferito (es. 🐢 Trend lento 4h). Se scegli un timeframe che una strategia non accetta, quella usa il suo consigliato.') + '</div><div class="bs-seg">' +
    [['auto', 'CONSIGLIATO']].concat(P.TFS.map(t => [t, t])).map(([v, t]) => chip('pacTf', v, V.tf === v, t)).join('') + '</div>' +
    '<div class="bs-riga" style="align-items:center"><span class="mut" style="font-size:11px;flex:none">capitale finto per bot $</span><input class="bs-inp" id="pacBudget" type="number" min="10" step="10" value="' + h(V.budget) + '" style="max-width:90px"></div>' +
    '<div class="bs-riga" style="margin-top:6px;align-items:center"><span class="' + (troppi ? 'dn' : n ? 'up' : 'mut') + '" style="font-size:12px;flex:1">' + n + ' bot' + (troppi ? ' · massimo ' + P.MAX : '') + '</span>' +
    '<button class="bs-hb" style="flex:none" data-az="pacCrea"' + (!n || troppi ? ' disabled' : '') + '>📦 CREA ' + n + ' BOT</button></div></div>';
}
const segno = x => (x > 0 ? '+' : '') + x.toFixed(2);
function sezPacchetto(P) {
  const S = BS.app.S, B = BS.pacchetto.bots(S, P.id), R = BS.pacchetto.righe(S, P), acc = B.filter(b => b.acceso).length;
  const tot = R.reduce((s, r) => s + (r.pnlUsd || 0), 0), op = R.reduce((s, r) => s + r.operazioni, 0), giorni = Math.max(0, Math.floor((BS.app.ctx.ora() - (P.t || 0)) / 86400e3));
  const toks = [...new Set(R.map(r => r.token))], strs = [...new Set(R.map(r => r.strategia))];
  // media % per operazione (non dollari): con l'importo dal rischio le strategie giornaliere comprano molto meno e in $ sembrerebbero sempre ≈ 0
  const cella = r => !r ? '<td class="mut">—</td>' : '<td><b class="' + ((r.mediaPct || 0) > 0 ? 'up' : (r.mediaPct || 0) < 0 ? 'dn' : 'mut') + '">' + (r.operazioni ? (r.mediaPct > 0 ? '+' : '') + String(r.mediaPct.toFixed(2)).replace('.', ',') + '%' : '·') + '</b><i>' + r.operazioni + ' op' + (r.aperte ? ' · ' + r.aperte + '●' : '') + '</i></td>';
  const mx = '<table class="bs-mx"><tr><th></th>' + toks.map(t => '<th>' + h(t) + '</th>').join('') + '</tr>' +
    strs.map(st => { const r0 = R.find(r => r.strategia === st); return '<tr><th>' + h(BS.pacchetto.nomeStrat(st)) + ' <i class="mut" style="font-style:normal">' + h(r0 ? r0.tf : '') + '</i></th>' + toks.map(t => cella(R.find(r => r.strategia === st && r.token === t))).join('') + '</tr>'; }).join('') + '</table>';
  const ap = !!UI.V.aperte['pacB' + P.id];
  return UI.sez('pac' + P.id, h(P.nome), B.length + ' bot · <span class="' + (tot > 0 ? 'up' : tot < 0 ? 'dn' : '') + '">' + segno(tot) + '</span>', () =>
    '<div class="mut" style="font-size:11px">' + giorni + ' giorni · ' + op + ' operazioni chiuse · ' + acc + '/' + B.length + ' accesi · $' + P.budget + ' finti per bot' + UI.qm('Ogni casella: media per operazione in % (operazioni chiuse, costi inclusi) e numero di operazioni; ● = posizioni ancora aperte. In % e non in $ perché con l\'importo dal rischio le strategie con stop larghi comprano meno: in dollari non sarebbero confrontabili. In alto il totale in $ del pacchetto. Pochi giorni dicono poco: guarda le caselle con più operazioni. I numeri completi (vincenti, perdita peggiore, calo massimo, ore in posizione) sono nella 📋 Diagnosi.') + '</div>' + mx +
    '<div class="bs-riga" style="margin-top:6px"><button class="bs-q bs-pw' + (acc ? ' bs-off' : '') + '" data-az="pacOnOff" data-p="' + h(P.id) + '">' + (acc ? '⏹ Spegni tutti' : '▶ Accendi tutti') + '</button>' +
    '<button class="bs-q" data-az="pacBot" data-p="' + h(P.id) + '">' + (ap ? '▲ Nascondi bot' : '▼ Mostra bot') + '</button><button class="bs-q bs-dg" style="flex:none" data-az="pacElimina" data-p="' + h(P.id) + '">🗑</button></div>' +
    (ap ? ordina(B).map(card).join('') : ''));
}
function bannerRecupero() {
  let n = 0; try { const t = localStorage.getItem(BS.stato.RECUPERO); n = t ? (JSON.parse(t).bots || []).length : 0; } catch (e) { /* niente */ }
  return n ? '<div class="bs-gialla" style="margin:6px 0"><span>♻️ trovata una copia con ' + n + ' bot · si recupera in Impostazioni → Avanzate → Backup</span></div>' : '';
}
UI.pagine.bot = function () {
  const S = BS.app.S, idP = new Set((S.pacchetti || []).map(p => p.id)), B = S.bots.filter(b => !b.pacchetto || !idP.has(b.pacchetto)), BR = S.bots.filter(b => b.modo === 'reale');
  let x = barra() + bannerRecupero() + '<div id="frTot">' + (BR.length ? hud(BR, true) : '') + (B.some(b => b.modo !== 'reale') || !(S.pacchetti || []).length ? hud(B.filter(b => b.modo !== 'reale'), false) : '') + '</div>' +
    '<div class="bs-riga" style="justify-content:flex-start"><button class="bs-hb" style="flex:none" data-az="nuovoBot">＋ CREA BOT</button>' + UI.qm('Crea un bot spento con impostazioni pronte: controllale in Dettagli → Impostazioni e accendilo. Per partire guidati: Impostazioni → Avanzate → procedura guidata.') +
    '<button class="bs-hb' + (UI.V.pacForm ? ' on' : '') + '" style="flex:none" data-az="pacForm">📦 PACCHETTO</button>' + UI.qm('Tanti bot insieme in simulazione: ogni token con ogni strategia, per confrontarle. I bot del pacchetto stanno nel suo riquadro e non entrano nei totali della simulazione qui sopra.') + '<span></span></div>';
  if (UI.V.pacForm) x += formPacchetto();
  x += (S.pacchetti || []).map(sezPacchetto).join('');
  x += B.length ? ordina(B).map(card).join('') : (S.pacchetti || []).length ? '' : '<div class="bs-b bs-vuoto">Nessun bot.<br><button class="bs-hb" style="margin-top:8px" data-az="guida">🧭 PROCEDURA GUIDATA</button></div>';

  return x;
};

// ---------- barra in cima come l'originale: tema · ⇅ ORDINA · MINIMALISTA ----------
const NMO = {acc: 'PREDEFINITO · ACCESI', pl: 'PROFITTO / PERDITA', pos: 'POSIZIONI', op: 'OPERAZIONI', ora: 'ORA CREAZIONE', nome: 'NOME'};
const leggiLS = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || 'null') || d; } catch (e) { return d; } };
UI.V.ord = leggiLS('aitol_ord', {k: 'acc', d: 1}); UI.V.mini = leggiLS('aitol_mini', false); UI.V.miniAperti = {};
document.body.classList.toggle('mini', !!UI.V.mini);
function ordina(B) {
  const {k, d} = UI.V.ord, V = {acc: b => b.acceso ? 1 : 0, pl: totale, pos: b => b.posizioni.length, op: b => b.nOp, ora: b => b.creato || 0};
  return B.slice().sort((x, y) => { let r = k === 'nome' ? String(x.nome).localeCompare(String(y.nome), 'it', {numeric: true}) * d : (V[k](y) - V[k](x)) * d; if (!r && k === 'acc') r = (y.creato || 0) - (x.creato || 0); return r || String(x.nome).localeCompare(String(y.nome), 'it', {numeric: true}); });
}
function barra() {
  const O = UI.V.ord, def = O.k === 'acc' && O.d === 1;
  return '<div id="minibar"><span id="aspSelPh"></span><span style="position:relative"><button class="ordb' + (def ? '' : ' on') + '" data-az="ordMenu">⇅ ' + (def ? 'ORDINA' : NMO[O.k].split(' ')[0] + (O.d === 1 ? ' ▼' : ' ▲')) + '</button>' +
    '<div class="ordm"' + (UI.V.ordAperto ? '' : ' hidden') + '>' + Object.keys(NMO).map(k => '<button class="oi' + (O.k === k ? ' on' : '') + '" data-az="ordSet" data-v="' + k + '"><i class="dot"></i><span>' + NMO[k] + '</span><b>' + (O.k === k ? (O.d === 1 ? '▼' : '▲') : '') + '</b></button>').join('') + '</div></span>' +
    '<button class="lsw' + (UI.V.mini ? ' on' : '') + '" data-az="miniSw"><span class="ll"><span>MINIMALISTA</span></span><span class="ltg"><b></b></span></button>' + UI.qm('MINIMALISTA acceso: i bot mostrano solo nome, stato e risultato. Tocca un bot per aprirlo. ⇅ ORDINA cambia l\'ordine dei bot (tocca di nuovo lo stesso criterio per invertire). Il menu a sinistra sceglie il tema: si regola in Impostazioni → 🎨 Aspetto.') + '</div>';
}

// ---------- azioni ----------
Object.assign(UI.azioni, {
  pacForm: () => { UI.V.pacForm = !UI.V.pacForm; UI.render(); },
  pacTok: el => { const V = PV(), v = el.dataset.v; V.tokens = V.tokens.includes(v) ? V.tokens.filter(x => x !== v) : V.tokens.concat(v); UI.render(); },
  pacStr: el => { const V = PV(), v = el.dataset.v; V.strategie = V.strategie.includes(v) ? V.strategie.filter(x => x !== v) : V.strategie.concat(v); UI.render(); },
  pacTf: el => { PV().tf = el.dataset.v; UI.render(); },
  pacCrea: async () => {
    const A = BS.app, V = PV(), inp = document.getElementById('pacBudget'), budget = inp ? +inp.value : V.budget;
    if (!(budget >= 10)) { UI.avvisa('Capitale finto per bot: almeno 10 $'); return; }
    V.budget = budget; const n = V.tokens.length * V.strategie.length;
    if (!await UI.chiedi({titolo: 'Creare ' + n + ' bot?', testo: V.tokens.length + ' token × ' + V.strategie.length + ' strategie, in SIMULAZIONE (soldi finti), accesi, $' + budget + ' finti ciascuno.', ok: 'CREA'})) return;
    const r = BS.pacchetto.crea(A.S, V, A.ctx.ora());
    A.ctx.log(null, '📦 creato ' + r.pacchetto.nome + ': ' + r.bots.length + ' bot in simulazione (' + V.tokens.map(BS.u.nome).join(', ') + ' × ' + V.strategie.map(BS.pacchetto.nomeStrat).join(', ') + ')', 'info');
    UI.V.pacForm = false; UI.V.aperte['pac' + r.pacchetto.id] = true; UI.salvaUI(); A.salva(); UI.render(); A.giroOra();
  },
  pacOnOff: el => {
    const A = BS.app, id = el.dataset.p, on = !BS.pacchetto.bots(A.S, id).some(b => b.acceso), n = BS.pacchetto.accendi(A.S, id, on, A.ctx.ora());
    A.ctx.log(null, '📦 ' + (on ? '▶ accesi ' : '⏹ spenti ') + n + ' bot del pacchetto', 'info'); A.salva(); UI.render(); if (on) A.giroOra();
  },
  pacBot: el => { const k = 'pacB' + el.dataset.p; UI.V.aperte[k] = !UI.V.aperte[k]; UI.salvaUI(); UI.render(); },
  pacElimina: async el => {
    const A = BS.app, P = (A.S.pacchetti || []).find(p => p.id === el.dataset.p); if (!P) return;
    const B = BS.pacchetto.bots(A.S, P.id), re = B.filter(b => b.modo === 'reale').length;
    if (!await UI.chiedi({titolo: 'Eliminare ' + P.nome + '?', testo: B.length - re + ' bot in simulazione spariscono, con le loro posizioni simulate. Le operazioni chiuse restano nel diario.' + (re ? ' ' + re + ' bot passati al reale restano, fuori dal pacchetto.' : '') + ' Se ti servono i risultati, fai prima la 📋 Diagnosi.', ok: 'ELIMINA', rosso: true})) return;
    const n = BS.pacchetto.elimina(A.S, P.id); A.ctx.log(null, '🗑 eliminato ' + P.nome + ' (' + n + ' bot)', 'info'); A.salva(); UI.render();
  },
  ordMenu: () => { UI.V.ordAperto = !UI.V.ordAperto; UI.render(); },
  ordSet: el => { const k = el.dataset.v, O = UI.V.ord; UI.V.ord = O.k === k ? {k, d: -O.d} : {k, d: 1}; UI.V.ordAperto = false; try { localStorage.setItem('aitol_ord', JSON.stringify(UI.V.ord)); } catch (e) {} UI.render(); },
  miniSw: () => { UI.V.mini = !UI.V.mini; UI.V.miniAperti = {}; try { localStorage.setItem('aitol_mini', JSON.stringify(UI.V.mini)); } catch (e) {} document.body.classList.toggle('mini', UI.V.mini); if (UI.V.mini) Object.keys(UI.V.aperte).forEach(k => { UI.V.aperte[k] = false; }); UI.render(); },
  lungoG: el => { const b = trovaBot(el.dataset.bot); b.lungo = b.lungo || {}; b.lungo.giorni = +el.dataset.v; BS.app.salva(); UI.botCambiato(b); UI.render(); },
  scadLim: el => { const b = trovaBot(el.dataset.bot); b.ordine.scadenzaOre = +el.dataset.v; BS.app.salva(); UI.botCambiato(b); UI.render(); },
  oppTf: el => { const b = trovaBot(el.dataset.bot), t = el.dataset.v, L = b.opp.tfs; if (L.includes(t)) { if (L.length === 1) { UI.avvisa('Serve almeno un timeframe'); return; } b.opp.tfs = L.filter(x => x !== t); } else b.opp.tfs = BS.TF_ELENCO.filter(x => L.includes(x) || x === t); BS.app.salva(); UI.botCambiato(b); UI.render(); },
  annullaOrdine: async el => {
    const b = trovaBot(el.dataset.bot), o = b.ordini.find(x => String(x.id) === el.dataset.o); if (!o) return;
    if (!await UI.chiedi({titolo: 'Annullare l\'ordine?', testo: 'Ordine limite su ' + o.nome + ' a ' + u.prezzo(o.livello) + '. Il posto si libera.', ok: 'ANNULLA ORDINE'})) return;
    b.ordini = b.ordini.filter(x => x !== o); BS.app.ctx.log(b, '✕ ' + o.nome + ': ordine limite annullato a mano', 'info'); BS.app.salva(); UI.render();
  },
  dettagliBot: el => { const id = 'det' + el.dataset.bot; UI.V.aperte[id] = !UI.aperta(id, false); if (!UI.V.aperte[id]) UI.V.miniAperti[el.dataset.bot] = false; UI.salvaUI(); UI.render(); },
  logBot: el => { const b = trovaBot(el.dataset.bot), L = BS.app.S.log.filter(l => l.bot === b.id).map(l => u.dataOra(l.t) + '  ' + l.testo).join('\n');
    UI.scarica('aitol-log-' + b.nome.replace(/[^\w-]+/g, '_') + '.txt', L || 'nessuna riga', 'text/plain'); },
  azzeraBot: async el => {
    const b = trovaBot(el.dataset.bot), A = BS.app;
    if (b.posizioni.length || b.inCorso.length || b.ordini.length) { UI.avvisa('Prima chiudi posizioni e ordini di ' + b.nome); return; }
    if (!await UI.chiedi({titolo: 'Azzera ' + b.nome + '?', testo: 'Risultati e contatori ripartono da zero con le stesse impostazioni e strategia. Il log resta.', ok: 'AZZERA'})) return;
    Object.assign(b, {pnl: 0, nOp: 0, vinte: 0, pnlGiorno: 0, cool: {}, ultimaCandela: {}}); A.S.diario = (A.S.diario || []).filter(x => x.b !== b.id);
    A.ctx.log(b, '🔄 ' + b.nome + ' azzerato: riparte da zero', 'info'); A.salva(); UI.render();
  },
  accendi: el => {
    const b = trovaBot(el.dataset.bot), A = BS.app;
    if (!b.acceso) { const e = BS.config.controllaBot(b); if (e.length) { UI.avvisa('Non posso accendere: ' + e[0]); return; } b.acceso = true; b.accesoDa = A.ctx.ora(); A.ctx.log(b, '▶️ bot acceso (' + BS.strategie.ELENCO[b.strategia].nome + ' · ' + b.tf + ')', 'info'); A.salva(); UI.render(); A.giroOra(); return; }
    b.acceso = false; b.accesoDa = 0; const n = b.ordini.length; b.ordini = [];
    A.ctx.log(b, '⏸ bot spento: niente nuovi acquisti' + (n ? ', ' + n + ' ordini limite annullati' : '') + (b.posizioni.length ? ' · le posizioni aperte restano sorvegliate' : ''), 'info'); A.salva(); UI.render();
  },
  filtroBtc: async el => {   // ₿ filtro BTC del bot: spegnerlo su un bot REALE chiede conferma
    const b = trovaBot(el.dataset.bind.split(':')[1]), A = BS.app, spegni = el.classList.contains('on'); if (!b) return;
    if (spegni && b.modo === 'reale' && !await UI.chiedi({titolo: 'Spegnere il ₿ filtro BTC?', testo: b.nome + ' è in REALE: senza filtro compra anche quando BTC crolla (niente ₿ pausa) e con BTC in ribasso non riduce l\'importo.', ok: 'SPEGNI', rosso: true})) return;
    b.filtroBtc = !spegni; A.ctx.log(b, b.filtroBtc ? '₿ filtro BTC acceso: pausa e taglio con BTC in ribasso di nuovo attivi' : '₿ filtro BTC spento: questo bot ignora la ₿ pausa e il taglio con BTC in ribasso', 'info'); A.salva(); UI.render();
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
    const A = BS.app, b = BS.config.nuovoBot({ora: A.ctx.ora()}); b.id = A.S.seq++; b.smart.attivo = true; b.nome = 'Bot ' + (A.S.bots.length + 1);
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
  livello: el => { const b = trovaBot(el.dataset.bot), prova = u.copia(b); BS.config.applicaLivello(prova, el.dataset.v); const e = BS.config.controllaBot(prova); if (e.length) { UI.avvisa(e[0]); return; } BS.config.applicaLivello(b, el.dataset.v); BS.app.salva(); UI.botCambiato(b); UI.render(); },
  universo: async el => {
    const b = trovaBot(el.dataset.bot), k = el.dataset.v, A = BS.app; b.universo.tipo = k; b.universo.aggiornato = 0;
    if (k === 'meme') { b.universo.lista = []; UI.render(); UI.avvisa('Cerco le meme affermate su Jupiter…', true); try { b.universo.lista = await BS.universi.meme(A.deps.tok); } catch (e) { UI.avvisa('Jupiter non raggiungibile: ' + e.message); } }
    else if (k === 'auto' || k === 'nate') b.universo.lista = b.universo.lista.filter(x => b.posizioni.some(p => p.sym === x.sym));
    else if (k !== 'mia') b.universo.lista = u.copia(BS.UNIVERSI[k].lista);
    A.salva(); UI.botCambiato(b); UI.render(); if (k === 'auto' || k === 'nate') A.giroOra();
  },
  togliCrypto: el => { const b = trovaBot(el.dataset.bot); b.universo.lista = b.universo.lista.filter(x => x.sym !== el.dataset.sym); b.universo.tipo = 'mia'; BS.app.salva(); UI.botCambiato(b); UI.render(); },
  aggiungiDex: el => {
    const b = trovaBot(el.dataset.bot), mint = el.dataset.mint, t = (UI.V.risDex || []).find(x => x.mint === mint); if (!t || !u.MINT_RE.test(mint)) return;
    const v = BS.universi.voce(t), gia = b.universo.lista.find(x => x.sym === v.sym || x.mint === mint);
    if (gia) { UI.avvisa(gia.nome + ' è già nella lista (stesso indirizzo)'); return; }
    b.universo.lista.push(v); b.universo.tipo = 'mia'; BS.app.ctx.log(b, '＋ ' + v.nome + ' aggiunta tramite indirizzo ' + u.corto(mint) + (t.verificato ? ' (verificata)' : ' (NON verificata)'), 'info'); BS.app.salva(); UI.botCambiato(b); UI.render();
  },
  aggiungiCrypto: el => {
    const b = trovaBot(el.dataset.bot), sym = el.dataset.sym; if (!/^[A-Z0-9]{2,12}USDT$/.test(sym)) return;
    if (!b.universo.lista.some(x => x.sym === sym)) { const noto = Object.values(BS.UNIVERSI).flatMap(x => x.lista).find(x => x.sym === sym); b.universo.lista.push(noto ? u.copia(noto) : {sym, nome: u.nome(sym), mint: null}); }
    b.universo.tipo = 'mia'; BS.app.salva(); UI.botCambiato(b); UI.render();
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
