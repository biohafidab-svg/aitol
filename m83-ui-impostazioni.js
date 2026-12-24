/* m83-ui-impostazioni.js — pagina IMPOSTAZIONI: mercato (pausa BTC), simulazione (costi, tetto per crypto, ritmo), telefono (schermo acceso),
   ⚙️ Avanzate (un solo punto per backup, log, prove, procedura guidata, azzeramento). */
(function (BS) {
'use strict';
const u = BS.u, h = u.esc, UI = BS.ui;
let wakeLock = null;

// nell'APK: salva in Download/AITOL (e se non riesce apre «Condividi»); nel browser: scaricamento normale
function scarica(nome, testo, tipo) {
  nome = nome.replace(/^bot-semplice-/, 'aitol-');
  if (BS.nativo && BS.nativo.presente()) {
    BS.nativo.salvaFile(nome, testo).then(r => UI.avvisa('💾 salvato in ' + r.dove, true), () => BS.nativo.condividiFile(nome, testo).catch(e => UI.avvisa(e.message)));
    return;
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([testo], {type: tipo || 'application/json'})); a.download = nome;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
const dataFile = () => new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '');
UI.scarica = scarica;

UI.pagine.impostazioni = function () {
  const A = BS.app, I = A.S.impostazioni, m = A.S.mercato, V = UI.V;
  const mercato = () => UI.ck('₿ pausa se BTC crolla', 'imp:pausaBtc.attiva', I.pausaBtc.attiva, 'Se BTC perde più della soglia nelle ultime 24 ore, nessun bot fa nuovi acquisti. Le uscite (stop, obiettivo, trailing) continuano sempre.') +
    (I.pausaBtc.attiva ? '<div class="bs-f">' + UI.campo('soglia −% in 24h', 'imp:pausaBtc.sogliaPct', I.pausaBtc.sogliaPct, {tipo: 'num'}) +
      '<label><span class="bs-lt">BTC adesso</span><div class="bs-inp ' + (m.pausa ? 'yel' : '') + '" style="border-style:dashed">' + (u.num(m.btc24h) ? u.pct(m.btc24h) + (m.pausa ? ' · PAUSA' : '') : '—') + '</div></label></div>' : '');
  const sim = () => '<div class="bs-f">' + UI.campo('commissione % per lato', 'imp:costi.feePct', I.costi.feePct, {tipo: 'num', aiuto: 'Costo applicato a ogni acquisto e a ogni vendita simulati.'}) +
    UI.campo('slippage % per lato', 'imp:costi.slipPct', I.costi.slipPct, {tipo: 'num', aiuto: 'Prezzo peggiore rispetto a quello di Binance, su ogni operazione simulata.'}) +
    UI.campo('priority fee $', 'imp:costi.prioUsd', I.costi.prioUsd, {tipo: 'num', aiuto: 'Costo fisso di rete Solana per ogni operazione (in dollari).'}) +
    UI.campo('tetto per crypto $', 'imp:tettoCryptoSim', I.tettoCryptoSim, {tipo: 'num', aiuto: 'Dollari massimi su una stessa crypto sommando tutti i bot in simulazione (bot su timeframe diversi possono sommarsi). 0 = nessun tetto.'}) +
    UI.campo('controlla ogni (secondi)', 'imp:cicloSec', I.cicloSec, {tipo: 'int', aiuto: 'Ogni quanto il bot guarda i prezzi. Le decisioni sui segnali si prendono comunque solo a candela chiusa.'}) + '</div>';
  const T = I.telefono, N = V.nativoInfo, app = BS.nativo.presente();
  const Mo = A.motore, mInfo = Mo && Mo.attivo ? '🧠 motore nel servizio ✓ · Node ' + (Mo.node || '?') + ' · ' + Mo.giri + ' giri · stato ricevuto ' + (Mo.ultimo ? UI.fa(Date.now() - Mo.ultimo) : '—') : '🧠 motore nella pagina' + (T.motore === false ? ' (scelto da te)' : '');
  const motore = () => app ? UI.ck('🧠 motore nel servizio (lavora a schermo spento, come Termux)', 'imp:telefono.motore', T.motore !== false, 'I giri, gli acquisti, le vendite e la protezione li fa Node.js dentro il servizio Android, che Android non addormenta a schermo spento. La pagina diventa solo la dashboard: mostra lo stato e manda le tue modifiche. La chiave del wallet resta nel telefono. Se lo cambi vale al prossimo avvio dell\'app. Se il motore non risponde entro 30 secondi, la pagina lavora da sola come prima.') + '<div class="mut" style="font-size:11px">' + mInfo + '</div>' : '';
  const schermo = () => motore() + (app ? UI.ck('🔋 lavora in sottofondo (schermo spento, app chiusa)', 'v:sottofondo', T.sottofondo, 'Servizio Android con la notifica fissa «AITOL attivo»: il telefono non sospende il bot. Se Android chiude l\'app per mancanza di memoria il bot si ferma: la notifica mostra l\'ora dell\'ultimo giro, così te ne accorgi.', 'sottofondo') +
      '<div class="bs-riga"><button class="bs-q" data-az="batteria">' + (N && N.batteriaLibera ? '✓ batteria senza limiti' : '🔋 BATTERIA SENZA LIMITI') + '</button><button class="bs-q" data-az="permNotifiche">' + (N && N.notifiche ? '✓ notifiche permesse' : '🔔 PERMETTI NOTIFICHE') + '</button></div>' +
      '<div class="bs-riga"><button class="bs-q" data-az="apriImp" data-v="sopra">' + (N && N.sopra ? '✓ può riaprirsi da sola' : '📲 MOSTRA SOPRA ALTRE APP') + '</button>' + UI.qm('Serve alla ⏰ sveglia: ogni 15 minuti Android controlla AITOL e, se l\'ha chiusa (memoria, crash, pulizia) o i giri sono fermi da 20 minuti, la riapre da sola e ti avvisa con una notifica. Senza questo permesso ti avvisa soltanto. Sui Xiaomi attiva anche «Mostra finestre pop-up durante l\'esecuzione in background» (pulsante PERMESSI XIAOMI).') + '</div>' +
      '<div class="bs-riga"><button class="bs-q" data-az="apriImp" data-v="autostart">🚀 AVVIO AUTOMATICO</button><button class="bs-q" data-az="apriImp" data-v="xiaomi">📱 PERMESSI XIAOMI</button>' + UI.qm('Pagine di Xiaomi che le impostazioni della batteria non coprono: avvio automatico (AITOL riparte dopo una chiusura o un riavvio) e permessi come «finestre pop-up in background». Se il telefono non le ha, si apre la pagina dell\'app nelle impostazioni di Android.') + '</div>' +
      (N && N.rianimazioni ? '<div class="mut" style="font-size:11px">⏰ sveglia: ' + N.rianimazioni + ' interventi · ultimo ' + new Date(N.ultimaRianimazione).toLocaleString('it-IT', {day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'}) + ' (' + (N.motivoRianimazione || '') + ')</div>' : '') +
      UI.et('NOTIFICHE', 'Acquisti, vendite, esiti in verifica, errori e depositi. Mai Telegram: solo notifiche del telefono.') + UI.seg('imp:telefono.notifiche', T.notifiche, [['off', 'spente'], ['reale', 'solo reale'], ['tutte', 'anche simulazione']])
    : '<div class="mut" style="font-size:11px">Nel browser il bot lavora solo con la pagina aperta. Il lavoro in sottofondo e le notifiche ci sono nell\'app Android (APK).</div>') +
    (app ? '<div class="bs-riga" style="margin-top:6px"><button class="bs-q" data-az="postazione">🖥 MODALITÀ POSTAZIONE</button>' + UI.qm('Per un telefono dedicato al bot, sempre in carica. Lo schermo resta acceso ma tutto nero e al minimo della luminosità: così Android/Xiaomi non rallenta l\'app e i giri lavorano come con l\'app in mano. Un piccolo LED verde si sposta ogni minuto per non segnare lo schermo. Tocca lo schermo per uscire. Consiglio: se il telefono lo permette, limita la carica all\'80% (Impostazioni → Batteria).') + '</div>' : '') +
    UI.ck('tieni lo schermo acceso mentre l\'app è aperta', 'v:schermo', !!wakeLock, 'Utile se guardi il bot lavorare.', 'schermo') +
    '<div class="bs-riga" style="margin-top:6px"><button class="bs-q" data-az="pacchettoChat">🧠 PACCHETTO PER UN\'ALTRA CHAT</button>' + UI.qm('Un solo file .md da dare a un\'altra chat per farle analizzare i dati e proporre strategie: dentro ci sono la richiesta già scritta, come leggere la diagnosi, la diagnosi completa, il log e il codice di strategie, indicatori, uscite, animali e Lab di questa versione. Non contiene chiavi, password né dati del wallet. Le strategie che proporrà vanno poi provate nel Lab.') + '</div>' +
    '<div class="bs-riga" style="margin-top:6px"><button class="bs-q" data-az="diagnosi">📋 DIAGNOSI PER CLAUDE</button>' + UI.qm('Crea un file compatto con i numeri per capire perché una strategia va bene o male: ogni operazione con fin dove è salita e scesa, il mercato all\'ingresso, i costi veri, i segnali saltati per motivo, il Lab e il sottofondo. Mandalo a Claude. Non contiene chiavi, password né dati del wallet.') + '</div>' +
    (app ? '<div class="bs-riga" style="margin-top:6px"><span class="mut" style="font-size:11px;flex:1">versione ' + h((N && N.versione) || BS.VERSIONE) + (UI.V.aggErr ? ' · ' + h(UI.V.aggErr) : '') + '</span><button class="bs-q" style="flex:none" data-az="controllaAgg">↻ CONTROLLA AGGIORNAMENTI</button></div>' : '');
  const proveRis = V.proveRis ? '<div style="margin-top:6px">' + (V.proveRis.carico ? '<div class="bs-vuoto">eseguo le prove…</div>' :
    '<div class="' + (V.proveRis.ko ? 'bs-gialla' : 'bs-blu') + '">' + (V.proveRis.ko ? '✗ ' + V.proveRis.ko + ' prove NON superate' : '✓ tutte le ' + V.proveRis.righe.length + ' prove superate') + '</div>' +
    V.proveRis.righe.map(r => '<div class="bs-prova"><span class="' + (r.ok ? 'up' : 'dn') + '">' + (r.ok ? '✓' : '✗') + '</span> ' + h(r.nome) + '<div class="d">' + h(r.dettaglio) + '</div></div>').join('')) + '</div>' : '';
  const vecchio = A.S.bots.length && (!A.S.ultimoBackup || A.ctx.ora() - A.S.ultimoBackup > 86400e3);   // promemoria: solo qui, non in evidenza
  const avanzate = () => UI.sez('av-backup', '💾 Backup e log', leggiRecupero() ? '<span class="yel">♻️ copia</span>' : '<span class="' + (vecchio ? 'yel' : '') + '">' + (A.S.ultimoBackup ? 'ultimo ' + UI.fa(A.ctx.ora() - A.S.ultimoBackup) : 'mai') + '</span>',
      (vecchio ? '<div class="bs-gialla"><span>💾 ultimo backup: ' + (A.S.ultimoBackup ? UI.fa(A.ctx.ora() - A.S.ultimoBackup) : 'mai') + ' · conviene farne uno</span></div>' : '') +
      recupero() +
      '<div class="bs-riga"><button class="bs-q" data-az="esporta">⬇️ Esporta</button><button class="bs-q" data-az="importa">⬆️ Importa</button></div>' +
      '<button class="bs-q bs-larga" data-az="esportaLog">⬇️ Log completo (tutti i bot)</button>') +
    UI.sez('av-reale', '💰 Reale', BS.motore.realeAperto(A.S) ? '<span class="up">aperto</span>' : 'chiuso', () => UI.realeImpostazioni()) +
    UI.sez('av-prove', '🧪 Prove del motore', BS.prove.ELENCO.length + ' prove', '<button class="bs-hb bs-larga" style="justify-content:center" data-az="prove">▶ ESEGUI LE PROVE</button>' + proveRis) +
    UI.sez('av-altro', '🧭 Altro', '', '<button class="bs-q bs-larga" data-az="guida">🧭 Procedura guidata</button><button class="bs-q bs-dg bs-larga" data-az="azzera">🔄 Azzera tutto</button>' +
      '<div class="mut" style="font-size:10px;margin-top:8px">versione ' + h(BS.VERSIONE) + ' · ora del server Binance ' + (A.fonte.offset() ? (A.fonte.offset() > 0 ? '+' : '') + Math.round(A.fonte.offset() / 1000) + ' s rispetto al telefono' : 'allineata') + '</div>');
  return UI.hh('IMPOSTAZIONI') + '<div class="bs-b">' + UI.sez('im-mercato', '₿ Mercato', I.pausaBtc.attiva ? 'pausa a −' + I.pausaBtc.sogliaPct + '%' : 'spenta', mercato, true) +
    UI.sez('im-sim', '🧪 Simulazione', I.costi.feePct + '% + ' + I.costi.slipPct + '%', sim) +
    UI.sez('im-schermo', '📱 Telefono', app ? (T.sottofondo ? '<span class="up">sottofondo</span>' : 'solo app aperta') : (wakeLock ? 'schermo acceso' : ''), schermo) +
    UI.sez('im-aspetto', '🎨 Aspetto', window.ASPO ? h(document.getElementById('aspsel') ? document.getElementById('aspsel').value : '') : '', () => '<div id="aspPh"></div>') +
    UI.sez('im-av', '⚙️ Avanzate', leggiRecupero() ? '<span class="yel">♻️ copia da recuperare</span>' : vecchio ? '<span class="yel">💾 backup</span>' : '', avanzate) + '</div>';
};

// ♻️ copia automatica messa da parte all'avvio (riserva con più bot dello stato attuale)
function leggiRecupero() { try { const t = localStorage.getItem(BS.stato.RECUPERO); if (!t) return null; const R = BS.stato.importa(t); return R.bots.length ? R : null; } catch (e) { return null; } }
function recupero() {
  const R = leggiRecupero(); if (!R) return '';
  const t = R.tSalvato || Math.max(R.creato || 0, ...(R.diario || []).map(d => d.t || 0), ...(R.log || []).map(l => l.t || 0));
  return '<div class="bs-gialla" style="display:block"><span>♻️ copia automatica: ' + R.bots.length + ' bot' + (t ? ' · ' + new Date(t).toLocaleString('it-IT') : '') + '</span>' +
    UI.qm('Copia dei bot trovata all\'avvio, più ricca dello stato attuale (per esempio dopo l\'aggiornamento 2.3.38 che poteva cancellare i bot). AGGIUNGI mette i bot recuperati accanto a quelli di adesso, in simulazione come erano. SOSTITUISCI riporta tutto com\'era, impostazioni comprese (prima scarico una copia di adesso).') +
    '<div class="bs-riga" style="margin-top:6px"><button class="bs-q bs-go" data-az="recAggiungi">＋ AGGIUNGI</button><button class="bs-q" data-az="recSostituisci">↺ SOSTITUISCI</button><button class="bs-q bs-dg" style="flex:none" data-az="recScarta">✕</button></div></div>';
}
// testi condivisi da 📋 Diagnosi, ⬇️ Log e 🧠 Pacchetto per un'altra chat
async function testoDiagnosi() {
  const A = BS.app; let apk = null; try { if (BS.nativo.presente()) apk = await BS.nativo.info(); } catch (e) {}
  const ls = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  return BS.diagnosi.crea(A.S, {ora: A.ctx.ora(), apk, rete: A.ctx.statoRete ? A.ctx.statoRete() : null, motore: A.motore ? A.motore.info() : {nelServizio: false},
    sottofondo: {ultimoGiroServizio: +ls('aitol_giroServ') || null, giriFatti: +ls('aitol_giriFatti') || null, durataGiroMs: +ls('aitol_giroDurata') || null}});
}
function testoLog() { const S = BS.app.S, nomi = Object.fromEntries(S.bots.map(b => [b.id, b.nome])); return S.log.map(l => new Date(l.t).toLocaleString('it-IT') + (l.bot && nomi[l.bot] ? ' [' + nomi[l.bot] + ']' : '') + ' ' + l.testo).join('\n'); }
// codice dei moduli preso dall'app stessa (la pagina contiene tutti i moduli, ognuno preceduto da «/* ===== nome ===== */»)
const SORGENTI = ['m10-indicatori.js', 'm11-indicatori-extra.js', 'm20-strategie.js', 'm21-iniettate.js', 'm35-profili.js', 'm40-uscite.js', 'm45-prova-rapida.js', 'm46-lab.js'];
function sorgente(f) {
  for (const sc of document.scripts) { const t = sc.textContent || '', a = t.indexOf('/* ===== ' + f + ' ====='); if (a < 0) continue; const b = t.indexOf('/* ===== m', a + 12); return t.slice(a, b < 0 ? t.length : b).trim(); }
  return '(modulo ' + f + ' non trovato in questa versione)';
}
const PROMPT_CHAT = `# 1. Richiesta (da leggere per prima)

Questo file viene dall'app AITOL: bot di trading crypto su Solana/Jupiter, solo acquisti (spot long), che gira su uno smartphone Android. Contiene, nell'ordine: questa richiesta, come leggere la diagnosi, la diagnosi completa (JSON), il log e il codice di strategie, indicatori, uscite, animali, prova sul passato e Lab. Rispondi in italiano.

Cosa ti chiedo:
1. Analizza i dati: quali strategie, timeframe e tipi di uscita vanno meglio o peggio, nel Lab (sul passato) e dal vivo (operazioni in simulazione); dove si perde (ingressi sbagliati, stop, pareggio, trailing, costi, mercato).
2. Tieni separati FATTI (numeri presi dai dati), IPOTESI (spiegazioni possibili) e PROPOSTE. Se una cosa non si può capire dai dati scrivi «non determinabile con le informazioni disponibili»: non inventare.
3. Proponi al massimo 1 o 2 strategie nuove (o modifiche), con regole semplici, poche, fisse e scritte PRIMA di qualunque prova, nel formato delle strategie di m20-strategie.js e usando solo gli indicatori che esistono in m10-indicatori.js (o dicendo chiaramente quale indicatore andrebbe aggiunto).
4. Spiega perché dovrebbe funzionare e in quali mercati NON funzionerà.

Regole importanti:
- Niente promesse di guadagno. Una proposta resta un'ipotesi finché non passa il Lab dell'app (studio 70% / verifica 30% con correzione di Holm) e poi la prova dal vivo in simulazione.
- Attenzione all'autoinganno: una regola pensata guardando questi stessi risultati tende ad adattarsi al passato. Meglio poche regole sensate che tante regole «aggiustate».
- I soldi veri restano bloccati finché il Lab non conferma una strategia; la chiave del wallet non è in questo file e non va mai chiesta.
- Non c'è Telegram; i bot comprano solo per indirizzo (mint); i token nuovi partono in simulazione.`;
const GLOSSARIO = `- **leggimi** (dentro la diagnosi): spiegazione breve dei campi scritta dall'app.
- **operazioni**: una per operazione chiusa. s = strategia, sub = strategia usata davvero (per l'Opportunista), tf = timeframe, sym = coppia, b = id del bot, pnlPct / pnl = risultato % e in $ (costi inclusi), mfe / mae = fin dove il prezzo è salito / sceso dopo l'ingresso (%), m = motivo dell'uscita (stop, pareggio, trailing, obiettivo, tempo, regola della strategia), dur = durata in ms, i = mercato all'ingresso, so = slittamento in uscita %, uv = tipo di uscite del bot, modo = sim (soldi finti) o reale.
- **lab**: giudizio sul passato. Ogni riga è strategia × timeframe × uscite (u) con le operazioni di tutte le crypto insieme. nS / mS = operazioni e media % nello STUDIO (primo 70% della storia); nV / mV / tV = operazioni, media % e t-statistica nella VERIFICA (ultimo 30%). g = giudizio: «candidata» (passa la correzione di Holm per il numero di prove), «confermata» (candidata + prova dal vivo positiva), «debole» (positiva ma non abbastanza da escludere la fortuna), «scartata», «pochi dati». m = numero di prove del giro, migliore.serve = t necessario. giro = data del giro per le prove conservate da giri precedenti. confrontoUscite = stessa strategia con uscite diverse.
- **pacchetti**: griglie di bot in simulazione (token × strategia) per confrontare le strategie dal vivo nello stesso periodo.
- **bots**: impostazioni e stato dei bot (uscite: pareggio, trailing, scadenza; profilo = animale).
- **mercato / cronologia**: regime di BTC (ribasso lento = sotto la media 200 giorni in discesa; rapido = sotto la media 50 giorni).
- **occasioni**: per ogni giorno (UTC) le crypto delle liste salite ≥ +3% (o con massimo ≥ +5%) e perché non sono state comprate (motivi con quante volte, «nessun segnale delle strategie», blocchi dei bot); fuoriDalleListe = le più salite su Binance che nessun bot guarda.
- **segnaliScartati / ordiniLimite / costiVeri**: segnali saltati per motivo, ordini limite (eseguiti, scaduti, scappati) e costi veri misurati.
- **log**: righe [data, bot, tipo, testo] degli ultimi eventi.`;
// scelta di un file di backup (usata anche dalla procedura guidata quando lo stato è vuoto)
UI.scegliBackup = function () {
  let inp = document.getElementById('fileImporta');
  if (!inp) { inp = document.createElement('input'); inp.type = 'file'; inp.id = 'fileImporta'; inp.accept = '.json,application/json'; inp.className = 'bs-nascosto'; document.body.appendChild(inp); }
  inp.onchange = () => {
    const f = inp.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = async () => {
      let S; try { S = BS.stato.importa(String(r.result)); } catch (e) { UI.avvisa(e.message); return; }
      const vuoto = !BS.app.S.bots.length && !BS.app.S.log.length;
      if (!await UI.chiedi({titolo: 'Ripristinare il backup?', testo: S.bots.length + ' bot nel file.' + (vuoto ? '' : ' Lo stato attuale verrà sostituito (prima scarico una copia di quello attuale).'), ok: 'RIPRISTINA', rosso: !vuoto})) return;
      if (!vuoto) scarica('bot-semplice-prima-di-importare-' + dataFile() + '.json', BS.stato.esporta(BS.app.S));
      S.impostazioni.guidaFatta = true; BS.app.sostituisci(S); UI.guida.chiudi(); UI.avvisa('Backup ripristinato', true);
    };
    r.readAsText(f);
  };
  inp.value = ''; inp.click();
};

const RPC_OK = /^https:\/\/(api\.mainnet-beta\.solana\.com|solana-rpc\.publicnode\.com|rpc\.ankr\.com\/solana[\w/]*|[a-z0-9-]+\.helius-rpc\.com|[a-z0-9.-]+\.quiknode\.pro|solana-mainnet\.g\.alchemy\.com)(\/[\w\-/?=&.]*)?$/i;
UI.validaImp = {'reale.rpc': v => RPC_OK.test(v) ? '' : 'Nodo non ammesso: usa api.mainnet-beta.solana.com, publicnode, ankr, helius, quiknode o alchemy (https)', 'reale.jupKey': v => !v || /^[\w-]{8,80}$/.test(v) ? '' : 'chiave Jupiter non valida'};
UI.realeImpostazioni = function () {
  const A = BS.app, I = A.S.impostazioni, R = I.reale;
  return UI.ck('🛡 protezione su Jupiter', 'imp:reale.protezioneJup', R.protezioneJup !== false, 'Dopo ogni acquisto reale da almeno 10 $ mette su Jupiter stop + obiettivo: se il telefono perde la rete, lo stop resta attivo. Lo stop su Jupiter segue pareggio e trailing. Mentre è attiva i token stanno nel vault di Jupiter (custodito da Privy), non nel wallet. Costa circa 2 piccole transazioni in più per operazione. Provata dal collaudo del 17/12.') +
    UI.ck('sblocco manuale del reale', 'sbloccoManuale', R.sbloccoManuale, 'Apre il reale anche se nessuna strategia è confermata dal Lab. Chiede due conferme. Sulla card dei bot reali resta la riga gialla «⚠ strategia non confermata», senza blocchi.', 'ckReale') +
    UI.ck('nuove nate anche in reale', 'nateReale', I.nateReale, 'Le nuove nate (token di poche ore) sono di base solo in simulazione. Con questo sblocco anche in reale, con il tetto per token qui sotto.', 'ckReale') +
    '<div class="bs-f">' + UI.campo('tetto nuove nate $ per token', 'imp:tettoNate', I.tettoNate, {tipo: 'num'}) +
    UI.campo('riserva SOL commissioni', 'imp:reale.riservaSol', R.riservaSol, {tipo: 'num', aiuto: 'Sotto questa quantità di SOL nel wallet il bot non compra (servono SOL per vendere).'}) +
    UI.campo('slippage max %', 'imp:reale.slippageMaxPct', R.slippageMaxPct, {tipo: 'num', aiuto: 'Limite massimo nel codice: ' + BS.reale.LIMITI.slippageMaxPct + '%.'}) +
    UI.campo('impatto prezzo max %', 'imp:reale.impattoMaxPct', R.impattoMaxPct, {tipo: 'num'}) +
    UI.campo('distanza max dal prezzo %', 'imp:reale.divergenzaMaxPct', R.divergenzaMaxPct, {tipo: 'num', aiuto: 'Se il prezzo di Jupiter è più lontano di così dal riferimento (Binance o grafico), l\'acquisto non si fa: pool sospetto o dati sbagliati.'}) +
    UI.campo('commissione priorità max SOL', 'imp:reale.solCommissioniMax', R.solCommissioniMax, {tipo: 'num'}) +
    UI.campo('nodo RPC Solana', 'imp:reale.rpc', R.rpc, {lungo: true, aiuto: 'Il nodo pubblico è gratuito ma lento e limitato. Puoi usare un nodo tuo (Helius, QuickNode, Alchemy, Ankr, PublicNode). Prima di sbloccare il wallet il bot controlla che sia davvero Solana mainnet.'}) +
    UI.campo('chiave API Jupiter (facoltativa)', 'imp:reale.jupKey', R.jupKey, {lungo: true, aiuto: 'Senza chiave Jupiter concede poche richieste al secondo: va bene per pochi bot. La chiave gratuita si crea su portal.jup.ag. Resta solo su questo telefono.'}) + '</div>';
};
Object.assign(UI.azioni, {
  sottofondo: async () => { const A = BS.app, T = A.S.impostazioni.telefono; T.sottofondo = !T.sottofondo; A.salva(); await A.servizio().catch(e => UI.avvisa(e.message)); UI.render(); },
  batteria: () => BS.nativo.batteria().catch(e => UI.avvisa(e.message)),
  apriImp: el => BS.nativo.apriImpostazione(el.dataset.v).then(r => { if (r && r.ripiego) UI.avvisa('Questa pagina non c\'è sul tuo telefono: ti ho aperto le impostazioni di AITOL'); }).catch(e => UI.avvisa(e.message)),
  permNotifiche: () => BS.nativo.permessoNotifiche().then(() => setTimeout(() => BS.app.leggiInfoNativo(), 4000), e => UI.avvisa(e.message)),
  ckReale: async el => {
    const A = BS.app, k = el.dataset.bind, I = A.S.impostazioni, on = k === 'sbloccoManuale' ? I.reale.sbloccoManuale : I.nateReale;
    if (!on) {
      const t = k === 'sbloccoManuale' ? ['Apri il reale senza strategia confermata', 'Il Lab non ha confermato nessuna strategia: non c\'è nessuna prova che il bot guadagni. Con soldi veri puoi perdere quello che metti.'] : ['Nuove nate in reale', 'Token di poche ore: truffe frequenti, prezzi che crollano in minuti, rivendita a volte impossibile. Il semaforo aiuta ma non garantisce.'];
      if (!await UI.chiedi({titolo: '1/2 · ' + t[0], testo: t[1], ok: 'HO CAPITO', rosso: true})) return;
      if (!await UI.chiedi({titolo: '2/2 · Conferma', testo: 'Confermi lo sblocco? Lo puoi richiudere quando vuoi.', ok: 'SBLOCCA', rosso: true})) return;
    }
    if (k === 'sbloccoManuale') I.reale.sbloccoManuale = !on; else I.nateReale = !on;
    A.ctx.log(null, (on ? '🔒 chiuso: ' : '🔓 sbloccato (doppia conferma): ') + (k === 'sbloccoManuale' ? 'reale manuale' : 'nuove nate in reale'), on ? 'info' : 'avviso'); A.salva(); UI.render();
  },
  schermo: async () => {
    if (wakeLock) { try { await wakeLock.release(); } catch (e) {} wakeLock = null; UI.render(); return; }
    if (!('wakeLock' in navigator)) { UI.avvisa('Questo browser non permette di tenere lo schermo acceso'); return; }
    try { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; UI.aggiorna(); }); UI.avvisa('Schermo acceso finché l\'app resta aperta', true); }
    catch (e) { UI.avvisa('Non riuscito: ' + e.message); }
    UI.render();
  },
  diagnosi: async () => { scarica('aitol-diagnosi-' + dataFile() + '.json', await testoDiagnosi()); UI.avvisa('Diagnosi creata: mandala a Claude', true); },
  pacchettoChat: async () => {
    const testo = PROMPT_CHAT + '\n\n# 2. Come leggere la diagnosi\n\n' + GLOSSARIO + '\n\n# 3. Diagnosi completa (JSON)\n\n```json\n' + await testoDiagnosi() + '\n```\n\n# 4. Log completo\n\n```text\n' + testoLog() + '\n```\n\n# 5. Codice di AITOL ' + BS.VERSIONE + ' (strategie, indicatori, uscite, animali, prova sul passato, Lab)\n\n' +
      SORGENTI.map(f => '## ' + f + '\n\n```javascript\n' + sorgente(f) + '\n```').join('\n\n') + '\n';
    scarica('aitol-per-analisi-' + dataFile() + '.md', testo, 'text/markdown'); UI.avvisa('Pacchetto creato (' + Math.round(testo.length / 1024) + ' KB): mandalo a un\'altra chat', true);
  },
  esporta: () => { BS.app.S.ultimoBackup = BS.app.ctx.ora(); BS.app.salva(); scarica('bot-semplice-backup-' + dataFile() + '.json', BS.stato.esporta(BS.app.S)); UI.avvisa('Backup scaricato', true); UI.render(); },
  esportaLog: () => scarica('bot-semplice-log-' + dataFile() + '.txt', testoLog(), 'text/plain'),
  importa: () => UI.scegliBackup(),
  recAggiungi: async () => {
    const R = leggiRecupero(), A = BS.app; if (!R) return;
    const reali = R.bots.filter(b => b.modo === 'reale').length;
    if (!await UI.chiedi({titolo: 'Aggiungere ' + R.bots.length + ' bot?', testo: 'I bot recuperati si aggiungono a quelli di adesso con le loro operazioni chiuse.' + (reali ? ' ' + reali + ' erano in REALE: tornano in simulazione e spenti, per sicurezza.' : ''), ok: 'AGGIUNGI'})) return;
    R.bots.forEach(b => { if (b.modo === 'reale') { b.modo = 'sim'; b.acceso = false; b.posizioni = []; b.ordini = []; b.inCorso = []; } });
    const n = BS.stato.unisci(A.S, R); try { localStorage.removeItem(BS.stato.RECUPERO); } catch (e) {}
    A.ctx.log(null, '♻️ recuperati ' + n + ' bot dalla copia automatica', 'info'); A.salva(); UI.avvisa(n + ' bot recuperati', true); UI.render();
  },
  recSostituisci: async () => {
    const R = leggiRecupero(), A = BS.app; if (!R) return;
    if (!await UI.chiedi({titolo: 'Riportare tutto com\'era?', testo: R.bots.length + ' bot, impostazioni e Lab della copia. Lo stato di adesso viene sostituito (prima scarico una copia).', ok: 'SOSTITUISCI', rosso: true})) return;
    scarica('bot-semplice-prima-del-recupero-' + dataFile() + '.json', BS.stato.esporta(A.S));
    try { localStorage.removeItem(BS.stato.RECUPERO); } catch (e) {}
    R.impostazioni.guidaFatta = true; A.sostituisci(R); UI.avvisa('Copia ripristinata', true);
  },
  recScarta: async () => {
    if (!await UI.chiedi({titolo: 'Eliminare la copia automatica?', testo: 'Non si potrà più recuperare.', ok: 'ELIMINA', rosso: true})) return;
    try { localStorage.removeItem(BS.stato.RECUPERO); } catch (e) {} UI.render();
  },
  prove: async () => {
    UI.V.proveRis = {carico: true}; UI.render();
    const righe = await BS.prove.esegui();
    UI.V.proveRis = {righe, ko: righe.filter(r => !r.ok).length}; UI.render();
  },
  azzera: async () => {
    if (!await UI.chiedi({titolo: 'Azzerare tutto?', testo: 'Spariscono bot, posizioni simulate, impostazioni e registro.', ok: 'AVANTI', rosso: true})) return;
    if (!await UI.chiedi({titolo: 'Sei sicuro?', testo: 'Seconda conferma: l\'operazione non si annulla. Prima scarico un backup.', ok: 'AZZERA', rosso: true})) return;
    scarica('bot-semplice-prima-di-azzerare-' + dataFile() + '.json', BS.stato.esporta(BS.app.S));
    BS.app.sostituisci(BS.stato.nuovoStato(BS.app.ctx.ora())); UI.V.pag = 'bot'; UI.guida.apri();
  }
});
})(globalThis.BS = globalThis.BS || {});
