/* m35-profili.js — 🐾 PROFILI A MANOPOLE E ANIMALI
   6 manopole (0–100), ognuna un COMPORTAMENTO; dentro spostano i valori tecnici del bot in modo coerente:
   🎯 puntata   → rischio per operazione, posizioni massime
   🔍 esigenza  → rapporto guadagno/rischio minimo per comprare
   🛡 protezione → quando scattano pareggio e trailing (presto = protegge di più)
   🌊 respiro   → distanza del trailing, obiettivo libero
   ⏱ pazienza   → tempo massimo di una posizione, scadenza degli ordini limite
   🧠 prudenza  → taglio con BTC in ribasso, freno del giorno, crypto simili, impatto massimo
   Animale ⇄ manopole: scegli l'animale e le manopole si spostano; muovi le manopole e l'animale diventa il più vicino.
   🦎 Camaleonte: a ogni nuova posizione sceglie da solo l'animale adatto alla situazione (tiene quello fino alla chiusura). */
(function (BS) {
'use strict';
const MANOPOLE = [
  {k: 'puntata', ico: '🎯', nome: 'Puntata', aiuto: 'Quanto rischiare per operazione (perdita se scatta lo stop, in % del budget) e quante posizioni tenere insieme.'},
  {k: 'esigenza', ico: '🔍', nome: 'Esigenza', aiuto: 'Quanto deve essere buono un segnale: rapporto minimo tra guadagno previsto e rischio. Basso = compra spesso; alto = compra poco, solo occasioni chiare.'},
  {k: 'protezione', ico: '🛡', nome: 'Protezione', aiuto: 'Quanto presto lo stop va in pareggio (sopra i costi) e si accende il trailing. Alta = protegge subito, ma esce più spesso con piccoli guadagni.'},
  {k: 'respiro', ico: '🌊', nome: 'Respiro', aiuto: 'Quanto lascia correre un guadagno: distanza del trailing dal massimo e obiettivo libero. Alto = resta nei trend lunghi, ma restituisce di più nelle correzioni.'},
  {k: 'pazienza', ico: '⏱', nome: 'Pazienza', aiuto: 'Quanto tempo tiene una posizione che non si muove e quanto aspetta un ordine limite.'},
  {k: 'prudenza', ico: '🧠', nome: 'Prudenza', aiuto: 'Quanto frena quando BTC è in ribasso, dopo una giornata di perdite, con troppe crypto simili e con poca liquidità.'}
];
// posizioni [puntata, esigenza, protezione, respiro, pazienza, prudenza]
const ANIMALI = {
  formica:   {ico: '🐜', nome: 'Formica',   m: [20, 40, 85, 20, 30, 70], adatto: 'mercati laterali, tanti piccoli guadagni', rischio: 'nei trend forti esce presto e guadagna poco'},
  tartaruga: {ico: '🐢', nome: 'Tartaruga', m: [10, 60, 90, 30, 50, 95], adatto: 'mercati in discesa o incerti, per perdere poco', rischio: 'compra raramente e guadagna poco'},
  gufo:      {ico: '🦉', nome: 'Gufo',      m: [35, 90, 60, 50, 85, 60], adatto: 'chi vuole poche operazioni ma chiare', rischio: 'può restare giorni senza comprare'},
  volpe:     {ico: '🦊', nome: 'Volpe',     m: [45, 75, 40, 75, 60, 50], adatto: 'mercati molto mossi: entra di rado e lascia correre', rischio: 'stop più larghi, singole perdite più grandi'},
  lupo:      {ico: '🐺', nome: 'Lupo',      m: [55, 50, 50, 55, 50, 45], adatto: 'salite ordinate, uso di tutti i giorni', rischio: 'nessun punto estremo: non eccelle in niente'},
  aquila:    {ico: '🦅', nome: 'Aquila',    m: [60, 55, 25, 95, 75, 35], adatto: 'trend forti e lunghi', rischio: 'nelle correzioni restituisce una parte del guadagno'},
  leone:     {ico: '🦁', nome: 'Leone',     m: [80, 30, 35, 65, 50, 25], adatto: 'mercati in salita con trend chiari', rischio: 'perdite più frequenti e serie negative più lunghe'},
  squalo:    {ico: '🦈', nome: 'Squalo',    m: [100, 10, 15, 80, 40, 5], adatto: 'solo per esperimenti in simulazione', rischio: 'massimo: perdite grandi e frequenti'}
};
const CAMALEONTE = {ico: '🦎', nome: 'Camaleonte'};
const lerp = (a, b, x) => a + (b - a) * Math.max(0, Math.min(100, x)) / 100;
const r2 = x => Math.round(x * 100) / 100;
const scegliScad = x => x < 25 ? 1 : x < 50 ? 4 : x < 75 ? 12 : 24;

// manopole → valori tecnici (tutti coerenti: il trailing parte sempre dopo il pareggio, il pareggio sempre sopra i costi)
function valori(m) {
  const [pu, es, pr, re, pa, pd] = m;
  const pareggio = r2(lerp(1.5, 0.6, pr)), trailing = r2(Math.max(pareggio + 0.5, lerp(3, 1.5, pr)));
  return {
    rischioPct: r2(lerp(0.5, 2, pu)), posMax: Math.round(lerp(2, 6, pu)),
    esigenza: es,
    pareggioAtr: pareggio, trailingAtr: trailing,
    distAtr: r2(lerp(1, 2.5, re)), libero: re >= 40,
    scadenzaCandele: Math.round(lerp(24, 96, pa)), scadenzaOre: scegliScad(pa),
    mercatoPct: Math.round(lerp(0, 75, pd)), frenoGiornoPct: r2(lerp(10, 3, pd)), gruppoMax: Math.round(lerp(4, 1, pd)), impattoPct: r2(lerp(2, 0.5, pd))
  };
}
// 🔍 esigenza rispetto alla strategia: con obiettivo vicino (Rimbalzo, Capitolazione) la scala è più bassa, così un animale esigente
// resta esigente ma non scarta tutti i loro segnali
const vicinoOb = st => !!(BS.strategie && BS.strategie.ELENCO[st] && BS.strategie.ELENCO[st].obVicino);
function rrMin(esigenza, strategia) { return vicinoOb(strategia) ? r2(lerp(0.8, 1.5, esigenza)) : r2(lerp(1, 2.5, esigenza)); }
// strategie e animali che stanno bene insieme (★); con obiettivo vicino un animale molto esigente scarta molti segnali (⚠)
const CONSIGLIATI = {trend: ['aquila', 'lupo'], slancio: ['aquila', 'lupo'], rimbalzo: ['formica', 'volpe'], rottura: ['lupo', 'leone'], capitolazione: ['tartaruga', 'volpe'], rimbalzoLungo: ['gufo'], opportunista: ['lupo']};
function adatto(id, strategia, m) {
  if ((CONSIGLIATI[strategia] || []).includes(id)) return {ok: true, testo: 'adatto a ' + (BS.strategie.ELENCO[strategia] || {nome: strategia}).nome.replace(/^\S+ /, '')};
  if (vicinoOb(strategia) && m[1] >= 67) return {ok: false, testo: 'con ' + BS.strategie.ELENCO[strategia].nome.replace(/^\S+ /, '') + ' scarterà molti segnali (obiettivo vicino)'};
  return null;
}
// uscite di una posizione con questi valori (partendo da quelle del bot)
function uscite(U, v) {
  const N = JSON.parse(JSON.stringify(U));
  N.prot = 'atr'; N.stop.modo = 'strategia'; N.obiettivo.modo = 'strategia';
  N.pareggio.attivo = true; N.pareggio.attivaAtr = v.pareggioAtr;
  N.trailing.attivo = true; N.trailing.attivaAtr = v.trailingAtr; N.trailing.distAtr = v.distAtr; N.trailing.libero = v.libero;
  N.scadenzaCandele = v.scadenzaCandele;
  return N;
}
function smart(Sm, v) { return Object.assign({}, Sm || {}, {attivo: true, rischioPct: v.rischioPct, mercatoPct: v.mercatoPct, gruppoMax: v.gruppoMax, frenoGiornoPct: v.frenoGiornoPct, impattoPct: v.impattoPct}); }
// scrive il profilo nel bot (le manopole restano salvate per rimetterle dove erano)
function applica(bot, m, animale) {
  const v = valori(m);
  if (!bot.profilo || bot.profilo.tipo !== 'manopole') bot.livelloPrima = bot.soldi.livello;
  bot.profilo = {tipo: 'manopole', m: m.slice(), animale: animale || vicino(m).id};
  bot.smart = smart(bot.smart, v); bot.soldi.posMax = v.posMax; bot.soldi.importoModo = 'rischio'; bot.soldi.rischioPct = v.rischioPct;
  bot.uscite = uscite(bot.uscite, v); bot.ordine.scadenzaOre = v.scadenzaOre;
  return v;
}
function camaleonte(bot) { bot.profilo = {tipo: 'camaleonte', m: (bot.profilo && bot.profilo.m) || ANIMALI.lupo.m.slice()}; bot.smart = smart(bot.smart, valori(ANIMALI.lupo.m)); }   // base del Lupo per freno e mercato; ogni acquisto poi usa il suo animale
function togli(bot) { bot.profilo = null; if (bot.livelloPrima && BS.config.applicaLivello) BS.config.applicaLivello(bot, bot.livelloPrima); delete bot.livelloPrima; }
// animale più vicino alle manopole; «ritoccato» se non coincide
function vicino(m) {
  let best = null;
  for (const id in ANIMALI) { const a = ANIMALI[id].m, d = Math.sqrt(a.reduce((s, x, i) => s + (x - m[i]) * (x - m[i]), 0)); if (!best || d < best.d) best = {id, d}; }
  return {id: best.id, d: best.d, ritoccato: best.d > 0.5};
}
// i valori del bot sono ancora quelli del profilo? (se li hai cambiati a mano nelle sezioni: ✎)
function personalizzato(bot) {
  if (!bot.profilo || bot.profilo.tipo !== 'manopole') return false;
  const v = valori(bot.profilo.m), U = bot.uscite, S = bot.smart || {}, ug = (a, b) => Math.abs(a - b) < 1e-6;
  return !(ug(S.rischioPct, v.rischioPct) && bot.soldi.posMax === v.posMax && U.pareggio.attivo && U.trailing.attivo && U.stop.modo === 'strategia' && U.obiettivo.modo === 'strategia' && ug(U.pareggio.attivaAtr, v.pareggioAtr) && ug(U.trailing.attivaAtr, v.trailingAtr)
    && ug(U.trailing.distAtr, v.distAtr) && !!U.trailing.libero === v.libero && U.scadenzaCandele === v.scadenzaCandele && bot.ordine.scadenzaOre === v.scadenzaOre && U.prot === 'atr'
    && ug(S.mercatoPct, v.mercatoPct) && ug(S.frenoGiornoPct, v.frenoGiornoPct) && S.gruppoMax === v.gruppoMax && ug(S.impattoPct, v.impattoPct) && S.attivo);
}

// 🦎 regime della crypto al momento del segnale → animale
function regime(A, ribassoBtc) {
  const A0 = A._0, i = A.i; if (!A0) return {id: 'lupo', perche: 'dati insufficienti'};
  if (!A0.adx) BS.ind.estendi(A0);
  const adx = A0.adx ? A0.adx[i] : null, su = A.e20[i] > A.e50[i], px = A.close;
  let s = 0, n = 0; for (let k = Math.max(0, i - 100); k < i; k++) if (A0.a[k] > 0 && A0.cl[k] > 0) { s += A0.a[k] / A0.cl[k]; n++; }
  const volRel = n && px > 0 ? (A.atr / px) / (s / n) : 1;
  const a = adx != null ? Math.round(adx) : null, txt = (t) => t + (a != null ? ' (ADX ' + a + ')' : '');
  const forte = adx != null && adx >= 30 && su && px > A.e20[i];
  if (adx != null && adx >= 25 && !su) return {id: 'tartaruga', perche: txt('discesa forte')};
  if (ribassoBtc && !forte) return {id: 'tartaruga', perche: 'BTC in ribasso'};
  if (ribassoBtc && forte) return {id: 'lupo', perche: txt('trend forte nonostante BTC in ribasso')};   // il taglio per il ribasso c'è già nella prudenza
  if (volRel >= 1.8) return {id: 'volpe', perche: 'volatilità ' + volRel.toFixed(1) + '× il normale'};
  if (adx != null && adx >= 30 && su && px > A.e20[i]) return {id: 'aquila', perche: txt('trend forte in salita')};
  if (adx != null && adx >= 20 && su) return {id: 'lupo', perche: txt('salita ordinata')};
  if (A.volRatio < 0.8) return {id: 'gufo', perche: 'mercato laterale e volumi bassi'};
  return {id: 'formica', perche: txt('mercato laterale')};
}
// per ogni acquisto: il profilo da usare (solo Camaleonte; i profili fissi sono già scritti nel bot)
function perAcquisto(bot, d, S) {
  if (!bot.profilo || bot.profilo.tipo !== 'camaleonte') return null;
  const r = d.reg || {id: 'lupo', perche: 'nessun dato di mercato'}, v = valori(ANIMALI[r.id].m);
  return {id: r.id, perche: r.perche, v, uscite: uscite(bot.uscite, v), smart: smart(bot.smart, v)};
}

// RESOCONTO in parole semplici (tendenze, non promesse)
function livello(x) { return x < 34 ? 0 : x < 67 ? 1 : 2; }
function resoconto(m, idAnimale, strategia) {
  const v = valori(m), rr = rrMin(m[1], strategia), [pu, es, pr, re, pa, pd] = m.map(livello), a = ANIMALI[idAnimale] || ANIMALI[vicino(m).id];
  const f = [
    ['Punta poco', 'Punta in modo moderato', 'Punta forte'][pu] + ' (' + String(v.rischioPct).replace('.', ',') + '% del budget per operazione, fino a ' + v.posMax + ' posizioni).',
    ['Compra spesso, anche con segnali medi', 'Compra quando il segnale è discreto', 'Compra poco, solo occasioni chiare'][es] + ' (guadagno previsto almeno ' + String(rr).replace('.', ',') + ' volte il rischio' + (vicinoOb(strategia) ? ', scala per obiettivo vicino' : '') + ').',
    ['Protegge tardi: alcune operazioni partite bene possono finire in perdita', 'Protegge a metà strada', 'Protegge subito: pareggio presto, ma esce spesso con piccoli guadagni'][pr] + ' (pareggio a +' + String(v.pareggioAtr).replace('.', ',') + ' ATR, trailing a +' + String(v.trailingAtr).replace('.', ',') + ' ATR).',
    ['Lascia correre poco: incassa presto', 'Lascia correre il giusto', 'Lascia correre molto: nei trend lunghi resta dentro, nelle correzioni restituisce una parte'][re] + ' (trailing a ' + String(v.distAtr).replace('.', ',') + ' ATR dal massimo' + (v.libero ? ', obiettivo libero' : '') + ').',
    ['Poco paziente: chiude presto le posizioni ferme', 'Pazienza normale', 'Molto paziente: tiene a lungo le posizioni ferme'][pa] + ' (tempo massimo ' + v.scadenzaCandele + ' candele, limite valido ' + v.scadenzaOre + ' h).',
    ['Frena poco quando il mercato scende', 'Frena in modo moderato', 'Frena molto: con BTC in ribasso compra molto meno'][pd] + ' (taglio ' + v.mercatoPct + '% in ribasso, freno del giorno ' + String(v.frenoGiornoPct).replace('.', ',') + '%).'
  ];
  return {animale: a, frasi: f, adatto: a.adatto, rischio: a.rischio, valori: v};
}
BS.profili = {rrMin, adatto, CONSIGLIATI, MANOPOLE, ANIMALI, CAMALEONTE, valori, uscite, smart, applica, camaleonte, togli, vicino, personalizzato, regime, perAcquisto, resoconto};
})(globalThis.BS = globalThis.BS || {});
