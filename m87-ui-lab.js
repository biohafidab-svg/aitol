/* m87-ui-lab.js — pagina STRATEGIE, parte 2: ＋ AGGIUNGI STRATEGIA (regole JSON incollate, da file o da link GitHub letto UNA volta
   e congelato con impronta) e 🧪 LAB (giudizio severo: studio/verifica per tempo, correzione per il numero di prove, conferma dal vivo). */
(function (BS) {
'use strict';
const u = BS.u, h = u.esc, UI = BS.ui;
UI.V.lab = UI.V.lab || {tfs: ['1h', '4h'], ordine: 'auto', prog: null, filtro: 'buone'};
UI.V.lab.var = UI.V.lab.var || ['base'];   // 🚪 uscite da provare: varianti fisse e «bot:N» (uscite di un tuo bot)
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
// bot di cui si possono provare le uscite (i tuoi, non quelli del pacchetto né del Lab)
const botUscite = () => BS.app.S.bots.filter(b => !b.pacchetto && !b.lab).slice(0, 8);
function variantiScelte() {
  const out = [];
  UI.V.lab.var.forEach(id => {
    if (BS.lab.VARIANTI[id]) out.push({id});
    else if (id.startsWith('bot:')) { const b = BS.app.S.bots.find(x => x.id === +id.slice(4)); if (b) out.push({id, nome: 'uscite di «' + b.nome + '»', uscite: BS.u.copia(b.uscite)}); }
  });
  return out.length ? out : [{id: 'base'}];
}
function confronto(lab) {
  const G = BS.lab.confrontoUscite(lab); if (!G.length) return '';
  const nome = st => (BS.strategie.ELENCO[st] || {nome: st}).nome;
  return UI.sez('labCfr', '🚪 Confronto delle uscite', G.length + ' strategie', () => '<div class="mut" style="font-size:10.5px;margin-bottom:4px">media per operazione nella VERIFICA (ultimo 30% della storia, costi inclusi). Solo informazione: decide il giudizio con la correzione per il numero di prove.' + UI.qm('Ogni riga è la stessa strategia, sulle stesse candele, con uscite diverse, simulate come nel bot vero: stop prima dell\'obiettivo se la candela tocca entrambi, pareggio, trailing, scadenza e uscita della strategia. Se una variante è molto meglio delle altre ma resta «scartata» o «debole», il vantaggio può essere fortuna: aspetta la conferma.') + '</div>' +
    G.map(g => '<div class="bs-et" style="margin-top:6px">' + h(nome(g.strat)) + ' · ' + g.tf + '</div>' + g.v.sort((a, b) => (b.mV || 0) - (a.mV || 0)).map((x, i) =>
      '<div class="bs-tr"><span>' + (i === 0 && x.nV ? '🏁 ' : '') + h(x.nome) + '</span><span class="' + ((x.mV || 0) > 0 ? 'up' : 'dn') + '">' + (x.nV ? u.pct(x.mV) : '—') + '</span><span class="mut">' + (x.nV || 0) + ' op · t ' + (x.tV || 0).toFixed(2) + '</span><span class="bs-lab ' + ({confermata: 'conf', candidata: 'cand', debole: 'dub', scartata: 'scar'}[x.label] || 'non') + '">' + h(x.label.toUpperCase()) + '</span></div>').join('')).join(''));
}
UI.labSezione = function () {
  const V = UI.V.lab, lab = BS.app.S.lab, simb = simboliLab(), strat = BS.strategie.attive(), nv = variantiScelte().length, m = strat.length * V.tfs.length * nv;
  const corpo = () => {
    let x = UI.et('TIMEFRAME', 'Più timeframe = più prove = soglia più severa (correzione per il numero di prove).') +
      '<div class="bs-seg">' + BS.TF_ELENCO.map(t => '<button data-az="labTf" data-v="' + t + '"' + (V.tfs.includes(t) ? ' class="on"' : '') + '>' + t + '</button>').join('') + '</div>' +
      UI.et('ORDINE') + UI.seg('v:lab.ordine', V.ordine, [['auto', 'consigliato'], ['mercato', 'mercato'], ['limite', 'limite']]) +
      UI.et('USCITE DA PROVARE', 'Ogni strategia viene provata con ogni tipo di uscita scelto, simulato come nel bot vero (pareggio, trailing, scadenza, stop prima dell\'obiettivo). Puoi provare anche le uscite di un tuo bot. Più uscite = più prove = soglia più severa.') +
      '<div class="bs-seg">' + Object.entries(BS.lab.VARIANTI).map(([id, x]) => '<button data-az="labVar" data-v="' + id + '"' + (V.var.includes(id) ? ' class="on"' : '') + '>' + h(x.nome) + '</button>').join('') +
      botUscite().map(b => '<button data-az="labVar" data-v="bot:' + b.id + '"' + (V.var.includes('bot:' + b.id) ? ' class="on"' : '') + '>🤖 ' + h(b.nome) + '</button>').join('') + '</div>' +
      '<div class="mut" style="font-size:11px;margin:6px 0">' + strat.length + ' strategie accese × ' + V.tfs.length + ' timeframe' + (nv > 1 ? ' × ' + nv + ' uscite' : '') + ' = <b>' + m + '</b> prove, ognuna su ' + simb.length + ' crypto insieme · soglia della migliore t ≥ ' + BS.lab.invPhi(1 - BS.LAB_SOGLIE.alfa / Math.max(1, m)).toFixed(2) + '</div>' +
      UI.ck('🧪 Lab automatico in simulazione', 'v:labAuto', BS.app.S.impostazioni.labAuto, 'Quando una prova diventa CANDIDATA, il Lab crea e accende da solo un bot «LAB · strategia · timeframe» in SIMULAZIONE (al massimo ' + BS.lab.LAB_MAX + ' accesi) per raccogliere le operazioni dal vivo che servono alla conferma. Se dal vivo non conferma, il bot si spegne da solo. Il REALE resta sempre una tua scelta, con le due conferme.', 'labAutoSw') +
      (V.prog ? '<div class="bs-blu">⏳ ' + (V.prog.m ? V.prog.k + '/' + V.prog.m + ' · ' : '') + h(V.prog.t) + (BS.app.motore && BS.app.motore.attivo ? ' · 🧠 nel servizio: continua anche a schermo spento' : ' · tieni l\'app aperta') + '</div>' : '<button class="bs-hb bs-larga" style="justify-content:center" data-az="labAvvia">🧪 AVVIA IL LAB</button>');
    if (lab && lab.righe) {
      const R = righeFiltrate(), n = k => lab.righe.filter(r => r.label === k).length;
      const mg = lab.migliore;
      x += '<div class="mut" style="font-size:10px;margin-top:8px">ultimo giudizio ' + u.dataOra(lab.t) + ' · ' + lab.m + ' prove' + (lab.simboli ? ' · ' + lab.simboli + ' crypto' : '') + '</div>' +
        (Object.keys(lab.errori || {}).length ? '<div class="bs-gialla"><span>📡 storia non scaricata dopo 3 tentativi: ' + h(Object.keys(lab.errori).map(k => u.nome(k.split('|')[0]) + ' ' + k.split('|')[1]).join(', ')) + ' · motivo: ' + h(Array.from(new Set(Object.values(lab.errori))).slice(0, 2).join(' / ')) + '</span></div>' : '') +
        (mg ? '<div class="bs-blu">🏁 migliore: <b>' + h((BS.strategie.ELENCO[mg.strat] || {nome: mg.strat}).nome) + ' · ' + mg.tf + (mg.variante && mg.variante !== 'base' ? ' · ' + h(mg.varNome) : '') + '</b> · t = ' + mg.t.toFixed(2) + ' · serve ' + mg.serve.toFixed(2) + (mg.t >= mg.serve ? ' ✓' : ' (manca ' + (mg.serve - mg.t).toFixed(2) + ')') + '</div>' : '') +
        '<div class="bs-tk"><div><b class="up">' + n('confermata') + '</b>confermate</div><div><b style="color:#58a6ff">' + n('candidata') + '</b>candidate</div><div><b class="yel">' + n('debole') + '</b>deboli</div><div><b class="dn">' + n('scartata') + '</b>scartate</div><div><b>' + n('pochi dati') + '</b>pochi dati</div></div>' +
        ((lab.doppie || []).length ? '<div class="mut" style="font-size:11px;margin:4px 0">🚪 uscite uguali provate una volta sola: ' + h(lab.doppie.map(d => d.uguali.join(', ') + ' = ' + d.tenuta).join('; ')) + '</div>' : '') +
        (lab.tenute ? '<div class="mut" style="font-size:11px;margin:4px 0">📚 ' + lab.tenute + ' prove dei giri precedenti conservate (con la loro data e il loro giudizio)</div>' : '') +
        confronto(lab) +
        UI.seg('v:lab.filtro', V.filtro, [['buone', 'solo promettenti'], ['tutte', 'tutte']]) +
        (R.length ? R.slice(0, 40).map(r => '<div class="bs-tr bs-labr"><span><b>' + h((BS.strategie.ELENCO[r.strat] || {nome: r.strat}).nome) + '</b> · ' + r.tf + (r.variante && r.variante !== 'base' ? ' · 🚪 ' + h(r.varNome || r.variante) : '') + (r.tLab && r.tLab !== lab.t ? ' · <span class="mut">📚 Lab del ' + new Date(r.tLab).toLocaleDateString('it-IT', {day: '2-digit', month: '2-digit'}) + '</span>' : '') + ' · ' + (r.sym === '*' ? (r.nSym || 0) + ' crypto' + (r.crypto && r.crypto.length ? ' (meglio: ' + h(r.crypto.map(u.nome).join(', ')) + ')' : '') : h(u.nome(r.sym))) + '</span><span class="bs-lab ' + ({confermata: 'conf', candidata: 'cand', debole: 'dub', scartata: 'scar'}[r.label] || 'non') + '">' + h(r.label.toUpperCase()) + '</span>' +
          '<span class="mut">' + (r.nV ? 'verifica ' + r.nV + ' op · ' + u.pct(r.mV) + ' · t ' + (r.tV || 0).toFixed(2) : h(r.nota || 'poche operazioni')) + (r.base === 'candidata' ? ' · dal vivo ' + (r.nVivo || 0) + '/' + BS.LAB_SOGLIE.minVivo : '') + '</span>' +
          '<span class="mut">' + (r.pFortuna != null ? 'fortuna ' + (r.pFortuna < 0.001 ? '<0,1%' : Math.round(r.pFortuna * 100) + '%') : '') + '</span>' +
          (r.nV && ['candidata', 'confermata', 'debole'].includes(r.label) ? '<button class="bs-q" style="flex:none;margin-top:4px" data-az="labProva" data-k="' + h(r.strat + '|' + r.tf + '|' + (r.variante || 'base')) + '">🤖 prova dal vivo in simulazione</button>' : '') + '</div>').join('') : '<div class="mut" style="padding:6px">nessuna combinazione promettente</div>');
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
  labProva: async el => {
    const A = BS.app, [st, tf, v] = el.dataset.k.split('|'), r = (A.S.lab.righe || []).find(x => x.strat === st && x.tf === tf && (x.variante || 'base') === v); if (!r) return;
    const gia = A.S.bots.find(b => b.provaDa && b.provaDa.strat === st && b.provaDa.tf === tf && b.provaDa.variante === v);
    if (gia) { UI.avvisa('C\'è già «' + gia.nome + '»'); return; }
    if (!await UI.chiedi({titolo: 'Provare dal vivo?', testo: 'Crea un bot in SIMULAZIONE (soldi finti), acceso, con ' + (BS.strategie.ELENCO[st] || {}).nome + ' su ' + tf + ', «' + (r.varNome || 'uscite di base') + '» e le stesse crypto del Lab. Il giudizio di adesso è «' + r.label + '»: il reale resta chiuso finché il Lab non la conferma.', ok: 'CREA'})) return;
    try { const b = BS.lab.botDaRiga(A.S, r, A.ctx.ora()); A.ctx.log(b, '🤖 creato «' + b.nome + '» in simulazione dalla riga del Lab (giudizio: ' + r.label + ')', 'info'); A.salva(); UI.avvisa('Creato «' + b.nome + '»', true); UI.render(); A.giroOra(); }
    catch (e) { UI.avvisa('Non creato: ' + e.message); }
  },
  labVar: el => { const L = UI.V.lab.var, v = el.dataset.v; UI.V.lab.var = L.includes(v) ? (L.length > 1 ? L.filter(x => x !== v) : L) : L.concat([v]); UI.render(); },
  labAvvia: async () => {
    const A = BS.app, V = UI.V.lab, simb = simboliLab().map(x => x.sym), strat = BS.strategie.attive(), varianti = variantiScelte(), m = strat.length * V.tfs.length * varianti.length * simb.length;
    if (m > 600 && !await UI.chiedi({titolo: 'Tante prove', testo: m + ' prove: ci vorrà qualche minuto e la soglia sarà molto severa. Continuo?', ok: 'AVVIA'})) return;
    const o = {strategie: strat, simboli: simb, tfs: V.tfs, ordine: V.ordine === 'auto' ? null : V.ordine, varianti};
    // 🧠 con il motore nel servizio il Lab gira lì (continua a schermo spento); altrimenti nella pagina
    if (A.motore && A.motore.attivo) { V.prog = {k: 0, m: 0, t: 'avvio il Lab nel servizio…'}; UI.render(); A.motore.manda({tipo: 'lab', o}); return; }
    V.prog = {k: 0, m, t: 'scarico le candele…'}; UI.render();
    try {
      await BS.lab.esegui(Object.assign({S: A.S, fonte: A.fonte, ora: A.ctx.ora,
        onProg: (k, mm, c) => { V.prog = {k, m: mm, t: c.riprova ? '📡 riprovo ' + c.n + ' storie non scaricate (tentativo ' + (c.giro + 1) + ' di 3)…' : c.scarico ? 'scarico la storia di ' + u.nome(c.sym) + ' · ' + c.tf : (BS.strategie.ELENCO[c.st] || {}).nome + ' · ' + c.tf + (c.v ? ' · ' + c.v : '') + ' · ' + u.nome(c.sym)}; if (c.scarico || c.riprova || k % 4 === 0) UI.render(); }}, o));
      A.ctx.log(null, BS.lab.riassunto(A.S.lab), 'info');
      BS.lab.automatico(A.ctx);
    } catch (e) { UI.avvisa('Lab interrotto: ' + e.message); }
    V.prog = null; A.salva(); UI.render();
  }
});
})(globalThis.BS = globalThis.BS || {});
