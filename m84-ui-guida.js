/* m84-ui-guida.js — PROCEDURA GUIDATA (prima apertura). Fase 1: benvenuto → (soldi veri: spiega perché è chiuso) → livello → avvia.
   I passi del reale (wallet, 12 parole, deposito) arrivano con la fase 4. */
(function (BS) {
'use strict';
const u = BS.u, h = u.esc, UI = BS.ui;
const G = UI.guida = {passo: 0, livello: 'normale'};
const barra = n => '<div class="bs-g-barra">' + [0, 1, 2].map(i => '<i class="' + (i <= n ? 'on' : '') + '"></i>').join('') + '</div>';

function disegna() {
  const el = document.getElementById('guida'); let x = '';
  if (G.passo === 0) x = barra(0) + '<div class="bs-g-ic">🤖</div><h2>Benvenuto</h2><div class="bs-g-sub">un bot che compra e vende crypto per te,<br>con regole chiare e soldi sotto controllo</div>' +
    '<div class="bs-g-box">⚠️ Il trading può far <b>perdere soldi</b>. Il bot non garantisce guadagni e non è un consiglio finanziario. Le prove fatte finora mostrano che, in media, queste strategie <b>non hanno un vantaggio dimostrato</b>: usalo come strumento di analisi.</div>' +
    '<div class="bs-g-sp"></div><button class="bs-hb" data-az="gPassa" data-v="2">🧪 PROVA GRATIS · soldi finti</button><button class="bs-q" data-az="gPassa" data-v="1">💰 USA SOLDI VERI</button>' +
    '<div class="mut" style="text-align:center;font-size:10.5px;margin-top:6px">puoi passare ai soldi veri più tardi</div>' +
    (!BS.app.S.bots.length ? '<div class="bs-blu" style="margin-top:12px;text-align:center">Avevi già usato l\'app? Se hai un file di backup puoi ripristinarlo.<button class="bs-q" data-az="gRipristina">⬆️ RIPRISTINA DA FILE</button></div>' : '');
  else if (G.passo === 1 && !BS.motore.realeAperto(BS.app.S)) x = barra(0) + '<div class="bs-g-ic">🔒</div><h2>Soldi veri: non ancora</h2><div class="bs-g-sub">per proteggerti, il reale si apre solo quando c\'è qualcosa di provato</div>' +
    '<div class="bs-g-box">Il reale si sblocca quando almeno una strategia è <b>CONFERMATA</b> dal Lab (prova severa sul passato e poi dal vivo, pagina STRATEGIE → LAB). Oggi <b>nessuna strategia è confermata</b>.<br><br>Intanto la simulazione usa prezzi veri e costi realistici: vedi come si comporterebbe il bot senza rischiare niente. (Chi vuole comunque provare con importi piccoli trova lo sblocco manuale in Impostazioni → Avanzate → Reale.)</div>' +
    '<div class="bs-g-sp"></div><button class="bs-hb" data-az="gPassa" data-v="2">🧪 PARTI IN SIMULAZIONE</button><button class="bs-q" data-az="gPassa" data-v="0">← INDIETRO</button>';
  else if (G.passo === 1) x = barra(0) + '<div class="bs-g-ic">💰</div><h2>Soldi veri</h2><div class="bs-g-sub">tre passi, sempre con doppia conferma</div>' +
    '<div class="bs-g-box">1. Pagina <b>REALE</b>: crea il wallet del bot (cifrato solo su questo telefono) e salva la chiave.<br>2. Deposita pochi <b>USDC</b> e un po\' di <b>SOL</b> per le commissioni.<br>3. Crea il bot qui (parte in simulazione), poi in Dettagli → Impostazioni → MODALITÀ scegli <b>REALE</b>.<br><br>Consiglio: tienilo qualche giorno in simulazione prima.</div>' +
    '<div class="bs-g-sp"></div><button class="bs-hb" data-az="gPassa" data-v="2">AVANTI →</button><button class="bs-q" data-az="gPassa" data-v="0">← INDIETRO</button>';
  else if (G.passo === 2) x = barra(1) + '<div class="bs-g-ic">🎚️</div><h2>Quanto rischiare?</h2><div class="bs-g-sub">budget simulato 100 $ · puoi cambiarlo quando vuoi</div>' +
    Object.keys(BS.LIVELLI).map(k => { const L = BS.LIVELLI[k]; return '<div class="bs-liv' + (G.livello === k ? ' on' : '') + '" data-az="gLivello" data-v="' + k + '"><span class="ic">' + L.icona + '</span><div style="flex:1"><b>' + h(L.nome) + '</b><div class="n">' + h(L.descr) + '</div><div class="n">per operazione <b class="bia">' + L.importo + ' $</b> · posizioni <b class="bia">' + L.posMax + '</b> · freno <b class="bia">−' + L.frenoPct + '%</b></div></div>' + (G.livello === k ? '<span class="up">●</span>' : '') + '</div>'; }).join('') +
    '<div class="bs-g-sp"></div><button class="bs-hb" data-az="gPassa" data-v="3">AVANTI →</button><button class="bs-q" data-az="gPassa" data-v="0">← INDIETRO</button>';
  else if (G.passo === 3) {
    const L = BS.LIVELLI[G.livello];
    x = barra(2) + '<div class="bs-g-ic">🚀</div><h2>Pronto</h2><div class="bs-g-sub">il bot parte in simulazione con queste impostazioni</div>' +
      '<div class="bs-b"><div class="bs-tr"><span class="mut">strategia</span><span>Trend · 1h · a mercato</span></div><div class="bs-tr"><span class="mut">crypto</span><span>Ecosistema Solana (7)</span></div>' +
      '<div class="bs-tr"><span class="mut">livello</span><span>' + L.icona + ' ' + h(L.nome) + '</span></div><div class="bs-tr"><span class="mut">protezione</span><span>pareggio + trailing</span></div><div class="bs-tr"><span class="mut">pausa se BTC crolla</span><span>sì (−3% in 24h)</span></div></div>' +
      '<div class="bs-g-box" style="border-color:#1d4f7a;background:#071d33;color:#9fd2ff">📱 Nella pagina web il bot lavora solo con l\'app aperta. Il bot sempre attivo in sottofondo è nell\'app Android. Tutto è modificabile da BOT → Impostazioni del bot.</div>' +
      '<div class="bs-g-sp"></div><button class="bs-hb" data-az="gAvvia">▶ AVVIA</button><button class="bs-q" data-az="gPassa" data-v="2">← INDIETRO</button>';
  }
  el.innerHTML = '<div class="bs-guida">' + x + '</div>';
}
G.apri = () => { G.passo = 0; disegna(); };
G.chiudi = () => { document.getElementById('guida').innerHTML = ''; };
Object.assign(UI.azioni, {
  guida: () => G.apri(),
  gRipristina: () => UI.scegliBackup(),
  gPassa: el => { G.passo = +el.dataset.v; disegna(); },
  gLivello: el => { G.livello = el.dataset.v; disegna(); },
  gAvvia: () => {
    const A = BS.app, b = BS.config.nuovoBot({livello: G.livello, strategia: 'trend', tf: '1h', universo: 'eco', acceso: true, ora: A.ctx.ora()}); b.smart.attivo = true;
    b.id = A.S.seq++; b.nome = 'Bot ' + (A.S.bots.length + 1); b.accesoDa = A.ctx.ora();
    A.S.bots.push(b); A.S.impostazioni.guidaFatta = true;
    A.ctx.log(b, '▶️ ' + b.nome + ' creato e acceso dalla procedura guidata (simulazione · ' + BS.LIVELLI[G.livello].nome + ')', 'info');
    A.salva(); G.chiudi(); UI.V.pag = 'bot'; UI.render(); A.giroOra();
  }
});
})(globalThis.BS = globalThis.BS || {});
