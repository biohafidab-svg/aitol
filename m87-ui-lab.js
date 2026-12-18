/* m87-ui-lab.js — pagina STRATEGIE, parte 2: ＋ AGGIUNGI STRATEGIA (regole JSON incollate, da file o da link GitHub letto UNA volta
   e congelato con impronta) e 🧪 LAB (giudizio severo: studio/verifica per tempo, correzione per il numero di prove, conferma dal vivo). */
(function (BS) {
'use strict';
const u = BS.u, h = u.esc, UI = BS.ui;
UI.V.lab = UI.V.lab || {tfs: ['1h', '4h'], ordine: 'auto', prog: null, filtro: 'buone'};
UI.V.inj = {testo: '', anteprima: null, fonte: ''};
const LINK_OK = /^https:\/\/(raw\.githubusercontent\.com|gist\.githubusercontent\.com)\//;

UI.iniezioneSezione = function () {
  const I = UI.V.inj, L = BS.app.S.impostazioni.iniettate;
  const corpo = () => '<textarea class="bs-inp bs-ta" id="injTesto" rows="6" placeholder=\'{"id":"mia_1","nome":"…","entra":[{"a":"rsi","op":"<","b":30}],"esci":[],"parametri":{"slK":1.5,"tpK":3}}\'>' + h(I.testo) + '</textarea>' +
    '<div class="bs-riga"><button class="bs-q" data-az="injControlla">🔍 CONTROLLA</button><button class="bs-q" data-az="injFile">📄 DA FILE</button></div>' +
    '<div class="bs-f" style="margin-top:6px"><label class="bs-lungo"><span class="bs-lt">link (solo GitHub raw o gist)' + UI.qm('Il link viene letto UNA volta: vedi il contenuto, lo controlli e lo salvi. Da quel momento la copia è congelata (con impronta): se chi l\'ha scritto cambia il file, il tuo bot non cambia.') + '</span><input class="bs-inp" id="injLink" placeholder="https://raw.githubusercontent.com/…" autocomplete="off" autocapitalize="off"></label></div>' +
    '<button class="bs-q bs-larga" style="margin-top:5px" data-az="injLink">🔗 LEGGI IL LINK</button>' +
    (I.anteprima ? (I.anteprima.ok ? '<div class="bs-blu"><b>' + h(I.anteprima.st.nome) + '</b> (u_' + h(I.anteprima.s.id) + ')<br>' + h(I.anteprima.st.descr) + '<br>stop ' + I.anteprima.s.par.slK + ' ATR · obiettivo ' + I.anteprima.s.par.tpK + ' ATR' + (I.fonte ? '<br>fonte: ' + h(I.fonte) : '') + '</div><button class="bs-hb bs-larga" style="justify-content:center" data-az="injSalva">✓ SALVA NEL REGISTRO</button>'
      : '<div class="bs-gialla"><span>' + I.anteprima.errori.map(h).join('<br>') + '</span></div>') : '') +
    (L.length ? UI.et('INIETTATE SALVATE') + L.map(x => '<div class="bs-tr"><span>u_' + h(x.id) + '</span><span class="mut">' + h(x.fonte || 'incollata') + '</span><span class="mut">#' + h(x.impronta || '') + '</span><span class="mut">' + u.dataOra(x.t) + '</span></div>').join('') : '');
  return UI.hh('＋ AGGIUNGI STRATEGIA', 'Strategie come REGOLE JSON: condizioni su indicatori di candele chiuse (rsi, ema20/50/200, adx, bande, volume, massimi/minimi precedenti…). Nessun codice viene mai eseguito. Una strategia aggiunta parte NON giudicata: passala dal Lab.') +
    '<div class="bs-b">' + UI.sez('inj', '📋 Regole JSON', L.length ? L.length + ' salvate' : 'incolla, file o link', corpo) + '</div>';
};

function righeFiltrate() {
  const R = (BS.app.S.lab && BS.app.S.lab.righe) || [], f = UI.V.lab.filtro, ord = ['confermata', 'candidata', 'debole', 'scartata', 'pochi dati'];
  return R.filter(r => f === 'tutte' || ['confermata', 'candidata', 'debole'].includes(r.label)).sort((a, b) => ord.indexOf(a.label) - ord.indexOf(b.label) || (b.tV || 0) - (a.tV || 0));
}
const simboliLab = () => Array.from(new Map(BS.UNIVERSI.eco.lista.concat(BS.UNIVERSI.grandi.lista, BS.app.S.bots.flatMap(b => b.universo.lista)).map(x => [x.sym, x])).values()).slice(0, 25);   // più crypto = più operazioni per prova
UI.labSezione = function () {
  const V = UI.V.lab, lab = BS.app.S.lab, simb = simboliLab(), strat = BS.strategie.attive(), m = strat.length * V.tfs.length;
  const corpo = () => {
    let x = UI.et('TIMEFRAME', 'Più timeframe = più prove = soglia più severa (correzione per il numero di prove).') +
      '<div class="bs-seg">' + BS.TF_ELENCO.map(t => '<button data-az="labTf" data-v="' + t + '"' + (V.tfs.includes(t) ? ' class="on"' : '') + '>' + t + '</button>').join('') + '</div>' +
      UI.et('ORDINE') + UI.seg('v:lab.ordine', V.ordine, [['auto', 'consigliato'], ['mercato', 'mercato'], ['limite', 'limite']]) +
      '<div class="mut" style="font-size:11px;margin:6px 0">' + strat.length + ' strategie accese × ' + V.tfs.length + ' timeframe = <b>' + m + '</b> prove, ognuna su ' + simb.length + ' crypto insieme · soglia della migliore t ≥ ' + BS.lab.invPhi(1 - BS.LAB_SOGLIE.alfa / Math.max(1, m)).toFixed(2) + '</div>' +
      UI.ck('🧪 Lab automatico in simulazione', 'v:labAuto', BS.app.S.impostazioni.labAuto, 'Quando una prova diventa CANDIDATA, il Lab crea e accende da solo un bot «LAB · strategia · timeframe» in SIMULAZIONE (al massimo ' + BS.lab.LAB_MAX + ' accesi) per raccogliere le operazioni dal vivo che servono alla conferma. Se dal vivo non conferma, il bot si spegne da solo. Il REALE resta sempre una tua scelta, con le due conferme.', 'labAutoSw') +
      (V.prog ? '<div class="bs-blu">⏳ ' + V.prog.k + '/' + V.prog.m + ' · ' + h(V.prog.t) + '</div>' : '<button class="bs-hb bs-larga" style="justify-content:center" data-az="labAvvia">🧪 AVVIA IL LAB</button>');
    if (lab && lab.righe) {
      const R = righeFiltrate(), n = k => lab.righe.filter(r => r.label === k).length;
      const mg = lab.migliore;
      x += '<div class="mut" style="font-size:10px;margin-top:8px">ultimo giudizio ' + u.dataOra(lab.t) + ' · ' + lab.m + ' prove' + (lab.simboli ? ' · ' + lab.simboli + ' crypto' : '') + '</div>' +
        (mg ? '<div class="bs-blu">🏁 migliore: <b>' + h((BS.strategie.ELENCO[mg.strat] || {nome: mg.strat}).nome) + ' · ' + mg.tf + '</b> · t = ' + mg.t.toFixed(2) + ' · serve ' + mg.serve.toFixed(2) + (mg.t >= mg.serve ? ' ✓' : ' (manca ' + (mg.serve - mg.t).toFixed(2) + ')') + '</div>' : '') +
        '<div class="bs-tk"><div><b class="up">' + n('confermata') + '</b>confermate</div><div><b style="color:#58a6ff">' + n('candidata') + '</b>candidate</div><div><b class="yel">' + n('debole') + '</b>deboli</div><div><b class="dn">' + n('scartata') + '</b>scartate</div><div><b>' + n('pochi dati') + '</b>pochi dati</div></div>' +
        UI.seg('v:lab.filtro', V.filtro, [['buone', 'solo promettenti'], ['tutte', 'tutte']]) +
        (R.length ? R.slice(0, 40).map(r => '<div class="bs-tr bs-labr"><span><b>' + h((BS.strategie.ELENCO[r.strat] || {nome: r.strat}).nome) + '</b> · ' + r.tf + ' · ' + (r.sym === '*' ? (r.nSym || 0) + ' crypto' + (r.crypto && r.crypto.length ? ' (meglio: ' + h(r.crypto.map(u.nome).join(', ')) + ')' : '') : h(u.nome(r.sym))) + '</span><span class="bs-lab ' + ({confermata: 'conf', candidata: 'cand', debole: 'dub', scartata: 'scar'}[r.label] || 'non') + '">' + h(r.label.toUpperCase()) + '</span>' +
          '<span class="mut">' + (r.nV ? 'verifica ' + r.nV + ' op · ' + u.pct(r.mV) + ' · t ' + (r.tV || 0).toFixed(2) : h(r.nota || 'poche operazioni')) + (r.base === 'candidata' ? ' · dal vivo ' + (r.nVivo || 0) + '/' + BS.LAB_SOGLIE.minVivo : '') + '</span>' +
          '<span class="mut">' + (r.pFortuna != null ? 'fortuna ' + (r.pFortuna < 0.001 ? '<0,1%' : Math.round(r.pFortuna * 100) + '%') : '') + '</span></div>').join('') : '<div class="mut" style="padding:6px">nessuna combinazione promettente</div>');
    }
    return x;
  };
  return UI.hh('🧪 LAB', 'Ogni prova = una strategia accesa su un timeframe, con le operazioni di TUTTE le crypto insieme (più operazioni = giudizio più affidabile; una strategia che vale su tante crypto è più credibile). Stesse regole del bot e costi inclusi. Il passato si divide per TEMPO: STUDIO (primo 70%) e VERIFICA (ultimo 30%). CANDIDATA = guadagno nello studio e verifica significativa anche dopo la correzione di Holm per il numero di prove. CONFERMATA = candidata che poi, DAL VIVO in simulazione, fa almeno 15 operazioni ancora significative. «fortuna» = probabilità che un risultato così esca per caso tra tutte le prove fatte. Limite: le crypto sparite non ci sono (possibile ottimismo).') +
    '<div class="bs-b" id="frLab">' + UI.sez('lab', '🧪 Giudizio severo', lab ? (lab.righe.filter(r => r.label === 'confermata').length + ' confermate · ' + lab.righe.filter(r => r.label === 'candidata').length + ' candidate') : 'mai eseguito', corpo) + '</div>';
};

function anteprima(testo, fonte) {
  const v = BS.iniettate.valida(testo); UI.V.inj.testo = testo; UI.V.inj.fonte = fonte || '';
  UI.V.inj.anteprima = v.ok ? {ok: true, s: v.s, st: BS.iniettate.compila(v.s)} : {ok: false, errori: v.errori};
  UI.V.aperte.inj = true; UI.render();
}
Object.assign(UI.azioni, {
  injControlla: () => { const t = document.getElementById('injTesto'); anteprima(t ? t.value : ''); },
  injFile: () => {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,.txt,application/json,text/plain';
    inp.onchange = () => { const f = inp.files[0]; if (!f) return; if (f.size > 20000) { UI.avvisa('File troppo grande (max 20 KB)'); return; } const r = new FileReader(); r.onload = () => anteprima(String(r.result), 'file ' + f.name); r.readAsText(f); };
    inp.click();
  },
  injLink: async () => {
    const el = document.getElementById('injLink'), url = el ? el.value.trim() : '';
    if (!LINK_OK.test(url)) { UI.avvisa('Solo link https://raw.githubusercontent.com/… o https://gist.githubusercontent.com/…'); return; }
    try { const r = await fetch(url, {signal: BS.u.segnale(15000), credentials: 'omit', redirect: 'error'}); if (!r.ok) throw new Error('HTTP ' + r.status); const t = await r.text(); if (t.length > 20000) throw new Error('contenuto troppo lungo'); anteprima(t, url); }
    catch (e) { UI.avvisa('Link non letto: ' + e.message); }
  },
  injSalva: async () => {
    const A = BS.app, I = UI.V.inj; if (!I.anteprima || !I.anteprima.ok) return;
    const id = I.anteprima.s.id, L = A.S.impostazioni.iniettate, esiste = L.find(x => x.id === id);
    if (BS.strategie.ELENCO['u_' + id] && !esiste) { UI.avvisa('Esiste già una strategia con id ' + id); return; }
    if (esiste && !await UI.chiedi({titolo: 'Sostituire?', testo: 'u_' + id + ' esiste già: la sostituisco con queste regole. I bot che la usano useranno le nuove regole; il giudizio del Lab va rifatto.', ok: 'SOSTITUISCI'})) return;
    const imp = await BS.iniettate.impronta(I.testo), voce = {id, testo: I.testo, fonte: I.fonte || 'incollata', impronta: imp, t: A.ctx.ora()};
    A.S.impostazioni.iniettate = L.filter(x => x.id !== id).concat([voce]);
    if (A.S.lab && A.S.lab.righe) A.S.lab.righe = A.S.lab.righe.filter(r => r.strat !== 'u_' + id);
    const er = BS.iniettate.carica(A.S); if (er.length) UI.avvisa(er[0]);
    A.ctx.log(null, '＋ strategia iniettata u_' + id + ' (' + voce.fonte + ', impronta ' + imp + ')', 'info');
    UI.V.inj = {testo: '', anteprima: null, fonte: ''}; A.salva(); UI.render(); UI.avvisa('Salvata: ora passala dal Lab', true);
  },
  labAutoSw: () => { const I = BS.app.S.impostazioni; I.labAuto = !I.labAuto; BS.app.ctx.log(null, '🧪 Lab automatico ' + (I.labAuto ? 'acceso' : 'spento'), 'info'); BS.app.salva(); UI.render(); },
  labTf: el => { const L = UI.V.lab.tfs, t = el.dataset.v; UI.V.lab.tfs = L.includes(t) ? (L.length > 1 ? L.filter(x => x !== t) : L) : L.concat([t]); UI.render(); },
  labAvvia: async () => {
    const A = BS.app, V = UI.V.lab, simb = simboliLab().map(x => x.sym), strat = BS.strategie.attive(), m = strat.length * V.tfs.length * simb.length;
    if (m > 600 && !await UI.chiedi({titolo: 'Tante prove', testo: m + ' prove: ci vorrà qualche minuto e la soglia sarà molto severa. Continuo?', ok: 'AVVIA'})) return;
    V.prog = {k: 0, m, t: 'scarico le candele…'}; UI.render();
    try {
      await BS.lab.esegui({S: A.S, fonte: A.fonte, strategie: strat, simboli: simb, tfs: V.tfs, ordine: V.ordine === 'auto' ? null : V.ordine, ora: A.ctx.ora,
        onProg: (k, mm, c) => { V.prog = {k, m: mm, t: (c.scarico ? 'scarico la storia di ' : '') + (c.scarico ? '' : (BS.strategie.ELENCO[c.st] || {}).nome + ' · ') + u.nome(c.sym) + ' · ' + c.tf}; if (c.scarico || k % 4 === 0) UI.render(); }});
      const R = A.S.lab.righe; A.ctx.log(null, '🧪 Lab: ' + R.length + ' prove · ' + R.filter(r => r.label === 'candidata').length + ' candidate · ' + R.filter(r => r.label === 'confermata').length + ' confermate · ' + R.filter(r => r.label === 'debole').length + ' deboli · ' + R.filter(r => r.label === 'scartata').length + ' scartate · ' + R.filter(r => r.label === 'pochi dati').length + ' con pochi dati · operazioni medie per prova ' + A.S.lab.opMedie + (A.S.lab.senzaStoria.length ? ' · ⚠ senza storia: ' + A.S.lab.senzaStoria.map(u.nome).join(', ') : '') + ((A.S.lab.falliti || []).length ? ' · 📡 scaricamento fallito (rete), da rifare: ' + A.S.lab.falliti.map(u.nome).join(', ') : '') + (A.S.lab.migliore ? ' · migliore ' + (BS.strategie.ELENCO[A.S.lab.migliore.strat] || {}).nome + ' ' + A.S.lab.migliore.tf + ' t=' + A.S.lab.migliore.t.toFixed(2) + ' (serve ' + A.S.lab.migliore.serve.toFixed(2) + ')' : ''), 'info');
      BS.lab.automatico(A.ctx);
    } catch (e) { UI.avvisa('Lab interrotto: ' + e.message); }
    V.prog = null; A.salva(); UI.render();
  }
});
})(globalThis.BS = globalThis.BS || {});
