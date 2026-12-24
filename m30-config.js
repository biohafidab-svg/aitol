/* m30-config.js — valori di base, livelli (prudente/normale/aggressivo = SOLO soldi e rischio), universi, creazione e controllo di un bot. */
(function (BS) {
'use strict';
const u = BS.u;

// Livelli: parlano di soldi, non dei parametri della strategia (decisione dopo la revisione).
BS.LIVELLI = {
  prudente: {nome: 'Prudente', icona: '🛡️', importo: 5, posMax: 2, frenoPct: 10, descr: 'pochi acquisti, importi piccoli'},
  normale: {nome: 'Normale', icona: '⚖️', importo: 10, posMax: 3, frenoPct: 15, descr: 'equilibrio'},
  aggressivo: {nome: 'Aggressivo', icona: '🚀', importo: 15, posMax: 4, frenoPct: 25, descr: 'più operazioni, freno più largo'}
};

// Universi. Candele e prezzi da Binance quando la crypto c'è; mint e decimali servono al REALE (si compra solo tramite indirizzo).
// meme / auto / nate: crypto solo-Solana ('sol:<mint>'), liste riempite da Jupiter (m68), candele da GeckoTerminal.
const c = (sym, mint, dec) => ({sym, nome: u.nome(sym), mint: mint || null, dec: Number.isInteger(dec) ? dec : null});
const s = (mint, nome, dec) => { BS.nomi = BS.nomi || {}; BS.nomi['sol:' + mint] = nome; return {sym: 'sol:' + mint, nome, mint, dec}; };
BS.UNIVERSI = {
  eco: {nome: '🌐 Ecosistema Solana', lista: [c('SOLUSDT', 'So11111111111111111111111111111111111111112', 9), c('JUPUSDT', 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN', 6),
    c('RAYUSDT', '4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R', 6), c('PYTHUSDT', 'HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3', 6),
    c('JTOUSDT', 'jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2f9mCL', 9), c('BONKUSDT', 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263', 5),
    c('WIFUSDT', 'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm', 6),
    // token di Solana anche su Binance (le candele arrivano da Binance se la coppia c'è e il prezzo coincide; altrimenti esclusi con una riga nel log)
    s('pumpCmXqMfrsAkQ5r49WcJnRayYRqmXz6ae8H7H9Dfn', 'PUMP', 6), s('6p6xgHyF7AeE6TZkSmFsko444wqoP15icUSqi2jfGiPN', 'TRUMP', 6),
    s('2zMMhcVQEXDtdE6vsFS7S7D5oUodfJHE8vd1gnBouauv', 'PENGU', 6), s('rndrizKT3MK1iimdxRdWabcF7Zg7AR5T4nud4EkHBof', 'RENDER', 8)]},   // GRASS tolta: non è su Binance, i bot la saltavano sempre
  // 🏆 Top 100 (o 200): lista aggiornata ogni giorno dalla classifica per capitalizzazione (m68); questa è solo la riserva
  grandi: {nome: '🏆 Top 100', top: true, lista: [c('BTCUSDT'), c('ETHUSDT'), c('SOLUSDT', 'So11111111111111111111111111111111111111112', 9), c('BNBUSDT'), c('XRPUSDT'), c('ADAUSDT'), c('DOGEUSDT'), c('LINKUSDT')]},
  mia: {nome: '📋 Mia lista', lista: []},
  meme: {nome: '🐸 Meme affermate', lista: [], dex: true},
  auto: {nome: '🤖 Automatico', lista: [], dex: true},
  nate: {nome: '🐣 Nuove nate', lista: [], dex: true}
};

BS.impostazioniBase = () => ({
  cicloSec: 20,
  pausaBtc: {attiva: true, sogliaPct: 3},              // BTC −3% in 24h → niente nuovi acquisti (le uscite continuano)
  costi: {feePct: 0.1, slipPct: 0.1, prioUsd: 0.01},   // simulazione: commissione e slippage per lato, priority fee in $ per operazione
  tettoCryptoSim: 0,                                    // $ massimi su una stessa crypto sommando tutti i bot in simulazione (0 = nessun tetto)
  paramStrategie: {},                                   // modifiche dell'utente ai parametri delle strategie
  iniettate: [],                                        // strategie iniettate (regole JSON, mai codice)
  guidaFatta: false,
  nateReale: false, tettoNate: 5,
  telefono: {sottofondo: true, notifiche: 'reale', motore: true},   // motore: 🧠 i giri li fa Node.js nel servizio Android (non la pagina)
  strategieSpente: [], labAuto: true,                   // strategie spente (pagina STRATEGIE) · Lab automatico in simulazione     // solo APK: servizio Android e notifiche del telefono
  aspetto: {},                                          // solo grafica (m88)                       // nuove nate in reale: solo con sblocco apposito, $ massimi per token
  reale: {rpc: 'https://api.mainnet-beta.solana.com', jupKey: '', sbloccoManuale: false, keystore: false, protezioneJup: true, riservaSol: 0.02,
    slippageMaxPct: 1, impattoMaxPct: 1, divergenzaMaxPct: 3, solCommissioniMax: 0.005, phantom: false}
});

function nuovoBotBase(o = {}) {
  const liv = BS.LIVELLI[o.livello || 'normale'], budget = u.num(o.budget) ? o.budget : 100;
  const strat = o.strategia || 'trend';
  return {
    id: o.id || 0, nome: o.nome || 'Bot', modo: 'sim', acceso: !!o.acceso,
    strategia: strat, tf: o.tf || '1h',
    ordine: {tipo: o.ordine || BS.strategie.ELENCO[strat].ordineConsigliato, distAtr: 0.3, tolPct: 0.2, scadenzaOre: 4},
    opp: {tfs: ['15m', '1h', '4h']},
    lungo: {giorni: 30},
    profilo: null,   // 🐾 profilo a manopole / 🦎 camaleonte (m35)   // 🌊 Rimbalzo lungo: orizzonte in giorni
    // 🛡 GESTIONE SMART (un interruttore): 0 = quella regola spenta
    smart: {attivo: false, rischioPct: 1, mercatoPct: 50, gruppoMax: 2, frenoGiornoPct: 5, impattoPct: 1},
    filtroBtc: true,   // ₿ filtro BTC (pausa se BTC crolla + importo ridotto con BTC in ribasso): si può spegnere per singolo bot
    regimeBtc: 'rapido',   // BTC in ribasso: ⚡ rapida (finisce dopo 3 chiusure sopra la media 50 giorni) o 🐢 lenta (solo media 200 giorni)
    universo: {tipo: o.universo || 'eco', lista: u.copia((BS.UNIVERSI[o.universo || 'eco'] || BS.UNIVERSI.eco).lista)},
    soldi: {budget, importoModo: 'fisso', importo: liv.importo, rischioPct: 1, posMax: liv.posMax, frenoUsd: u.r6(budget * liv.frenoPct / 100), vendiAlFreno: false, livello: o.livello || 'normale'},
    uscite: {
      stop: {modo: 'strategia', pct: 3}, obiettivo: {modo: 'strategia', pct: 4},
      prot: 'atr',   // pareggio e trailing in ATR (si adattano alla volatilità) oppure 'pct'
      pareggio: {attivo: true, attivaPct: 1.5, livelloPct: 0.5, attivaAtr: 1},
      trailing: {attivo: true, attivaPct: 3, distPct: 1.5, attivaAtr: 2, distAtr: 1.5, libero: true},
      scadenzaCandele: 48, regola: true, cooldownCandele: 3
    },
    pnl: 0, nOp: 0, vinte: 0, creato: o.ora || 0,
    posizioni: [], ordini: [], inCorso: [], cool: {}, ultimaCandela: {}
  };
}
function applicaLivello(bot, livello) {
  const L = BS.LIVELLI[livello]; if (!L) return;
  bot.soldi.livello = livello; bot.soldi.importo = L.importo; bot.soldi.posMax = L.posMax; bot.soldi.frenoUsd = u.r6(bot.soldi.budget * L.frenoPct / 100);
}
// controllo delle impostazioni di un bot: restituisce l'elenco dei problemi (vuoto = tutto ok)
function controllaBot(b) {
  const e = [], S = b.soldi, U = b.uscite, O = b.ordine;
  if (!BS.strategie.ELENCO[b.strategia]) e.push('strategia sconosciuta');
  if (!BS.TF[b.tf]) e.push('timeframe non valido');
  if (!(u.num(S.budget) && S.budget > 0)) e.push('budget deve essere > 0');
  if (S.importoModo === 'fisso' && !(u.num(S.importo) && S.importo >= 1)) e.push('importo per operazione: almeno 1 $');
  if (S.importoModo === 'fisso' && S.importo > S.budget) e.push('importo per operazione più grande del budget');
  if (S.importoModo === 'rischio' && !(u.num(S.rischioPct) && S.rischioPct > 0 && S.rischioPct <= 20)) e.push('rischio per operazione tra 0 e 20%');
  if (!(Number.isInteger(S.posMax) && S.posMax >= 1 && S.posMax <= 20)) e.push('posizioni massime tra 1 e 20');
  if (!(u.num(S.frenoUsd) && S.frenoUsd > 0)) e.push('freno di perdita deve essere > 0');
  if (!['mercato', 'limite'].includes(O.tipo)) e.push('tipo di ordine non valido');
  if (!(u.num(O.tolPct) && O.tolPct >= 0 && O.tolPct <= 3)) e.push('tolleranza del limite tra 0 e 3%');
  if (!(u.num(O.distAtr) && O.distAtr >= 0 && O.distAtr <= 3)) e.push('distanza del limite tra 0 e 3 ATR');
  if (![0, 1, 4, 12, 24].includes(O.scadenzaOre)) e.push('scadenza del limite: 1, 4, 12, 24 ore oppure mai');
  if (b.strategia === 'opportunista' && !(b.opp && b.opp.tfs && b.opp.tfs.length)) e.push('🧭 Opportunista: accendi almeno un timeframe');
  const Sm = b.smart;
  if (Sm && Sm.attivo) {
    if (!(Sm.rischioPct >= 0 && Sm.rischioPct <= 20)) e.push('smart: rischio per operazione tra 0 e 20%');
    if (!(Sm.mercatoPct >= 0 && Sm.mercatoPct <= 100)) e.push('smart: taglio in ribasso tra 0 e 100%');
    if (!(Number.isInteger(Sm.gruppoMax) && Sm.gruppoMax >= 0 && Sm.gruppoMax <= 10)) e.push('smart: posizioni simili tra 0 e 10');
    if (!(Sm.frenoGiornoPct >= 0 && Sm.frenoGiornoPct <= 50)) e.push('smart: freno del giorno tra 0 e 50%');
    if (!(Sm.impattoPct >= 0 && Sm.impattoPct <= 10)) e.push('smart: impatto massimo tra 0 e 10%');
  }
  if (b.strategia === 'rimbalzoLungo') {
    if (b.tf !== '1d') e.push('🌊 Rimbalzo lungo usa solo il timeframe 1d');
    if (!(b.lungo && [7, 30, 60, 90].includes(b.lungo.giorni))) e.push('🌊 Rimbalzo lungo: orizzonte 1 settimana, 1, 2 o 3 mesi');
  }
  if (U.stop.modo === 'pct' && !(u.num(U.stop.pct) && U.stop.pct > 0 && U.stop.pct < 50)) e.push('stop % tra 0 e 50');
  if (U.obiettivo.modo === 'pct' && !(u.num(U.obiettivo.pct) && U.obiettivo.pct > 0 && U.obiettivo.pct <= 500)) e.push('obiettivo % deve essere > 0');
  if (U.pareggio.attivo && !(U.pareggio.livelloPct >= 0 && U.pareggio.livelloPct < U.pareggio.attivaPct)) e.push('pareggio: il livello dello stop deve essere sotto la soglia che lo attiva');
  if (U.trailing.attivo && !(U.trailing.distPct > 0 && U.trailing.attivaPct > 0)) e.push('trailing: soglia e distanza devono essere > 0');
  if (U.prot === 'atr' && U.pareggio.attivo && !(U.pareggio.attivaAtr >= 0.3 && U.pareggio.attivaAtr <= 10)) e.push('pareggio: soglia tra 0,3 e 10 ATR');
  if (U.prot === 'atr' && U.trailing.attivo && !(U.trailing.attivaAtr >= 0.5 && U.trailing.attivaAtr <= 20 && U.trailing.distAtr >= 0.3 && U.trailing.distAtr <= 10)) e.push('trailing: soglia 0,5–20 ATR, distanza 0,3–10 ATR');
  if (!(Number.isInteger(U.scadenzaCandele) && U.scadenzaCandele >= 0)) e.push('tempo massimo: intero ≥ 0 (0 = spento)');
  if (!b.universo.lista.length && !(BS.UNIVERSI[b.universo.tipo] || {}).dex) e.push('nessuna crypto nell\'universo');
  if (b.modo === 'reale') {
    const L = BS.reale.LIMITI;
    if (S.budget > L.budgetMax) e.push('in reale il budget massimo è ' + L.budgetMax + ' $ (limite scritto nel codice)');
    if (S.importoModo === 'fisso' && S.importo > S.budget * L.quotaOperazioneMax) e.push('in reale un\'operazione può usare al massimo il ' + L.quotaOperazioneMax * 100 + '% del budget');
    if (b.universo.lista.some(x => !x.mint)) e.push('in reale ogni crypto deve avere l\'indirizzo (mint): togli ' + b.universo.lista.filter(x => !x.mint).map(x => x.nome).join(', '));
  }
  return e;
}
// scadenza di un ordine limite: ore scelte (0 = mai), ma mai meno di una candela del timeframe (bot e Lab uguali)
function scadenzaMs(O, tf) { const ore = O && O.scadenzaOre; return ore ? Math.max(ore * 3600e3, BS.TF[tf] || 0) : null; }
// 🚪 uscite consigliate dalla strategia (solo per i bot NUOVI): Trend lento, Rotazione e Strategia di Claude lasciano correre il trend,
// quindi nascono senza pareggio né trailing (escono con la loro regola, lo stop o l'obiettivo). Nel Lab su 1d «solo stop e obiettivo» era la migliore.
function nuovoBot(o = {}) {
  const b = nuovoBotBase(o), E = BS.strategie && BS.strategie.ELENCO[b.strategia], UC = E && E.usciteConsigliate;
  if (UC && !o.usciteDiBase) { if (UC.pareggio === false) b.uscite.pareggio.attivo = false; if (UC.trailing === false) b.uscite.trailing.attivo = false; }
  return b;
}
// timeframe accettati dalla strategia (🧠 Claude: solo 1d; 🐢📈 Trend lento: 4h e 1d); se il bot ne ha un altro lo porto sul primo accettato
function tfAmmessi(strategia) { const E = BS.strategie && BS.strategie.ELENCO[strategia]; return E && E.tfs ? E.tfs.slice() : null; }
function sistemaTf(b) { const T = tfAmmessi(b.strategia); if (!T || T.includes(b.tf)) return null; const da = b.tf; b.tf = T[0]; return da; }
BS.config = {scadenzaMs, nuovoBot, applicaLivello, controllaBot, tfAmmessi, sistemaTf};
})(globalThis.BS = globalThis.BS || {});
