/* m50-ordini.js — MACCHINA DEGLI ORDINI (uguale per simulazione e, in fase 4, per il reale).
   Stati: preparato → inviato → confermato | incerto | non_eseguito | fallito
   - l'intento è salvato PRIMA dell'invio (dopo un riavvio si sa cosa stava succedendo);
   - errori di rete, timeout, risposte strane = INCERTO, mai "fallito definitivo";
   - un ordine incerto blocca SOLO la sua crypto: le altre posizioni restano sorvegliate (stop, trailing, uscite);
   - "non eseguito" lo decide solo l'esecutore (in reale: firma non trovata DOPO la scadenza del blockhash, fase 4).
   Interfaccia di un esecutore:
     invia({lato, sym, importo|qty, prezzoRif}) → {stato:'confermato', fill, firma} | {stato:'incerto', firma, errore} | {stato:'fallito', errore}
     verifica(ordine) → {stato:'confermato', fill} | {stato:'incerto'} | {stato:'non_eseguito'} */
(function (BS) {
'use strict';
const u = BS.u;

// ESECUTORE SIMULATO: prezzo Binance + slippage, commissione per lato, priority fee fissa in $. Conferma subito.
function creaSimulato(getCosti) {
  let n = 0;
  return {
    reale: false,
    async invia(r) {
      const k = getCosti(), slip = k.slipPct / 100, fee = k.feePct / 100, firma = 'SIM-' + (++n) + '-' + Math.round(r.prezzoRif * 1e6);
      if (!(r.prezzoRif > 0)) return {stato: 'fallito', errore: 'prezzo non disponibile'};
      if (r.lato === 'COMPRA') {
        const prezzo = r.prezzoRif * (1 + slip), netto = r.importo - k.prioUsd;
        if (!(netto > 0)) return {stato: 'fallito', errore: 'importo troppo piccolo per le commissioni'};
        const qty = netto * (1 - fee) / prezzo;   // prezzo effettivo = importo / quantità (costi inclusi)
        return {stato: 'confermato', firma, fill: {prezzo: r.importo / qty, qty, costo: r.importo}};
      }
      const prezzo = r.prezzoRif * (1 - slip), ricavo = Math.max(0, r.qty * prezzo * (1 - fee) - k.prioUsd);
      return {stato: 'confermato', firma, fill: {prezzo: ricavo / r.qty, qty: r.qty, ricavo}};
    },
    async verifica() { return {stato: 'non_eseguito'}; }   // in simulazione non esistono ordini incerti
  };
}

const bloccata = (bot, sym) => bot.inCorso.some(o => o.sym === sym);

// invia un ordine passando dalla macchina a stati
async function esegui(ctx, bot, rich, piano) {
  const pos0 = rich.posId ? bot.posizioni.find(p => p.id === rich.posId) : null, ex = ctx.esecutore(bot);
  const mint = (pos0 && pos0.mint) || (piano && piano.mint) || null, dec = pos0 ? pos0.dec : piano ? piano.dec : null;
  if (rich.lato === 'VENDI' && pos0 && pos0.prot && pos0.prot.stato !== 'nessuna' && pos0.prot.stato !== 'errore' && bot.modo === 'reale') {   // 🛡 prima di vendere tolgo la protezione Jupiter
    let rl; if (!ctx.protezione || pos0.prot.stato !== 'attiva') rl = 'errore: protezione in ' + (pos0.prot.stato === 'creazione' ? 'creazione' : 'ritiro') + ', attendo';
    else { try { rl = await ctx.protezione.rilascia(ctx, bot, pos0, rich.motivo); } catch (e) { rl = 'errore: ' + (e && e.message || e); } }
    if (rl === 'venduta') { ctx.log(bot, 'ℹ️ ' + u.nome(rich.sym) + ': già venduta da Jupiter (protezione)', 'info'); return 'fallito'; }
    if (rl !== 'ok') { ctx.log(bot, '⏳ ' + u.nome(rich.sym) + ': vendita rimandata, la protezione Jupiter non si è tolta (' + String(rl).replace(/^errore: /, '') + ') · lo stop su Jupiter resta attivo, riprovo', 'avviso'); return 'fallito'; }
  }
  if (ex.preflight && rich.lato === 'COMPRA') {             // reale: SOL per le commissioni e USDC sufficienti, prima di preparare l'ordine
    let e; try { e = await ex.preflight(rich.importo); } catch (er) { e = er.message; }
    if (e) { ctx.log(bot, '⏭ ' + u.nome(rich.sym) + ': acquisto non fatto · ' + e, 'avviso'); return 'fallito'; }
  }
  const ord = {id: ctx.S.seq++, lato: rich.lato, sym: rich.sym, nome: u.nome(rich.sym), tf: pos0 ? pos0.tf : (piano && piano.tf) || bot.tf, mint, dec: Number.isInteger(dec) ? dec : null, importo: rich.importo, qty: rich.qty, posId: rich.posId || null,
    prezzoRif: rich.prezzoRif, stato: 'preparato', t: ctx.ora(), piano: piano || null, motivo: rich.motivo || ''};
  bot.inCorso.push(ord); ctx.salva();                       // intento su disco prima di inviare
  ord.stato = 'inviato'; ctx.salva();
  const r0 = Object.assign({}, rich, {mint, dec: ord.dec, nome: ord.nome, qtyRaw: pos0 ? pos0.qtyRaw : undefined,
    prima: info => { Object.assign(ord, info); ctx.salva(); }});   // reale: firma e blockhash su disco PRIMA dell'invio
  let r;
  try { r = await ex.invia(r0); } catch (e) { r = {stato: 'incerto', errore: String(e && e.message || e)}; }
  if (!r || !['confermato', 'incerto', 'fallito'].includes(r.stato)) r = {stato: 'incerto', errore: 'risposta non riconosciuta'};
  return applica(ctx, bot, ord, r);
}
// riprende gli ordini rimasti a metà (esito incerto, oppure "inviato" quando l'app si è chiusa)
async function risolvi(ctx, bot) {
  for (const ord of bot.inCorso.slice()) {
    if (ord.stato !== 'incerto' && ord.stato !== 'inviato' && ord.stato !== 'preparato') continue;
    if (ord.stato === 'preparato') { togli(bot, ord); ctx.log(bot, '↩️ ' + ord.nome + ': ordine preparato ma mai inviato, annullato', 'info'); continue; }
    let r; try { r = await ctx.esecutore(bot).verifica(ord); } catch (e) { r = {stato: 'incerto'}; }
    if (!r || r.stato === 'incerto') { if (ord.stato !== 'incerto') { ord.stato = 'incerto'; ctx.salva(); } continue; }
    applica(ctx, bot, ord, r);
  }
}
function togli(bot, ord) { bot.inCorso = bot.inCorso.filter(x => x !== ord); }

function applica(ctx, bot, ord, r) {
  ord.firma = r.firma || ord.firma || null;
  if (r.stato === 'incerto') {
    const prima = ord.stato !== 'incerto'; ord.stato = 'incerto'; ord.errore = r.errore || ''; ctx.salva();
    if (prima) ctx.log(bot, '⏳ ' + ord.nome + ': esito ' + (ord.lato === 'COMPRA' ? 'dell\'acquisto' : 'della vendita') + ' in verifica · nuovi ordini su ' + ord.nome + ' fermi finché è chiaro', 'avviso');
    return 'incerto';
  }
  togli(bot, ord);
  if (r.stato === 'confermato') {
    if (ord.lato === 'COMPRA') apriPosizione(ctx, bot, ord, r.fill, ord.firma);
    else { const pos = bot.posizioni.find(p => p.id === ord.posId); if (pos) chiudiPosizione(ctx, bot, pos, r.fill, ord.motivo, ord.prezzoRif); }
    ctx.salva(); return 'confermato';
  }
  // non eseguito / fallito
  if (ord.lato === 'VENDI') { const pos = bot.posizioni.find(p => p.id === ord.posId); if (pos) pos.venditeFallite = (pos.venditeFallite || 0) + 1; }
  ctx.log(bot, '⚠️ ' + ord.nome + ': ' + (ord.lato === 'COMPRA' ? 'acquisto' : 'vendita') + (r.stato === 'non_eseguito' ? ' NON eseguito' : ' fallito') + (r.errore ? ' (' + r.errore + ')' : '') + (ord.lato === 'VENDI' ? ' · riprovo al prossimo giro' : ''), 'avviso');
  ctx.salva(); return r.stato;
}

function apriPosizione(ctx, bot, ord, fill, firma) {
  const p = ord.piano, U = bot.uscite;
  if (p.aggiungiA != null) {   // 🌊 Rimbalzo lungo: parte 2 o 3 della stessa posizione (prezzo medio)
    const pos = bot.posizioni.find(x => x.id === p.aggiungiA);
    if (pos) {
      const q = pos.qty + fill.qty, c = pos.costo + fill.costo;
      pos.qtyRaw = pos.qtyRaw && fill.qtyRaw ? String(BigInt(pos.qtyRaw) + BigInt(fill.qtyRaw)) : null;
      pos.qty = q; pos.costo = u.r6(c); pos.entry = c / q; pos.parti = (pos.parti || 1) + 1;
      ctx.log(bot, '➕ ' + pos.nome + ': comprata la parte ' + pos.parti + ' di 3 a ' + u.prezzo(fill.prezzo) + ' · ' + u.usd(fill.costo) + ' · prezzo medio ' + u.prezzo(pos.entry), 'compra');
      return pos;
    }
  }
  const Uo = p.U || U;   // 🦎 uscite dell'animale scelto per questa posizione
  let lv = BS.uscite.livelliIniziali(Uo, p.sig, fill.prezzo, p.atr);
  if (!lv) {   // il prezzo ottenuto ha reso incoerenti i livelli: la posizione esiste comunque e va protetta
    // lo stop NON si allarga mai: tengo quello del segnale (es. sotto il supporto) e accetto un rischio/rendimento un po' più basso
    const fp = fill.prezzo, sOk = p.stopPrevisto > 0 && p.stopPrevisto < fp, oOk = p.obiettivoPrevisto > fp;
    lv = {stop: sOk ? p.stopPrevisto : fp * (1 - (Uo.stop.pct || 3) / 100), obiettivo: oOk ? p.obiettivoPrevisto : fp * (1 + (Uo.obiettivo.pct || 4) / 100)};
    ctx.log(bot, '⚠️ ' + ord.nome + ': prezzo d\'ingresso ' + u.prezzo(fp) + ' diverso dal previsto: ' + (sOk ? 'tengo lo stop del segnale' : 'stop ricalcolato in %') + ' · rischio/rendimento ' + ((lv.obiettivo - fp) / (fp - lv.stop)).toFixed(1).replace('.', ','), 'avviso');
  }
  const pos = {id: ctx.S.seq++, sym: ord.sym, nome: ord.nome, mint: p.mint || null, dec: ord.dec, qtyRaw: fill.qtyRaw || null, tf: ord.tf || bot.tf, strategia: p.strategia || bot.strategia, via: bot.strategia === 'opportunista' ? 'opportunista' : null, qty: fill.qty, entry: fill.prezzo, costo: fill.costo,
    t: ctx.ora(), tCandela: p.tCandela, lastCandleT: p.tCandela, stop: lv.stop, stop0: lv.stop, obiettivo: lv.obiettivo, high: fill.prezzo, candele: 0,
    pareggioFatto: false, trailingAttivo: false, obCorretto: true, ultimo: fill.prezzo, firma: firma || null, motivo: p.motivo || '',
    atr0: p.atr > 0 ? p.atr : null, costoPct: 2 * ((ctx.S.impostazioni.costi.feePct || 0) + (ctx.S.impostazioni.costi.slipPct || 0)),
    diag: Object.assign({}, p.ind || {}, {score: p.sig && u.num(p.sig.score) ? u.r6(p.sig.score) : null, regime: p.sig && p.sig.regime || null, slipPct: ord.prezzoRif > 0 ? u.r6((fill.prezzo / ord.prezzoRif - 1) * 100) : null})};
  if (p.U) pos.U = p.U; if (p.animale) pos.animale = p.animale; if (p.animale) pos.diag.animale = p.animale;
  if (!p.lungoGiorni && p.sig && p.sig.maxCandele > 0) pos.maxCandele = p.sig.maxCandele;   // 🔄 rotazione: tenuta massima in candele
  if (p.lungoGiorni) { pos.maxCandele = p.lungoGiorni; pos.parti = 1; pos.parte = ord.importo; pos.entry0 = fill.prezzo; }
  bot.posizioni.push(pos);
  ctx.log(bot, '🟢 comprato ' + pos.nome + ' a ' + u.prezzo(pos.entry) + ' · ' + u.usd(pos.costo) + ' · stop ' + u.prezzo(pos.stop) + ' · obiettivo ' + u.prezzo(pos.obiettivo) + (pos.motivo ? ' · ' + pos.motivo : ''), 'compra');
  return pos;
}
function chiudiPosizione(ctx, bot, pos, fill, motivo, prezzoRif) {
  const pnl = fill.ricavo - pos.costo;
  bot.posizioni = bot.posizioni.filter(x => x.id !== pos.id);
  bot.pnl = u.r6(bot.pnl + pnl); bot.nOp++; if (pnl > 0) bot.vinte++;
  const g = new Date(ctx.ora()).toLocaleDateString('it-IT'); if (bot.giorno !== g) { bot.giorno = g; bot.pnlGiorno = 0; } bot.pnlGiorno = u.r6((bot.pnlGiorno || 0) + pnl);   // solo per la riga «oggi» della card
  bot.cool[pos.sym] = ctx.ora() + (bot.uscite.cooldownCandele || 0) * BS.TF[pos.tf];
  // diario delle operazioni chiuse: serve al Lab per la prova DAL VIVO (candidata → confermata)
  const D = ctx.S.diario = ctx.S.diario || [];
  D.push({s: pos.via || pos.strategia, sub: pos.strategia, tf: pos.tf, sym: pos.sym, pnlPct: u.r6((fill.ricavo / pos.costo - 1) * 100), pnl: u.r6(pnl), b: bot.id, t: ctx.ora(), modo: bot.modo,
    // diagnosi: fin dove è salito / sceso (in % dall'ingresso), durata, motivo, mercato all'ingresso, slippage di uscita
    mfe: u.r6((Math.max(pos.high, fill.prezzo || 0) / pos.entry - 1) * 100), mae: u.r6((Math.min(pos.minP || pos.entry, fill.prezzo || Infinity) / pos.entry - 1) * 100), c: pos.candele, dur: ctx.ora() - pos.t, m: motivo || '', i: pos.diag || null,
    so: prezzoRif > 0 ? u.r6((fill.prezzo / prezzoRif - 1) * 100) : null, parti: pos.parti || null, uv: BS.lab && BS.lab.varianteDi ? BS.lab.varianteDi(bot.uscite) : null});
  if (D.length > 3000) D.splice(0, D.length - 3000);
  ctx.log(bot, (pnl >= 0 ? '✅' : '🔴') + ' venduto ' + pos.nome + ' a ' + u.prezzo(fill.prezzo) + ' · ' + (motivo || 'uscita') + ' · ' + u.usd(pnl, true) + ' (' + u.pct((fill.ricavo / pos.costo - 1) * 100) + ')', pnl >= 0 ? 'vinta' : 'persa');
  return pnl;
}
BS.ordini = {creaSimulato, esegui, risolvi, bloccata, apriPosizione, chiudiPosizione};
})(globalThis.BS = globalThis.BS || {});
