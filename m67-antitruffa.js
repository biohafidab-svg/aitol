/* m67-antitruffa.js — SEMAFORO ANTI-TRUFFA per le crypto solo-Solana: 🟢 / 🟡 / 🔴 con i motivi.
   Fatti controllati (fonte tra parentesi):
   - segnalato sospetto, verificato (Jupiter); autorità di conio / congelamento attive (Jupiter audit);
   - liquidità, volume 24h, età del primo pool, quota dei primi holder, quota dello sviluppatore (Jupiter);
   - estensioni Token-2022 pericolose: commissione di trasferimento, delegato permanente, hook, non trasferibile, conti congelati di default (RPC Solana);
   - nome-fotocopia: stesso simbolo di una crypto nota ma indirizzo diverso;
   - prova di andata e ritorno (anti-honeypot): preventivo Jupiter compra 5 $ → rivendi tutto; se non si può rivendere o si perde > 10% → 🔴.
   Liquidità bloccata (LP lock): NON DETERMINABILE con queste fonti → scritto come tale, non indovinato.
   Il semaforo è un aiuto, non una garanzia. 🔴 = il bot non compra (né in simulazione né in reale). */
(function (BS) {
'use strict';
const u = BS.u;
const NOTI = {SOL: 'So11111111111111111111111111111111111111112', WSOL: 'So11111111111111111111111111111111111111112', USDC: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', USDT: 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB',
  JUP: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN', BONK: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263', WIF: 'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm', RAY: '4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R',
  PYTH: 'HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3', JTO: 'jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2f9mCL'};
const SOGLIE = {liqRossa: 20000, liqGialla: 150000, volGiallo: 20000, etaGiallaOre: 72, holderRosso: 60, holderGiallo: 35, devGiallo: 10, giroPerditaRossa: 10, giroPerditaGialla: 4};
const EST_ROSSE = {transferFeeConfig: 'commissione su ogni trasferimento', permanentDelegate: 'delegato permanente (può spostare i tuoi token)', transferHook: 'programma che si attiva a ogni trasferimento', nonTransferable: 'non trasferibile', pausableConfig: 'trasferimenti sospendibili'};

// valutazione SOLO dai dati (pura, testabile). info = token normalizzato di m66; extra = {estensioni:[…]|null, giro:{ok, perditaPct, errore}|null}
function valuta(info, extra = {}, ora = Date.now()) {
  const R = [], G = [], ok = [];
  if (!info) return extra && extra.mint && BS.dex && BS.dex.binanceDi && BS.dex.binanceDi(extra.mint)
    ? {livello: 'giallo', motivi: ['🟡 (quotata su Binance) dati Jupiter non trovati in questo momento', '🟡 controllo da ripetere']}   // ricerca fallita, non token sconosciuto
    : {livello: 'rosso', motivi: ['🔴 token non trovato su Jupiter']};
  const a = info.audit || {}, ver = info.verificato;
  if (info.sus) R.push('segnalato come sospetto da Jupiter');
  const noto = NOTI[String(info.simbolo || '').toUpperCase()];
  if (noto && noto !== info.mint) R.push('nome-fotocopia: il simbolo ' + info.simbolo + ' appartiene a un altro indirizzo');
  if (a.mintAuthorityDisabled === false) (ver ? G : R).push('autorità di conio attiva (possono stamparne altri)');
  else if (a.mintAuthorityDisabled == null) G.push('autorità di conio: non determinabile'); else ok.push('conio chiuso');
  if (a.freezeAuthorityDisabled === false) (ver ? G : R).push('autorità di congelamento attiva (possono bloccare i tuoi token)');
  else if (a.freezeAuthorityDisabled == null) G.push('congelamento: non determinabile'); else ok.push('congelamento chiuso');
  if (info.liquidita < SOGLIE.liqRossa) R.push('liquidità molto bassa (' + u.usd(info.liquidita) + ')'); else if (info.liquidita < SOGLIE.liqGialla) G.push('liquidità bassa (' + u.usd(info.liquidita) + ')'); else ok.push('liquidità ' + u.usd(info.liquidita));
  if (info.vol24 < SOGLIE.volGiallo) G.push('volume 24h basso (' + u.usd(info.vol24) + ')');
  if (!info.nato) G.push('età: non determinabile'); else { const ore = (ora - info.nato) / 3600e3; if (ore < SOGLIE.etaGiallaOre) G.push('nata da ' + (ore < 1 ? 'meno di 1 ora' : Math.round(ore) + ' ore')); }
  const top = +a.topHoldersPercentage, suBinance = !!(BS.dex && BS.dex.binanceDi && BS.dex.binanceDi(info.mint)); if (isFinite(top) && a.topHoldersPercentage != null) { if (top > SOGLIE.holderRosso) (suBinance ? G : R).push((suBinance ? '(quotata su Binance) ' : '') + 'i primi 10 holder hanno il ' + top.toFixed(0) + '%'); else if (top > SOGLIE.holderGiallo) G.push('primi 10 holder: ' + top.toFixed(0) + '%'); } else G.push('distribuzione holder: non determinabile');
  const dev = +a.devBalancePercentage; if (isFinite(dev) && a.devBalancePercentage != null && dev > SOGLIE.devGiallo) G.push('lo sviluppatore ha il ' + dev.toFixed(0) + '%');
  if (info.prog === BS.reale.TOKEN22) {
    if (!extra.estensioni) G.push('Token-2022: estensioni non determinabili (il nodo Solana non ha risposto)');
    else extra.estensioni.forEach(e => { const n = e.extension || e; if (EST_ROSSE[n]) R.push('Token-2022: ' + EST_ROSSE[n]); if (n === 'defaultAccountState' && e.state && e.state.accountState === 'frozen') R.push('Token-2022: conti congelati di default'); });
  }
  if (extra.giro) {
    if (!extra.giro.ok && /rispost|fetch|raggiungibil|rete|HTTP 5|HTTP 429|timeout|interrott|abort/i.test(extra.giro.errore || '')) G.push('prova di rivendita non riuscita per un problema di rete: non determinabile');
    else if (!extra.giro.ok) R.push('impossibile rivenderlo (prova andata/ritorno: ' + (extra.giro.errore || 'nessuna rotta') + ')');
    else if (extra.giro.perditaPct > SOGLIE.giroPerditaRossa) R.push('compra e rivendi subito = −' + extra.giro.perditaPct.toFixed(1) + '% (trappola o tassa nascosta)');
    else if (extra.giro.perditaPct > SOGLIE.giroPerditaGialla) G.push('andata/ritorno costa ' + extra.giro.perditaPct.toFixed(1) + '%');
    else ok.push('rivendibile (andata/ritorno −' + extra.giro.perditaPct.toFixed(1) + '%)');
  } else G.push('prova andata/ritorno non fatta');
  G.push('liquidità bloccata: non determinabile');
  const livello = R.length ? 'rosso' : G.filter(x => !/liquidità bloccata/.test(x)).length ? 'giallo' : 'verde';
  return {livello, motivi: R.map(x => '🔴 ' + x).concat(G.map(x => '🟡 ' + x), ok.map(x => '🟢 ' + x)), t: ora, verificato: ver};
}
// prova di andata e ritorno con preventivi Jupiter (nessuna firma, nessun soldo)
async function andataRitorno(jup, mint) {
  const inRaw = 5000000n, a = await jup.ordine({inMint: BS.reale.USDC, outMint: mint, amountRaw: inRaw});
  if (!a.ok) return {ok: false, errore: 'acquisto: ' + a.errore};
  const b = await jup.ordine({inMint: mint, outMint: BS.reale.USDC, amountRaw: a.outRaw});
  if (!b.ok) return {ok: false, errore: 'vendita: ' + b.errore};
  return {ok: true, perditaPct: Math.max(0, (1 - Number(b.outRaw) / Number(inRaw)) * 100)};
}
async function estensioni(rpc, mint) {
  const r = await rpc.infoConto(mint), d = r && r.value && r.value.data;
  return (d && d.parsed && d.parsed.info && d.parsed.info.extensions) || [];
}
// controllo completo (con rete); deps = {tok, jup, rpc}. Non lancia mai: quello che non riesce diventa «non determinabile».
async function controlla(deps, mint, ora = Date.now()) {
  let info = null; try { info = await deps.tok.perMint(mint); } catch (e) { return {livello: 'giallo', motivi: ['🟡 dati Jupiter non disponibili: ' + e.message, '🟡 controllo da ripetere'], t: ora}; }
  const extra = {};
  if (info && deps.rpc && (info.prog === BS.reale.TOKEN22 || info.audit.mintAuthorityDisabled == null || info.audit.freezeAuthorityDisabled == null)) {
    try {   // dati del token letti direttamente dalla blockchain (fonte primaria)
      const r = await deps.rpc.infoConto(mint), inf = r && r.value && r.value.data && r.value.data.parsed && r.value.data.parsed.info;
      if (inf) {
        info.audit = Object.assign({}, info.audit);
        if (info.audit.mintAuthorityDisabled == null) info.audit.mintAuthorityDisabled = !inf.mintAuthority;
        if (info.audit.freezeAuthorityDisabled == null) info.audit.freezeAuthorityDisabled = !inf.freezeAuthority;
        if (info.prog === BS.reale.TOKEN22) extra.estensioni = inf.extensions || [];
      }
    } catch (e) { if (info.prog === BS.reale.TOKEN22) extra.estensioni = null; }
  }
  if (info && deps.jup) { try { extra.giro = await andataRitorno(deps.jup, mint); } catch (e) { extra.giro = null; } }
  extra.mint = mint; const v = valuta(info, extra, ora); v.info = info; return v;
}
const ICONA = {verde: '🟢', giallo: '🟡', rosso: '🔴'};
BS.antitruffa = {valuta, controlla, andataRitorno, SOGLIE, NOTI, ICONA};
})(globalThis.BS = globalThis.BS || {});
