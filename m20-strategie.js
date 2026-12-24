/* m20-strategie.js — REGISTRO STRATEGIE (una funzione = un posto: lo usano bot, prova rapida e, in fase 2, il Lab).
   Le 3 incluse riprendono le regole collaudate di aioiii (solo LONG: lo short con Jupiter non esiste davvero):
   - Rimbalzo su supporto  = famiglia "sr" del Lab (zone S/R del motore, stop sotto la zona, obiettivo alla resistenza)
   - Trend                 = "Trend + ritracciamento" dei bot (profilo Base)
   - Rottura               = "Breakout con volume" dei bot (profilo Base)
   Contratto di ogni strategia:  segnale(A, P) -> null | {motivo, score, livelli, livello?, rrMin?}
     A = analisi della candela CHIUSA (indice A.i, mai candele dopo)   P = parametri della strategia
     livelli = {tipo:'atr', slK, tpK}  oppure  {tipo:'prezzo', stop, obiettivo}
     livello = prezzo suggerito per l'ordine limite (se manca: chiusura − distanza del bot in ATR)
   esci(A, P) -> null | motivo   (uscita "a regola" su candela chiusa, facoltativa) */
(function (BS) {
'use strict';
const I = () => BS.ind;
const par = (def, min, max, passo, nome, aiuto) => ({def, min, max, passo, nome, aiuto});

const STRATEGIE = {
  rimbalzo: {
    id: 'rimbalzo', nome: 'Rimbalzo su supporto', ordineConsigliato: 'limite', obVicino: true,
    descr: 'compra vicino a un supporto solido, stop sotto la zona, obiettivo alla resistenza',
    aiuto: 'Cerca la zona di supporto più vicina sotto il prezzo (zone calcolate solo con candele chiuse). Entra se la zona è solida, la probabilità di rottura è bassa e il rapporto rischio/rendimento è almeno quello minimo. Con ordine limite compra sul bordo alto della zona.',
    parametri: {
      lookback: par(200, 100, 300, 50, 'candele per le zone', 'Quante candele indietro guarda per trovare supporti e resistenze.'),
      minSolid: par(55, 30, 90, 5, 'solidità minima', 'Punteggio 0-100 della zona: tocchi, tenute, rimbalzi, volume.'),
      maxDist: par(2.0, 0.5, 4, 0.1, 'distanza max (ATR)', 'Il prezzo non deve essere più lontano di così dal supporto.'),
      maxBreak: par(55, 20, 80, 5, 'rottura max %', 'Se la probabilità stimata che il supporto si rompa supera questo valore, non entra.'),
      minRR: par(2.0, 1, 5, 0.1, 'rischio/rendimento min', 'Guadagno potenziale diviso perdita potenziale: sotto questo valore non entra.'),
      stopPad: par(0.25, 0.05, 1, 0.05, 'stop sotto la zona (ATR)', 'Quanto sotto il bordo basso della zona mette lo stop.'),
      minStopPct: par(0.6, 0.2, 3, 0.1, 'stop minimo %', 'Lo stop non è mai più vicino di così (evita uscite per rumore).'),
      maxStopK: par(3.5, 1, 6, 0.5, 'stop massimo (ATR)', 'Se lo stop dovrebbe stare più lontano di così, non entra.'),
      tpK: par(3.0, 1, 8, 0.5, 'obiettivo senza resistenza (ATR)', 'Se sopra non c\'è una resistenza solida, obiettivo a questa distanza.'),
      minAtrPct: par(0.15, 0, 2, 0.05, 'movimento minimo %', 'Se la candela tipica si muove meno di così, i costi mangiano il guadagno: non entra.')
    },
    segnale(A, P) {
      const i = A.i; if (i < 80) return null;
      const px = A.close, atr = A.atr; if (!(atr > 0) || atr / px * 100 < P.minAtrPct) return null;
      const zones = I().srZones(A, P.lookback); if (!zones) return null;
      const pool = zones.filter(z => z.touches >= 2 && z.solidity >= P.minSolid);
      const sup = pool.filter(z => z.hi < px).sort((a, b) => b.c - a.c)[0], res = pool.filter(z => z.lo > px).sort((a, b) => a.c - b.c)[0];
      if (!sup) return null;
      const lim = sup.hi, dist = (px - lim) / atr;
      if (dist < 0.05 || dist > P.maxDist) return null;
      const bp = I().srBreakProb('sup', sup, A, px); if (bp > P.maxBreak) return null;
      let stop = sup.lo - P.stopPad * atr, rischio = lim - stop;
      const rMin = Math.max(0.3 * atr, lim * P.minStopPct / 100);
      if (rischio < rMin) { rischio = rMin; stop = lim - rMin; }
      if (rischio > P.maxStopK * atr) return null;
      const tp = res ? res.lo - 0.1 * atr : lim + P.tpK * atr;
      if (!(tp - lim > 0) || (tp - lim) / rischio < P.minRR) return null;
      return {score: sup.solidity - bp / 2 + Math.min(3, (tp - lim) / rischio) * 5, livello: lim, rrMin: P.minRR,
        livelli: {tipo: 'prezzo', stop, obiettivo: tp},
        motivo: 'supporto ' + BS.u.prezzo(lim) + ' (solidità ' + sup.solidity + ', rottura ' + bp + '%) · rischio/rendimento ' + ((tp - lim) / rischio).toFixed(1)};
    },
    esci: null
  },
  trend: {
    id: 'trend', nome: 'Trend', ordineConsigliato: 'mercato',
    descr: 'trend al rialzo (media 20 sopra la 50) + piccolo ritracciamento e ripartenza',
    aiuto: 'Entra quando la media veloce (20) è sopra la lenta (50) e sale, il prezzo è appena tornato a toccare la media 20 e riparte con una candela verde, RSI in fascia e volume sufficiente. Esce anche se la media 20 scende sotto la 50.',
    parametri: {
      slK: par(1.5, 0.5, 5, 0.1, 'stop (ATR)', 'Distanza dello stop dall\'ingresso, in multipli dell\'ATR (movimento tipico di una candela).'),
      tpK: par(3.0, 0.5, 10, 0.1, 'obiettivo (ATR)', 'Distanza dell\'obiettivo dall\'ingresso, in ATR.'),
      rsiMin: par(45, 20, 70, 1, 'RSI minimo', ''), rsiMax: par(68, 50, 90, 1, 'RSI massimo', ''),
      volMin: par(1.2, 0, 5, 0.1, 'volume minimo (× media)', 'Volume della candela rispetto alla media delle 20 precedenti.'),
      touch: par(6, 2, 20, 1, 'candele per il ritracciamento', 'Entro quante candele il prezzo deve aver toccato la media 20.'),
      chase: par(0.5, 0.1, 2, 0.1, 'inseguimento max (ATR)', 'Se il prezzo è già scappato più di così sopra la chiusura del segnale, non compra.')
    },
    segnale(A, K) {
      const i = A.i; if (i < 60) return null;
      if (!(A.e20[i] > A.e50[i] && A.close > A.e50[i] && A.e50[i] > A.e50[i - 5])) return null;
      let touched = false; for (let k = i - Math.round(K.touch); k < i; k++) if (A.lo[k] <= A.e20[k] * 1.001 || A.r[k] < K.rsiMin) touched = true;
      if (!touched) return null;
      if (!(A.close > A.e20[i] && A.close > A.op[i])) return null;
      if (!(A.r[i] >= K.rsiMin && A.r[i] <= K.rsiMax && A.r[i] > A.r[i - 1])) return null;
      if (A.volRatio < K.volMin) return null;
      return {score: A.volRatio, livelli: {tipo: 'atr', slK: K.slK, tpK: K.tpK}, chase: K.chase,
        motivo: 'trend rialzista + ripartenza (RSI ' + A.r[i].toFixed(0) + ', volume ×' + A.volRatio.toFixed(1) + ')'};
    },
    esci(A) { return A.e20[A.i] < A.e50[A.i] ? 'fine del trend' : null; }
  },
  rottura: {
    id: 'rottura', nome: 'Rottura', ordineConsigliato: 'mercato',
    descr: 'chiusura sopra il massimo delle ultime candele, con volume e corpo pieno',
    aiuto: 'Entra quando la candela chiude sopra il massimo delle N candele precedenti, con volume alto, RSI in fascia, sopra la media 20 e con un corpo pieno (non solo un\'ombra). Esce anche se chiude sotto la media 20.',
    parametri: {
      slK: par(1.8, 0.5, 5, 0.1, 'stop (ATR)', ''), tpK: par(6.0, 0.5, 12, 0.5, 'obiettivo (ATR)', ''),
      look: par(20, 5, 60, 1, 'candele del massimo', 'Il prezzo deve chiudere sopra il massimo di queste candele.'),
      volMin: par(2.0, 0, 6, 0.1, 'volume minimo (× media)', ''),
      rsiMin: par(55, 30, 80, 1, 'RSI minimo', ''), rsiMax: par(82, 60, 95, 1, 'RSI massimo', ''),
      body: par(0.5, 0.1, 1, 0.05, 'corpo minimo', 'Corpo della candela diviso il suo intervallo massimo-minimo.'),
      chase: par(1.0, 0.1, 3, 0.1, 'inseguimento max (ATR)', '')
    },
    segnale(A, K) {
      const i = A.i; if (i < 60) return null;
      let ext = -Infinity; for (let k = i - Math.round(K.look); k < i; k++) ext = Math.max(ext, A.hi[k]);
      if (!(A.close > ext)) return null;
      if (A.volRatio < K.volMin) return null;
      if (!(A.r[i] >= K.rsiMin && A.r[i] <= K.rsiMax)) return null;
      if (!(A.close > A.e20[i])) return null;
      const rng = A.hi[i] - A.lo[i]; if (!(rng > 0 && (A.close - A.op[i]) / rng >= K.body)) return null;
      return {score: A.volRatio, livelli: {tipo: 'atr', slK: K.slK, tpK: K.tpK}, chase: K.chase,
        motivo: 'rottura del massimo a ' + Math.round(K.look) + ' candele (volume ×' + A.volRatio.toFixed(1) + ', RSI ' + A.r[i].toFixed(0) + ')'};
    },
    esci(A) { return A.close < A.e20[A.i] ? 'sotto la media 20' : null; }
  },
  slancio: {
    id: 'slancio', nome: 'Slancio', ordineConsigliato: 'mercato',
    descr: 'per meme e nuove nate: rottura di breve con volume forte, stop stretto',
    aiuto: 'Pensata per token con poca storia, dove supporti e resistenze non hanno senso: entra quando la candela chiude sopra il massimo delle ultime candele con un volume molto più alto del solito e un corpo pieno, RSI non già esagerato. Stop stretto e uscita rapida se chiude sotto la media 20. Serve comunque un minimo di 60 candele (con 5 minuti: circa 5 ore di vita).',
    parametri: {
      slK: par(1.2, 0.5, 4, 0.1, 'stop (ATR)', ''), tpK: par(2.5, 0.5, 10, 0.5, 'obiettivo (ATR)', ''),
      look: par(10, 3, 40, 1, 'candele del massimo', ''), volMin: par(2.5, 1, 10, 0.1, 'volume minimo (× media)', ''),
      rsiMax: par(85, 60, 98, 1, 'RSI massimo', 'Sopra questo valore il movimento è considerato già esaurito.'), body: par(0.5, 0.1, 1, 0.05, 'corpo minimo', ''),
      chase: par(0.6, 0.1, 3, 0.1, 'inseguimento max (ATR)', '')
    },
    segnale(A, K) {
      const i = A.i; if (i < 30) return null;
      let ext = -Infinity; for (let k = i - Math.round(K.look); k < i; k++) ext = Math.max(ext, A.hi[k]);
      if (!(A.close > ext) || A.volRatio < K.volMin || !(A.close > A.e20[i]) || A.r[i] > K.rsiMax) return null;
      const rng = A.hi[i] - A.lo[i]; if (!(rng > 0 && (A.close - A.op[i]) / rng >= K.body)) return null;
      return {score: A.volRatio, livelli: {tipo: 'atr', slK: K.slK, tpK: K.tpK}, chase: K.chase, motivo: 'slancio: rottura a ' + Math.round(K.look) + ' candele con volume ×' + A.volRatio.toFixed(1)};
    },
    esci(A) { return A.close < A.e20[A.i] ? 'sotto la media 20' : null; }
  },
  capitolazione: {
    id: 'capitolazione', nome: '🩸 Capitolazione', ordineConsigliato: 'mercato', obVicino: true,
    descr: 'compra dopo un crollo di panico quando la candela gira, metà importo',
    aiuto: 'Per le discese forti. Entra solo se, nelle ultime candele, il prezzo è finito molto sotto la media 20 (in ATR), con RSI bassissimo e volume molto più alto del solito (panico), e la candela attuale GIRA: chiude sopra il massimo della precedente oppure lascia una lunga coda sotto e chiude verde. Compra metà dell\'importo normale, stop sotto il minimo del crollo, obiettivo il ritorno verso la media 20. Comprare durante un crollo resta rischioso: il crollo può continuare.',
    parametri: {
      distK: par(2.5, 1, 6, 0.1, 'sotto la media 20 (ATR)', 'Quanto deve essere sceso sotto la media 20, misurato in ATR.'),
      rsiMax: par(25, 10, 40, 1, 'RSI massimo', 'L\'RSI deve essere sceso almeno fin qui (ipervenduto).'),
      volMin: par(2.5, 1, 10, 0.1, 'volume minimo (× media)', 'Volume del panico rispetto alla media delle 20 candele prima.'),
      guarda: par(3, 1, 8, 1, 'candele del panico', 'Le condizioni del crollo vanno cercate in queste ultime candele.'),
      stopPad: par(0.3, 0.05, 1.5, 0.05, 'stop sotto il minimo (ATR)', ''),
      minAtrPct: par(0.15, 0, 2, 0.05, 'movimento minimo %', '')
    },
    segnale(A, K) {
      const i = A.i, g = Math.round(K.guarda); if (i < 60) return null;
      const px = A.close, atr = A.atr; if (!(atr > 0) || atr / px * 100 < K.minAtrPct) return null;
      let s = 0; for (let k = i - g - 20; k < i - g; k++) s += A.vo[k]; const vm = s / 20;
      let dist = 0, rsiMin = 100, volMax = 0, minimo = Infinity;
      for (let k = i - g + 1; k <= i; k++) {
        dist = Math.max(dist, (A.e20[k] - A.lo[k]) / (A.a[k] || atr)); rsiMin = Math.min(rsiMin, A.r[k]);
        volMax = Math.max(volMax, vm > 0 ? A.vo[k] / vm : 0); minimo = Math.min(minimo, A.lo[k]);
      }
      if (dist < K.distK || rsiMin > K.rsiMax || volMax < K.volMin) return null;
      const rng = A.hi[i] - A.lo[i], gira = px > A.hi[i - 1] || (rng > 0 && (Math.min(A.op[i], px) - A.lo[i]) / rng >= 0.5 && px > A.op[i]);
      if (!gira) return null;
      const stop = minimo - K.stopPad * atr, ob = A.e20[i]; if (!(ob > px && stop < px && stop > 0)) return null;
      return {score: dist + volMax / 2, dimensione: 0.5, livelli: {tipo: 'prezzo', stop, obiettivo: ob},
        motivo: 'capitolazione: ' + dist.toFixed(1) + ' ATR sotto la media 20 · RSI ' + rsiMin.toFixed(0) + ' · volume ×' + volMax.toFixed(1) + ' · candela girata'};
    }
  },
  tartarugaTrend: {
    id: 'tartarugaTrend', nome: '🐢📈 Trend lento', ordineConsigliato: 'mercato', tfs: ['4h', '1d'], usciteConsigliate: {pareggio: false, trailing: false},
    descr: 'stile «Turtle»: compra quando supera il massimo di 20 candele, esce sotto il minimo di 10, niente obiettivo',
    aiuto: 'Pensata per candele di 1 giorno (o 4 ore). Compra quando il prezzo chiude sopra il massimo delle ultime 20 candele. Non ha un obiettivo: lascia correre il trend finché dura ed esce quando il prezzo chiude sotto il minimo delle ultime 10 candele (oltre allo stop di sicurezza in ATR). Perde spesso ma poco; guadagna molto nei grandi rialzi. Fa poche operazioni, quindi i costi pesano poco.',
    parametri: {
      entrata: par(20, 10, 60, 1, 'massimo di N candele', 'Compra quando chiude sopra il massimo di queste candele.'),
      uscita: par(10, 5, 30, 1, 'minimo di N candele', 'Esce quando chiude sotto il minimo di queste candele.'),
      stopK: par(2.5, 1, 4, 0.1, 'stop di sicurezza (ATR)', 'Stop fisso sotto l\'ingresso, nel caso il prezzo crolli prima del minimo di N candele.'),
      minAtrPct: par(0.3, 0, 3, 0.05, 'movimento minimo %', '')
    },
    segnale(A, K) {
      const i = A.i, N = Math.round(K.entrata); if (i < Math.max(60, N + 2)) return null;
      const px = A.close, atr = A.atr; if (!(atr > 0) || atr / px * 100 < K.minAtrPct) return null;
      let mx = 0; for (let k = i - N; k < i; k++) mx = Math.max(mx, A.hi[k]);
      let mxPrima = 0; for (let k = i - N - 1; k < i - 1; k++) mxPrima = Math.max(mxPrima, A.hi[k]);
      if (!(px > mx) || A.cl[i - 1] > mxPrima) return null;   // solo la PRIMA chiusura sopra il massimo
      const stop = px - K.stopK * atr; if (!(stop > 0)) return null;
      return {score: (px - mx) / atr + Math.min(5, A.volRatio) / 2, livelli: {tipo: 'prezzo', stop, obiettivo: px + 15 * atr}, limiti: {stopMaxAtr: 4, obMaxAtr: 20},
        motivo: 'trend lento: chiusura sopra il massimo di ' + N + ' candele (' + BS.u.prezzo(mx) + ')'};
    },
    esci(A, K) { const i = A.i, M = Math.round(K.uscita); let mn = Infinity; for (let k = i - M; k < i; k++) mn = Math.min(mn, A.lo[k]); return A.close < mn ? 'sotto il minimo di ' + M + ' candele' : null; }
  },
  claude: {
    id: 'claude', nome: '🧠 Strategia di Claude', ordineConsigliato: 'mercato', tfs: ['1d'], usciteConsigliate: {pareggio: false, trailing: false},
    descr: 'compra la pausa di chi è già forte: crypto più forte di BTC e in tendenza, che storna verso la media 20 e riparte',
    aiuto: 'Su candele di 1 giorno. 1) La crypto deve essere salita più di BTC negli ultimi N giorni (forza relativa). 2) Deve essere in tendenza: chiusura sopra la media 50, e la media 50 sale. 3) Negli ultimi giorni deve aver fatto una pausa: il prezzo è sceso fino vicino alla media 20 e l\'RSI è sceso sotto 50. 4) Compra solo quando una candela chiude sopra il massimo del giorno prima (la ripartenza), per evitare i trade che non salgono mai. Stop sotto il minimo della pausa, obiettivo a 2,5 volte il rischio, esce prima se chiude sotto la media 50. Opera poco: con BTC in ribasso compra solo le crypto che resistono. Regole decise prima del Lab e non ritoccate dopo: va giudicata così com\'è.',
    parametri: {
      forza: par(30, 10, 90, 1, 'giorni del confronto con BTC', 'Su quanti giorni confronta la salita della crypto con quella di BTC.'),
      pausa: par(5, 2, 15, 1, 'giorni della pausa', 'In quanti giorni prima della ripartenza cerca lo storno.'),
      rsiMax: par(50, 30, 60, 1, 'RSI della pausa sotto', 'Durante la pausa l\'RSI deve essere sceso almeno fino a qui.'),
      vicino: par(0.5, 0, 2, 0.1, 'vicino alla media 20 (ATR)', 'Il minimo della pausa deve arrivare almeno a questa distanza dalla media 20.'),
      stopPad: par(0.5, 0.1, 2, 0.1, 'stop sotto la pausa (ATR)', 'Quanto sotto il minimo della pausa mette lo stop.'),
      rr: par(2.5, 1, 5, 0.1, 'obiettivo (volte il rischio)', 'Obiettivo = ingresso + questo numero × distanza dello stop.'),
      minStopPct: par(1.2, 0.4, 5, 0.1, 'stop minimo %', 'Se lo stop è più vicino di così (circa 3 volte i costi di andata e ritorno) salta l\'operazione.')
    },
    segnale(A, K) {
      const i = A.i, G = Math.round(K.forza), P = Math.round(K.pausa); if (i < Math.max(60, G + 1, P + 2)) return null;
      const px = A.close, atr = A.atr, c = A._c, R = A.rif; if (!(atr > 0) || !c || !R) return null;
      if (!(px > A.e50[i] && A.e50[i] > A.e50[i - 5])) return null;                       // tendenza
      const b1 = R.get(c[i].t), b0 = R.get(c[i - G].t); if (!(b1 > 0 && b0 > 0)) return null;
      const rel = (px / A.cl[i - G]) / (b1 / b0) - 1; if (!(rel > 0)) return null;          // più forte di BTC
      let tocca = false, rsiMin = 100, mn = A.lo[i];
      for (let k = i - P; k < i; k++) { if (A.lo[k] <= A.e20[k] + K.vicino * A.a[k]) tocca = true; rsiMin = Math.min(rsiMin, A.r[k]); mn = Math.min(mn, A.lo[k]); }
      if (!tocca || rsiMin > K.rsiMax) return null;                                         // pausa
      if (!(px > A.hi[i - 1]) || A.cl[i - 1] > A.hi[i - 2]) return null;                     // ripartenza (solo la prima chiusura sopra)
      const stop = mn - K.stopPad * atr; if (!(stop > 0 && stop < px) || (px - stop) / px * 100 < K.minStopPct) return null;
      return {score: rel * 100 + (K.rsiMax - rsiMin) / 10, livelli: {tipo: 'prezzo', stop, obiettivo: px + K.rr * (px - stop)}, limiti: {stopMaxAtr: 6, obMaxAtr: 20},
        motivo: 'Claude: ' + (rel * 100).toFixed(0) + '% più forte di BTC in ' + G + ' giorni · pausa verso la media 20 (RSI ' + rsiMin.toFixed(0) + ') · ripartenza sopra il massimo di ieri'};
    },
    esci(A) { return A.close < A.e50[A.i] ? 'sotto la media 50' : null; }
  },
  rotazione: {
    id: 'rotazione', nome: '🔄 Rotazione momentum', ordineConsigliato: 'mercato', tfs: ['1d'], classifica: true, usciteConsigliate: {pareggio: false, trailing: false},
    descr: 'ogni settimana tiene le crypto salite di più nelle ultime 4 settimane (sopra la media 50), le altre le cambia',
    aiuto: 'Su candele di 1 giorno. Dà a ogni crypto un punteggio: quanto è salita nelle ultime 4 settimane, solo se è sopra la sua media di 50 giorni. Il bot compra le migliori (fino alle posizioni massime) e le tiene al massimo 7 giorni; poi, se sono ancora tra le più forti, le ricompra al giro dopo. Esce prima se scende sotto la media 50. Va usata su una lista lunga (Top 100). Nei crolli generali scende tutto insieme: il filtro BTC in ribasso conta molto.',
    parametri: {
      giorni: par(28, 7, 90, 1, 'giorni del momentum', 'Su quanti giorni misura la salita.'),
      minRet: par(10, 0, 100, 1, 'salita minima %', 'Sotto questa salita la crypto non entra in classifica.'),
      tieni: par(7, 3, 30, 1, 'giorni di tenuta', 'Dopo questi giorni esce (e ricompra se è ancora tra le migliori).'),
      stopK: par(3, 1, 6, 0.1, 'stop (ATR)', '')
    },
    segnale(A, K) {
      const i = A.i, G = Math.round(K.giorni); if (i < Math.max(60, G + 1)) return null;
      const px = A.close, atr = A.atr; if (!(atr > 0) || !(px > A.e50[i])) return null;
      const ret = (px / A.cl[i - G] - 1) * 100; if (!(ret >= K.minRet)) return null;
      const stop = px - K.stopK * atr; if (!(stop > 0)) return null;
      return {score: ret, maxCandele: Math.round(K.tieni), livelli: {tipo: 'prezzo', stop, obiettivo: px + 15 * atr}, limiti: {stopMaxAtr: 6, obMaxAtr: 20},
        motivo: 'rotazione: +' + ret.toFixed(0) + '% in ' + G + ' giorni, sopra la media 50'};
    },
    esci(A) { return A.close < A.e50[A.i] ? 'sotto la media 50' : null; }
  },
  crollo: {
    id: 'crollo', nome: '🦎🩸 Supporto nel crollo', ordineConsigliato: 'limite', obVicino: true, tfs: ['4h', '1d'],
    descr: 'durante un crollo compra con ordine limite sul primo supporto solido (4h/1d), stop sotto, obiettivo alla resistenza, metà importo',
    aiuto: 'La usa il Camaleonte da solo durante i crolli (e la puoi provare nel Lab). Entra solo se la crypto è appena crollata (almeno N ATR in poche candele). Cerca sotto il prezzo il primo supporto SOLIDO (solidità alta, probabilità di rottura bassa) e mette un ordine limite sul suo bordo alto: compra lì, non a metà caduta. Stop appena sotto il supporto, obiettivo alla prima resistenza sopra (dove il prezzo era stato respinto). Compra solo se il guadagno fino alla resistenza è almeno il doppio del rischio. Metà importo: nei crolli veri anche i supporti solidi cedono più spesso.',
    parametri: {
      crolloK: par(3, 1.5, 8, 0.1, 'crollo minimo (ATR)', 'Quanto deve essere sceso dal massimo delle ultime candele, in ATR.'),
      guarda: par(6, 2, 20, 1, 'candele del crollo', ''),
      lookback: par(250, 100, 400, 50, 'candele per le zone', ''),
      minSolid: par(70, 40, 95, 5, 'solidità minima', ''),
      maxBreak: par(30, 10, 60, 5, 'rottura max %', ''),
      maxDist: par(4, 0.5, 8, 0.5, 'distanza max dal supporto (ATR)', ''),
      minRR: par(2, 1, 5, 0.1, 'rischio/rendimento min', ''),
      stopPad: par(1, 0.2, 2, 0.1, 'stop sotto il supporto (ATR)', '')
    },
    segnale(A, K) {
      const i = A.i, g = Math.round(K.guarda); if (i < 80) return null;
      const px = A.close, atr = A.atr; if (!(atr > 0)) return null;
      let mx = 0; for (let k = i - g; k <= i; k++) mx = Math.max(mx, A.hi[k]);
      // «quasi crollo»: da 2/3 della discesa richiesta in su, il motivo dello scarto resta in A._scarto (diagnosi: quasiCrolli)
      const giu = (mx - px) / atr, no = m => { if (giu >= K.crolloK * 2 / 3) A._scarto = {giu: Math.round(giu * 10) / 10, motivo: m}; return null; };
      if (giu < K.crolloK) return no('discesa ' + giu.toFixed(1) + ' ATR, ne servono ' + K.crolloK);
      const zones = I().srZones(A, K.lookback); if (!zones) return no('zone di supporto non calcolabili');
      const pool = zones.filter(z => z.touches >= 2 && z.solidity >= K.minSolid);
      const sup = pool.filter(z => z.hi < px).sort((a, b) => b.c - a.c)[0]; if (!sup) return no('nessun supporto solido (solidità ≥ ' + K.minSolid + ') sotto il prezzo');
      const res = zones.filter(z => z.touches >= 2 && z.lo > px).sort((a, b) => a.c - b.c)[0];
      const lim = sup.hi, dist = (px - lim) / atr; if (dist > K.maxDist) return no('supporto troppo lontano: ' + dist.toFixed(1) + ' ATR (max ' + K.maxDist + ')');
      const bp = I().srBreakProb('sup', sup, A, px); if (bp > K.maxBreak) return no('supporto a rischio: rottura ' + bp + '% (max ' + K.maxBreak + '%)');
      const stop = sup.lo - K.stopPad * atr, ob = res ? res.lo - 0.1 * atr : A.e20[i];
      if (!(stop > 0 && ob > lim && (ob - lim) / (lim - stop) >= K.minRR)) return no('rischio/rendimento ' + (stop > 0 && lim > stop ? ((ob - lim) / (lim - stop)).toFixed(1) : '—') + ' (min ' + K.minRR + ')');
      return {score: sup.solidity - bp / 2 + giu, livello: lim, dimensione: 0.5, rrMin: K.minRR, limiti: {stopMaxAtr: 5, obMaxAtr: 12},
        livelli: {tipo: 'prezzo', stop, obiettivo: ob},
        motivo: 'crollo −' + giu.toFixed(1) + ' ATR · supporto ' + BS.u.prezzo(lim) + ' (solidità ' + sup.solidity + ', rottura ' + bp + '%) · obiettivo ' + (res ? 'resistenza ' : 'media 20 ') + BS.u.prezzo(ob) + ' · rischio/rendimento ' + ((ob - lim) / (lim - stop)).toFixed(1)};
    }
  },
  rimbalzoLungo: {
    id: 'rimbalzoLungo', nome: '🌊 Rimbalzo lungo', ordineConsigliato: 'mercato', lungo: true, tfs: ['1d'],
    descr: 'lungo termine su candele giornaliere: compra le crypto più scese che smettono di scendere, in 3 parti',
    aiuto: 'Lavora solo su candele di 1 giorno e solo su crypto con almeno un anno di storia su Binance (niente solo-Solana, niente nuove nate). Ogni giorno dà un punteggio di rimbalzo: quanto è scesa dal massimo, RSI giornaliero basso, e se ha smesso di fare nuovi minimi da qualche giorno. Compra le migliori in 3 parti: la seconda e la terza solo se il prezzo scende ancora di 1 e 2 ATR. Esce con stop sotto il minimo del mese, obiettivo verso la media 50 o alla fine dell\'orizzonte scelto nel bot; a metà orizzonte, se una posizione è ferma e c\'è una crypto migliore, la cambia. Con BTC in ribasso compra metà.',
    parametri: {
      look: par(90, 30, 365, 5, 'giorni per il massimo', 'Da quale massimo misura la discesa.'),
      ddMin: par(30, 10, 80, 1, 'discesa minima %', 'Quanto deve essere scesa dal massimo.'),
      rsiMax: par(45, 20, 60, 1, 'RSI giornaliero massimo', ''),
      fermo: par(5, 2, 20, 1, 'giorni senza nuovi minimi', 'La discesa deve essersi fermata da almeno questi giorni.'),
      giorni: par(30, 7, 90, 1, 'orizzonte nel Lab (giorni)', 'Solo per il Lab: nel bot l\'orizzonte si sceglie nel bot.'),
      stopPad: par(0.5, 0.1, 2, 0.1, 'stop sotto il minimo (ATR)', '')
    },
    segnale(A, K) {
      const i = A.i, L = Math.round(K.look), f = Math.round(K.fermo); if (i < Math.max(L, 40)) return null;
      const px = A.close, atr = A.atr; if (!(atr > 0)) return null;
      let mx = 0; for (let k = i - L; k <= i; k++) mx = Math.max(mx, A.hi[k]);
      const dd = (1 - px / mx) * 100; if (dd < K.ddMin || A.r[i] > K.rsiMax) return null;
      let minRec = Infinity, minPrima = Infinity;
      for (let k = i - f + 1; k <= i; k++) minRec = Math.min(minRec, A.lo[k]);
      for (let k = i - 30; k <= i - f; k++) minPrima = Math.min(minPrima, A.lo[k]);
      if (!(minRec > minPrima) || !(px > A.op[i])) return null;
      const stop = minPrima - K.stopPad * atr; let ob = A.e50[i]; if (!(ob > px + atr)) ob = px + 3 * atr;
      if (!(stop > 0 && stop < px)) return null;
      return {score: dd / 10 + (50 - A.r[i]) / 10, dimensione: 1 / 3, maxCandele: Math.round(K.giorni), limiti: {stopMaxAtr: 6, obMaxAtr: 10},
        livelli: {tipo: 'prezzo', stop, obiettivo: ob}, motivo: 'rimbalzo lungo: −' + dd.toFixed(0) + '% dal massimo · RSI ' + A.r[i].toFixed(0) + ' · nessun nuovo minimo da ' + f + ' giorni'};
    }
  }
};
// 🧭 OPPORTUNISTA: non ha regole proprie. A ogni candela guarda il tipo di mercato (ADX e medie) e tra le strategie ACCESE
// sceglie con regole FISSE: tendenza → Trend / Slancio, laterale → Rimbalzo, Rottura e strategie iniettate sempre ammesse;
// tra quelle che danno segnale tiene il punteggio più alto. La posizione si ricorda la strategia scelta ed esce con le SUE regole.
// Il Lab lo prova come una strategia unica (stesse regole, stessi costi).
const REGIME = {trend: 'tendenza', slancio: 'tendenza', tartarugaTrend: 'tendenza', rimbalzo: 'laterale', capitolazione: 'discesa', crollo: 'discesa'};
STRATEGIE.opportunista = {
  id: 'opportunista', nome: '🧭 Opportunista', ordineConsigliato: 'mercato', multi: true,
  descr: 'sceglie da solo strategia e timeframe tra quelli accesi, in base al tipo di mercato',
  aiuto: 'Non ha regole proprie. A ogni candela chiusa misura il mercato: ADX alto e media 20 sopra la 50 = TENDENZA (ammessi Trend e Slancio), ADX basso = LATERALE (ammesso Rimbalzo); ADX alto con media 20 sotto la 50 = DISCESA FORTE (ammessa solo Capitolazione, metà importo); Rottura e le strategie aggiunte da te sono ammesse tranne in discesa forte. Il Rimbalzo lungo non viene usato (è per bot dedicati). Ogni strategia è usata solo sui timeframe che accetta (Trend lento e Supporto nel crollo solo 4h e 1d, Strategia di Claude solo 1d). Tra le strategie accese che danno segnale sceglie quella col punteggio più alto; nel bot guarda tutti i timeframe accesi e tiene il segnale migliore, con una sola posizione per crypto. Ogni posizione esce con le regole della strategia che l\'ha aperta. Le regole di scelta sono fisse: il Lab le prova come una strategia unica.',
  parametri: {adxT: par(25, 15, 40, 1, 'ADX tendenza', 'Sopra questo valore (con media 20 sopra la 50) il mercato è in tendenza.'), adxL: par(20, 10, 30, 1, 'ADX laterale', 'Sotto questo valore il mercato è laterale.')},
  segnale(A, K) {
    const A0 = A._0, i = A.i; if (!A0) return null;
    if (!A0.adx) BS.ind.estendi(A0);
    const adx = A0.adx ? A0.adx[i] : null, tend = adx != null && adx >= K.adxT && A.e20[i] > A.e50[i], lat = adx != null && adx <= K.adxL;
    const giu = adx != null && adx >= K.adxT && A.e20[i] < A.e50[i];
    const reg = tend ? 'tendenza' : giu ? 'discesa' : lat ? 'laterale' : 'misto';
    // timeframe di queste candele (dal passo tra due candele): ogni strategia solo sui timeframe che accetta (es. 🐢📈 Trend lento solo 4h e 1d)
    const c = A._c, passo = c && i > 2 ? Math.min(c[i].t - c[i - 1].t, c[i - 1].t - c[i - 2].t, c[i - 2].t - c[i - 3].t) : 0, tf = Object.keys(BS.TF || {}).find(k => BS.TF[k] === passo) || null;
    let best = null;
    for (const id of attive()) {
      if (id === 'opportunista' || STRATEGIE[id].lungo || STRATEGIE[id].classifica) continue;
      if (STRATEGIE[id].tfs && tf && !STRATEGIE[id].tfs.includes(tf)) continue;
      const r = REGIME[id]; if (reg === 'discesa' ? r !== 'discesa' : r && reg !== 'misto' && r !== reg) continue;
      const s = segnale(id, A, parametri(id, (BS.strategie.mod || {})[id])); if (!s) continue;
      if (!best || s.score > best.s.score) best = {id, s};
    }
    if (!best) return null;
    return Object.assign({}, best.s, {strategia: best.id, regime: reg, adx: adx != null ? Math.round(adx) : null, motivo: '🧭 ' + STRATEGIE[best.id].nome + ' · mercato ' + reg + (adx != null ? ' (ADX ' + adx.toFixed(0) + ')' : '') + ' · ' + best.s.motivo});
  },
  esci() { return null; }   // le uscite sono quelle della strategia scelta (pos.strategia)
};
// strategie ACCESE (pagina STRATEGIE): le spente non si scelgono nei bot, il Lab non le prova e l'Opportunista non le usa
let SPENTE = [];
function attive() { return Object.keys(STRATEGIE).filter(id => !SPENTE.includes(id)); }
function impostaSpente(L) { SPENTE = Array.isArray(L) ? L.slice() : []; }
const INCLUSE = Object.keys(STRATEGIE);
// strategie iniettate (regole JSON, m21): entrano nello stesso registro, con id «u_<id>»
function registra(def) { STRATEGIE[def.id] = def; }
function rimuovi(id) { if (!INCLUSE.includes(id)) delete STRATEGIE[id]; }

// parametri effettivi: valori di base + modifiche salvate dall'utente, sempre dentro i limiti
function parametri(id, mod) {
  const s = STRATEGIE[id]; if (!s) throw new Error('strategia sconosciuta: ' + id);
  const o = {};
  for (const k in s.parametri) {
    const d = s.parametri[k], v = mod && BS.u.num(mod[k]) ? mod[k] : d.def;
    o[k] = BS.u.lim(v, d.min, d.max);
  }
  return o;
}
// segnale con protezione: una strategia che va in errore non blocca il bot (restituisce null)
function segnale(id, A, P) { try { return STRATEGIE[id].segnale(A, P); } catch (e) { return null; } }
function esci(id, A, P) { const s = STRATEGIE[id]; if (!s || !s.esci) return null; try { return s.esci(A, P); } catch (e) { return null; } }

// vista dell'analisi alla candela i (stessi array, nessun dato oltre i: verificato dalla prova "niente dati dal futuro")
// rif = chiusure di BTC su 1d per tempo (Map t → chiusura), per la forza relativa della 🧠 Strategia di Claude
function vista(A0, c, i, rif) {
  const A = Object.assign({}, A0); let s = 0; A._c = c; A.rif = rif || null;
  for (let k = i - 20; k < i; k++) s += A0.vo[k];
  A.i = i; A.n = i + 1; A.close = A0.cl[i]; A.atr = A0.a[i]; A.t = c[i].t; A.volRatio = s / 20 > 0 ? A0.vo[i] / (s / 20) : 0; A._0 = A0;
  return A;
}
const mappaRif = c => new Map((c || []).map(k => [k.t, k.c]));
BS.strategie = {ELENCO: STRATEGIE, INCLUSE, mappaRif, parametri, segnale, esci, vista, registra, rimuovi, attive, impostaSpente, mod: {}};
})(globalThis.BS = globalThis.BS || {});
