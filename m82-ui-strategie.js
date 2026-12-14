/* m82-ui-strategie.js — pagina STRATEGIE: registro unico (incluse; le iniettate arrivano in fase 2), parametri modificabili,
   PROVA RAPIDA sul passato con le stesse regole del bot. */
(function (BS) {
'use strict';
const u = BS.u, h = u.esc, UI = BS.ui;

const LAB = {confermata: ['conf', 'CONFERMATA'], candidata: ['cand', 'CANDIDATA'], debole: ['dub', 'DEBOLE'], scartata: ['scar', 'SCARTATA'], 'pochi dati': ['non', 'POCHI DATI']};
// dati utili di una strategia: uso, risultati dal vivo (operazioni simulate chiuse), giudizio e timeframe migliore del Lab
function datiStrategia(id) {
  const S = BS.app.S, D = (S.diario || []).filter(x => x.s === id), w = D.filter(x => x.pnlPct > 0).length;
  const R = (S.lab && S.lab.righe || []).filter(r => r.strat === id && r.tV != null).sort((a, b) => b.tV - a.tV);
  return {nBot: S.bots.filter(b => b.strategia === id).length, n: D.length, vinte: D.length ? Math.round(w / D.length * 100) : null,
    media: D.length ? D.reduce((a, x) => a + x.pnlPct, 0) / D.length : null, lab: BS.lab.migliore(S, id), tf: R[0] ? R[0].tf : null, tV: R[0] ? R[0].tV : null};
}
function quadratino(s) {
  const d = datiStrategia(s.id), on = BS.strategie.attive().includes(s.id), L = LAB[d.lab] || ['non', 'NON GIUDICATA'], sel = UI.V.stSel === s.id;
  return '<div class="bs-sq' + (on ? '' : ' off') + (sel ? ' sel' : '') + '" data-az="stSel" data-s="' + h(s.id) + '">' +
    '<div class="bs-sq-h"><b>' + h(s.nome) + '</b><button class="bs-sw' + (on ? ' on' : '') + '" data-az="stOnOff" data-s="' + h(s.id) + '" aria-label="accendi o spegni"><i></i></button></div>' +
    '<span class="bs-lab ' + L[0] + '">' + L[1] + '</span>' + (s.iniettata ? ' <span class="bs-lab incl">TUA</span>' : '') +
    '<div class="bs-sq-r"><span>' + (d.nBot ? '● ' + d.nBot + ' bot' : 'nessun bot') + '</span><span>' + (s.ordineConsigliato === 'limite' ? '🎯' : '🛒') + '</span></div>' +
    '<div class="bs-sq-r"><span>' + (d.n ? d.n + ' op · ' + d.vinte + '% vinte' : 'nessuna operazione') + '</span>' + (d.n ? '<span class="' + UI.k(d.media) + '">' + u.pct(d.media) + '</span>' : '') + '</div>' +
    (d.tf ? '<div class="bs-sq-r mut"><span>Lab: meglio su ' + d.tf + '</span><span>t ' + d.tV.toFixed(1) + '</span></div>' : '') + '</div>';
}
function dettaglioStrategia(s) {
  const A = BS.app, mod = A.S.impostazioni.paramStrategie[s.id] || {}, P = BS.strategie.parametri(s.id, mod);
  const modificati = Object.keys(mod).filter(k => s.parametri[k] && mod[k] !== s.parametri[k].def).length;
  const campi = '<div class="bs-f">' + Object.keys(s.parametri).map(k => { const d = s.parametri[k]; return UI.campo(d.nome, 'par:' + s.id + ':' + k, P[k], {tipo: Number.isInteger(d.passo) && Number.isInteger(d.def) ? 'int' : 'num', aiuto: (d.aiuto ? d.aiuto + ' ' : '') + 'Valori ammessi: ' + d.min + '–' + d.max + ' (base ' + d.def + ').'}); }).join('') + '</div>' +
    (modificati ? '<button class="bs-q bs-gl bs-larga" data-az="parBase" data-s="' + s.id + '">↺ RIPRISTINA I VALORI DI BASE</button>' : '');
  return '<div class="bs-b bs-sqd"><div class="bs-st-h"><b>' + h(s.nome) + '</b>' + UI.qm(s.aiuto + ' Etichetta: il giudizio migliore del Lab per questa strategia. Solo CONFERMATA apre il reale.') + '<b class="bs-x" data-az="stSel" data-s="' + h(s.id) + '">✕</b></div>' +
    '<div class="mut" style="font-size:11px;margin-top:3px">' + h(s.descr) + '</div>' +
    (Object.keys(s.parametri).length ? UI.sez('sp' + s.id, '⚙️ Parametri', modificati ? modificati + ' modificati' : 'valori di base', campi) : '') +
    (s.iniettata ? '<button class="bs-q bs-larga" style="margin-top:6px" data-az="togliIniettata" data-s="' + h(s.id) + '">🗑 Togli questa strategia</button>' : '') + '</div>';
}

function provaRapida() {
  const V = UI.V.prova, R = UI.V.ris, simboli = Array.from(new Map(Object.values(BS.UNIVERSI).flatMap(x => x.lista).concat(BS.app.S.bots.flatMap(b => b.universo.lista)).map(x => [x.sym, x])).values());
  let x = '<div class="bs-f">' + UI.campo('crypto', 'v:prova.sym', V.sym, {opzioni: simboli.map(s => [s.sym, s.nome])}) +
    UI.campo('timeframe', 'v:prova.tf', V.tf, {opzioni: BS.TF_ELENCO.map(t => [t, t])}) +
    UI.campo('strategia', 'v:prova.strategia', V.strategia, {opzioni: Object.values(BS.strategie.ELENCO).map(s => [s.id, s.nome])}) +
    UI.campo('ordine', 'v:prova.ordine', V.ordine, {opzioni: [['mercato', 'a mercato'], ['limite', 'limite']]}) + '</div>' +
    '<button class="bs-hb bs-larga" style="justify-content:center;margin-top:7px" data-az="provaRapida">⚡ PROVA SULLE ULTIME 1000 CANDELE</button>';
  if (R && R.carico) x += '<div class="bs-vuoto">scarico le candele e provo…</div>';
  else if (R && R.errore) x += '<div class="bs-gialla"><span>' + h(R.errore) + '</span></div>';
  else if (R) {
    const s = R.stat;
    x += '<div class="mut" style="font-size:10px;margin-top:8px">' + h(R.titolo) + '</div><div class="bs-tk">' +
      '<div><b>' + s.n + '</b>operazioni</div><div><b class="' + (s.vintePct >= 50 ? 'up' : '') + '">' + Math.round(s.vintePct) + '%</b>vinte</div>' +
      '<div><b class="' + (s.media >= 0 ? 'up' : 'dn') + '">' + u.pct(s.media) + '</b>media a operazione</div>' +
      '<div><b class="' + (s.totale >= 0 ? 'up' : 'dn') + '">' + u.pct(s.totale) + '</b>somma</div><div><b class="dn">' + u.pct(-s.ddMax) + '</b>calo max</div><div><b>' + (s.pf >= 99 ? '∞' : s.pf.toFixed(2)) + '</b>fattore profitto</div></div>' +
      (s.n < 30 ? '<div class="bs-gialla"><span>⚠ solo ' + s.n + ' operazioni: con così pochi casi il risultato può essere fortuna.</span></div>' : '') +
      '<div class="bs-blu">ℹ prova rapida, non giudizio: nessuna separazione studio/verifica. Costi inclusi (' + R.costi + ').</div>' +
      UI.sez('pr-trade', 'Ultime operazioni', R.trade.length + '', R.trade.slice(-15).reverse().map(t => '<div class="bs-tr"><span class="mut">' + u.dataOra(t.tIn) + '</span><span>' + u.prezzo(t.entry) + ' → ' + u.prezzo(t.exit) + '</span><span>' + h(t.motivo) + '</span><span class="' + (t.pnlPct >= 0 ? 'up' : 'dn') + '">' + u.pct(t.pnlPct) + '</span></div>').join('') || '<div class="mut">nessuna</div>');
  }
  return x;
}

UI.pagine.strategie = function () {
  BS.lab.aggiornaDalVivo(BS.app.S);
  const E = Object.values(BS.strategie.ELENCO), sel = BS.strategie.ELENCO[UI.V.stSel], att = BS.strategie.attive().length;
  return UI.hh('STRATEGIE', 'Tocca un quadratino per descrizione e parametri. Interruttore: una strategia SPENTA non si può scegliere nei bot, il Lab non la prova e l\'Opportunista non la usa (meno strategie accese = Lab meno severo). Dati: operazioni simulate già chiuse con quella strategia, % vinte e guadagno medio; «Lab: meglio su» = timeframe col giudizio migliore. Etichette: CONFERMATA · CANDIDATA · DEBOLE · SCARTATA · POCHI DATI · NON GIUDICATA.') +
    '<div class="mut" style="font-size:10.5px;margin:-2px 0 6px">' + att + ' accese su ' + E.length + '</div>' +
    '<div class="bs-sqg">' + E.map(quadratino).join('') + '</div>' + (sel ? dettaglioStrategia(sel) : '') +
    (UI.iniezioneSezione ? UI.iniezioneSezione() : '') + (UI.labSezione ? UI.labSezione() : '') + (UI.radarSezione ? UI.radarSezione() : '') +
    UI.hh('⚡ PROVA RAPIDA', 'Prova la strategia sul passato con le stesse regole del bot: segnale su candela chiusa, ingresso alla candela dopo (o limite onesto), stop prima dell\'obiettivo nella stessa candela, uscite e protezione del bot «Normale», costi della simulazione. Non è il Lab: non dice se la strategia è buona.') + '<div class="bs-b">' + UI.sez('prova', '⚡ Prova sul passato', '', provaRapida) + '</div>';
};

Object.assign(UI.azioni, {
  stSel: el => { UI.V.stSel = UI.V.stSel === el.dataset.s ? null : el.dataset.s; UI.render(); },
  stOnOff: async el => {
    const A = BS.app, id = el.dataset.s, L = A.S.impostazioni.strategieSpente, spenta = L.includes(id);
    if (!spenta) {
      const usi = A.S.bots.filter(b => b.strategia === id);
      if (usi.length) { UI.avvisa('Usata da ' + usi.map(b => b.nome).join(', ') + ': prima cambia la strategia del bot'); return; }
      if (BS.strategie.attive().filter(x => x !== 'opportunista').length <= 1 && id !== 'opportunista') { UI.avvisa('Deve restare accesa almeno una strategia'); return; }
      A.S.impostazioni.strategieSpente = L.concat([id]);
    } else A.S.impostazioni.strategieSpente = L.filter(x => x !== id);
    BS.strategie.impostaSpente(A.S.impostazioni.strategieSpente);
    A.ctx.log(null, (spenta ? '🟢 strategia accesa: ' : '⚪ strategia spenta: ') + BS.strategie.ELENCO[id].nome, 'info'); A.salva(); UI.render();
  },
  togliIniettata: async el => {
    const A = BS.app, id = el.dataset.s, usi = A.S.bots.filter(b => b.strategia === id || b.posizioni.some(p => p.strategia === id));
    if (usi.length) { UI.avvisa('In uso da ' + usi.map(b => b.nome).join(', ') + ': cambia prima la strategia del bot'); return; }
    if (!await UI.chiedi({titolo: 'Togliere la strategia?', testo: BS.strategie.ELENCO[id].nome + ' sparisce dal registro (i giudizi del Lab restano nello storico).', ok: 'TOGLI', rosso: true})) return;
    A.S.impostazioni.iniettate = A.S.impostazioni.iniettate.filter(x => 'u_' + x.id !== id); BS.iniettate.carica(A.S); A.ctx.log(null, '🗑 strategia iniettata tolta: ' + id, 'info'); A.salva(); UI.render();
  },
  parBase: async el => { if (!await UI.chiedi({titolo: 'Ripristinare?', testo: 'I parametri di questa strategia tornano ai valori di base.', ok: 'RIPRISTINA'})) return; delete BS.app.S.impostazioni.paramStrategie[el.dataset.s]; BS.app.salva(); UI.render(); },
  provaRapida: async () => {
    const V = UI.V.prova, A = BS.app, k = A.S.impostazioni.costi;
    UI.V.ris = {carico: true}; UI.render();
    try {
      const c = await A.fonte.candele(V.sym, V.tf, 1000);
      const b = BS.config.nuovoBot({strategia: V.strategia}); b.ordine.tipo = V.ordine;
      const r = BS.prova.provaRapida(c, {strategia: V.strategia, param: BS.strategie.parametri(V.strategia, A.S.impostazioni.paramStrategie[V.strategia]), ordine: b.ordine, uscite: b.uscite, costi: k});
      if (r.errore) throw new Error(r.errore);
      UI.V.ris = Object.assign(r, {titolo: BS.strategie.ELENCO[V.strategia].nome + ' · ' + u.nome(V.sym) + ' · ' + V.tf + ' · ' + (V.ordine === 'limite' ? 'limite' : 'mercato') + ' · ' + u.dataOra(c[0].t) + ' → ' + u.dataOra(c[c.length - 1].ct), costi: 'commissione ' + k.feePct + '% + slippage ' + k.slipPct + '% per lato'});
    } catch (e) { UI.V.ris = {errore: 'Prova non riuscita: ' + (e && e.message || e)}; }
    UI.V.aperte['pr-trade'] = false; UI.render();
  }
});
})(globalThis.BS = globalThis.BS || {});
