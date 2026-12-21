/* m80-ui-base.js — base dell'interfaccia: pagine, sezioni richiudibili (freccia ▶), (?) di aiuto, finestre di conferma,
   collegamento dei campi allo stato (un valore non valido viene rifiutato e il campo torna com'era).
   La grafica LEGGE lo stato del motore; scrive solo dove lo chiede l'utente (impostazioni, accendi/spegni, vendi). */
(function (BS) {
'use strict';
const u = BS.u, h = u.esc, UI = BS.ui = {};
const CH_UI = 'botsemplice.ui';
UI.V = {pag: 'bot', aperte: {}, prova: {sym: 'SOLUSDT', tf: '1h', strategia: 'trend', ordine: 'mercato'}, ris: null, proveRis: null,
  radar: {tab: 'g', r: '6h', bot: '', sym: 'SOLUSDT', tf: '1h', sr: 1, lv: 1, n: 80, proj: 0}};
try { const o = JSON.parse(localStorage.getItem(CH_UI) || '{}'); if (o && o.aperte) UI.V.aperte = o.aperte; if (o && o.pag) UI.V.pag = o.pag; if (o && o.radar) Object.assign(UI.V.radar, o.radar); } catch (e) {}
UI.salvaUI = () => { try { localStorage.setItem(CH_UI, JSON.stringify({aperte: UI.V.aperte, pag: UI.V.pag, radar: UI.V.radar})); } catch (e) {} };

// ---------- pezzi di interfaccia ----------
UI.qm = testo => testo ? '<span class="bs-qm" data-az="aiuto" data-testo="' + h(testo) + '">?</span>' : '';
UI.hh = (titolo, aiuto) => '<div class="bs-hh">▌' + titolo + UI.qm(aiuto) + '</div>';
UI.aperta = (id, base) => id in UI.V.aperte ? UI.V.aperte[id] : !!base;
UI.sez = (id, titolo, destra, contenuto, apertaBase, cls) => {
  const ap = UI.aperta(id, apertaBase);
  return '<div class="bs-sez' + (cls ? ' ' + cls : '') + (ap ? ' bs-aperta' : '') + '"><div class="bs-sez-t" data-az="sez" data-id="' + h(id) + '"><span class="bs-fr">▶</span><span class="bs-ti">' + titolo + '</span><span class="bs-ri">' + (destra || '') + '</span></div><div class="bs-sez-c">' + (ap ? (typeof contenuto === 'function' ? contenuto() : contenuto) : '') + '</div></div>';
};
// campo collegato: bind = "bot:ID:percorso" | "imp:percorso" | "par:strategia:chiave" | "v:percorso" (solo interfaccia)
UI.campo = (et, bind, val, o = {}) => {
  const lt = '<span class="bs-lt">' + h(et) + UI.qm(o.aiuto) + '</span>';
  if (o.opzioni) return '<label' + (o.lungo ? ' class="bs-lungo"' : '') + '>' + lt + '<select data-bind="' + h(bind) + '" data-tipo="' + (o.tipo || 'testo') + '">' +
    o.opzioni.map(([v, t]) => '<option value="' + h(v) + '"' + (String(v) === String(val) ? ' selected' : '') + '>' + h(t) + '</option>').join('') + '</select></label>';
  const vis = o.tipo === 'num' || o.tipo === 'int' ? (u.num(val) ? String(+val.toFixed(6)).replace('.', ',') : '') : (val == null ? '' : val);
  return '<label' + (o.lungo ? ' class="bs-lungo"' : '') + '>' + lt + '<input data-bind="' + h(bind) + '" data-tipo="' + (o.tipo || 'testo') + '" value="' + h(vis) + '"' +
    (o.tipo === 'num' ? ' inputmode="decimal"' : o.tipo === 'int' ? ' inputmode="numeric"' : '') + (o.max ? ' maxlength="' + o.max + '"' : '') + ' autocomplete="off"></label>';
};
UI.ck = (et, bind, on, aiuto, az) => '<div class="bs-ck' + (on ? ' on' : '') + '" data-az="' + (az || 'ck') + '" data-bind="' + h(bind) + '"><i></i><span>' + h(et) + '</span>' + UI.qm(aiuto) + '</div>';
UI.seg = (bind, val, opz, az, extra) => '<div class="bs-seg">' + opz.map(([v, t]) => '<button data-az="' + (az || 'seg') + '" data-bind="' + h(bind) + '" data-v="' + h(v) + '"' + (extra || '') + (String(v) === String(val) ? ' class="on"' : '') + '>' + h(t) + '</button>').join('') + '</div>';
UI.et = (t, aiuto) => '<div class="bs-et">' + h(t) + UI.qm(aiuto) + '</div>';
// numeri come nell'originale: + / − con colore
UI.n = x => u.num(x) ? (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(x).toFixed(2) : '—';
UI.k = x => !u.num(x) || x === 0 ? '' : x > 0 ? 'up' : 'dn';
UI.fq = (x, pos) => !u.num(x) ? '' : '<i class="' + (pos ? (x >= 0 ? 'up' : 'dn') : (x < 0 ? 'dn' : 'up')) + '">' + (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(1) + '%</i>';
UI.fa = ms => { if (!(ms >= 0)) return 'mai'; const s = Math.round(ms / 1000); return s < 60 ? s + ' s fa' : s < 3600 ? Math.round(s / 60) + ' min fa' : s < 86400 ? Math.floor(s / 3600) + ' h fa' : Math.floor(s / 86400) + ' g fa'; };
UI.durata = ms => { const s = Math.max(0, Math.floor(ms / 1000)), g = Math.floor(s / 86400), o = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60); return g ? g + 'g ' + o + 'h' : o ? o + 'h ' + m + 'm' : m + 'm ' + String(s % 60).padStart(2, '0') + 's'; };

// ---------- finestre ----------
const velo = () => document.getElementById('velo');
UI.chiedi = ({titolo, testo, ok = 'CONFERMA', rosso = false, annulla = 'ANNULLA'}) => new Promise(ris => {
  const v = velo();
  v.innerHTML = '<div class="bs-dlg' + (rosso ? ' bs-rosso' : '') + '"><h3>' + h(titolo) + '</h3><p>' + h(testo).replace(/\n/g, '<br>') + '</p><div class="bs-riga"><button class="bs-q" data-r="0">' + h(annulla) + '</button><button class="bs-q ' + (rosso ? 'bs-dg' : 'bs-go') + '" data-r="1">' + h(ok) + '</button></div></div>';
  v.classList.remove('bs-nascosto');
  v.onclick = e => { const b = e.target.closest('[data-r]'); if (!b && e.target !== v) return; v.classList.add('bs-nascosto'); v.innerHTML = ''; v.onclick = null; ris(!!(b && b.dataset.r === '1')); };
});
UI.info = (titolo, testo) => new Promise(ris => {
  const v = velo();
  v.innerHTML = '<div class="bs-dlg"><h3>' + h(titolo) + '</h3><p>' + h(testo).replace(/\n/g, '<br>') + '</p><button class="bs-q bs-go bs-larga" data-r="1">OK</button></div>';
  v.classList.remove('bs-nascosto');
  v.onclick = e => { if (!e.target.closest('[data-r]') && e.target !== v) return; v.classList.add('bs-nascosto'); v.innerHTML = ''; v.onclick = null; ris(); };
});
let tAvviso = 0;
UI.avvisa = (testo, ok) => {
  const el = document.getElementById('avviso'); el.textContent = testo; el.className = 'bs-toast' + (ok ? ' ok' : '');
  clearTimeout(tAvviso); tAvviso = setTimeout(() => el.classList.add('bs-nascosto'), 3500);
};

// ---------- lettura/scrittura dei campi collegati ----------
const prendi = (o, p) => p.split('.').reduce((a, k) => a == null ? a : a[k], o);
const metti = (o, p, v) => { const k = p.split('.'), l = k.pop(); k.reduce((a, x) => a[x], o)[l] = v; };
UI.prendi = prendi;
function leggiValore(el) {
  const t = el.dataset.tipo, raw = String(el.value).trim();
  if (t === 'num' || t === 'int') { const x = Number(raw.replace(/\s/g, '').replace(',', '.')); if (raw === '' || !isFinite(x)) return {err: 'scrivi un numero'}; if (t === 'int' && !Number.isInteger(x)) return {err: 'scrivi un numero intero'}; return {v: x}; }
  return {v: raw};
}
const LIM_IMP = {'tettoNate': [1, 100], 'reale.riservaSol': [0.005, 1], 'reale.slippageMaxPct': [0.1, 2], 'reale.impattoMaxPct': [0.1, 2], 'reale.divergenzaMaxPct': [0.5, 5], 'reale.solCommissioniMax': [0.0005, 0.01], 'cicloSec': [10, 300], 'pausaBtc.sogliaPct': [0.5, 30], 'costi.feePct': [0, 2], 'costi.slipPct': [0, 5], 'costi.prioUsd': [0, 5], 'tettoCryptoSim': [0, 1e7]};
UI.scrivi = function (bind, v) {
  const A = BS.app, [dove, ...resto] = bind.split(':');
  if (dove === 'v') { metti(UI.V, resto[0], v); UI.salvaUI(); return true; }
  if (dove === 'imp') {
    const p = resto[0], L = LIM_IMP[p];
    if (L && !(u.num(v) && v >= L[0] && v <= L[1])) { UI.avvisa('Valore non valido: tra ' + L[0] + ' e ' + L[1]); return false; }
    const ck = UI.validaImp && UI.validaImp[p], er = ck ? ck(v) : ''; if (er) { UI.avvisa(er); return false; }
    metti(A.S.impostazioni, p, v); A.salva(); if (p === 'cicloSec') A.riavviaTimer(); return true;
  }
  if (dove === 'par') {
    const [id, k] = resto, d = BS.strategie.ELENCO[id].parametri[k];
    if (!(u.num(v) && v >= d.min && v <= d.max)) { UI.avvisa(d.nome + ': tra ' + d.min + ' e ' + d.max); return false; }
    const m = A.S.impostazioni.paramStrategie; m[id] = m[id] || {}; m[id][k] = v; A.salva(); return true;
  }
  if (dove === 'bot') {
    const b = A.S.bots.find(x => String(x.id) === resto[0]); if (!b) return false;
    const prova = u.copia(b); metti(prova, resto[1], v);
    const lg = resto[1] === 'strategia' && (BS.strategie.ELENCO[v] || {}).lungo;   // 🌊 Rimbalzo lungo: timeframe 1d da solo
    if (lg) prova.tf = '1d';
    const e = BS.config.controllaBot(prova); if (e.length) { UI.avvisa('Non salvato: ' + e[0]); return false; }
    metti(b, resto[1], v); if (lg) b.tf = '1d'; A.salva(); UI.botCambiato(b); return true;
  }
  return false;
};

// ---------- disegno ----------
UI.pagine = {};
UI.dopo = [];   // funzioni da chiamare dopo ogni disegno (grafici SVG)
// conferma visibile: ogni modifica a un bot è salvata subito; il motore la usa dal giro successivo e lo scrive nel log
UI.V.salvatoT = {};
UI.botCambiato = function (b) { const da = BS.config.sistemaTf(b); if (da) UI.avvisa('Timeframe ' + da + ' non accettato da questa strategia: portato a ' + b.tf); b.impVer = (b.impVer || 0) + 1; UI.V.salvatoT[b.id] = Date.now(); BS.app.salva(); UI.avvisa('✓ salvato' + (b.acceso ? ' · in uso dal prossimo giro' : ''), true); };
UI.render = function () {
  const A = BS.app; if (!A) return;
  const app = document.getElementById('app'), y = window.scrollY;
  app.classList.add('ar'); app.dataset.ar = UI.V.pag || 'bot';
  app.innerHTML = (UI.V.agg ? '<button class="bs-agg" data-az="aggiorna">⬆ AGGIORNAMENTO ' + h(UI.V.agg.tag) + ' · INSTALLA</button>' : '') + (UI.pagine[UI.V.pag] || UI.pagine.bot)();
  document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('on', b.dataset.v === UI.V.pag));
  UI.statoTop();
  UI.dopo.forEach(f => { try { f(); } catch (e) {} });   // prima rimetto i pezzi (es. 🎨 Aspetto), POI la posizione: così la pagina non salta
  window.scrollTo(0, y);
};
UI.statoTop = function () {
  const A = BS.app, S = A.S, el = document.getElementById('statoTop'), dot = document.getElementById('dotBot'); if (!el) return;
  const accesi = S.bots.filter(b => b.acceso).length, err = A.ctx.erroriRete().length, m = S.mercato;
  const lt = document.getElementById('ledTop'), vt = document.getElementById('verTop');   // LED del titolo: pulsa quando il bot lavora
  if (lt) lt.className = 'bs-hl ' + (!accesi ? 'off' : err ? 'h2' : '');
  if (vt) vt.textContent = 'v' + ((UI.V.nativoInfo && UI.V.nativoInfo.versione) || BS.VERSIONE);   // nell'APK: il numero vero (es. 2.3.12)
  const bell = document.getElementById('bell'), bn = document.getElementById('bellN');
  if (bell) { bell.classList.toggle('err', err > 0); if (bn) bn.textContent = err || ''; }
  el.innerHTML = (S.ultimoGiro ? 'controllo ' + u.ora(S.ultimoGiro) : '') +
    (u.num(m.btc24h) ? '<br>₿ <span class="' + (m.pausa ? 'yel' : m.btc24h >= 0 ? 'up' : 'dn') + '">' + u.pct(m.btc24h) + '</span> 24h' + (m.pausa ? ' · PAUSA' : '') : '');
  if (dot) dot.className = 'bs-dot' + (err ? ' err' : accesi ? ' run' : '');
};
// ridisegna dopo un giro del motore, ma non mentre si scrive in un campo o c'è una finestra aperta
UI.aggiorna = function () {
  const a = document.activeElement;
  // in Impostazioni non ci sono prezzi da aggiornare: la pagina cambia solo quando tocchi tu (niente salti mentre regoli)
  if ((a && /INPUT|SELECT|TEXTAREA/.test(a.tagName)) || !document.getElementById('velo').classList.contains('bs-nascosto') || UI.tocco || UI.V.pag === 'impostazioni') { UI.statoTop(); return; }
  UI.render();
};

// ---------- eventi (un solo ascoltatore per tipo) ----------
UI.azioni = {
  pagina: el => { UI.V.pag = el.dataset.v; UI.salvaUI(); UI.render(); window.scrollTo(0, 0); },
  sez: el => { const id = el.dataset.id, s = el.parentElement; UI.V.aperte[id] = !s.classList.contains('bs-aperta'); UI.salvaUI(); UI.render(); },
  aiuto: el => UI.info('Spiegazione', el.dataset.testo),
  aggiorna: async () => {
    const G = UI.V.agg; if (!G) return;
    if (!await UI.chiedi({titolo: 'Aggiornare AITOL?', testo: 'Si apre lo scaricamento di ' + G.tag + ' da GitHub: quando è finito tocca il file scaricato e poi «Installa».\n\nBot, impostazioni e wallet restano: Android accetta l\'aggiornamento solo se è firmato con la stessa chiave di AITOL.\n\nSe hai posizioni REALI aperte, durante l\'installazione (pochi secondi) il bot è fermo.', ok: 'AGGIORNA'})) return;
    UI.avvisa('⬇ apro lo scaricamento di ' + G.tag + '…', true);
    try { await BS.nativo.installaAggiornamento(G.url); } catch (e) { UI.avvisa(e.message); }
  },
  controllaAgg: () => BS.app.controllaAggiornamento(true),
  campanella: () => {   // stato attuale di ogni fonte: non una lista di messaggi ripetuti
    const R = BS.app.ctx.statoRete(), K = Object.keys(R).sort((a, b) => (R[a].ok === false ? 0 : 1) - (R[b].ok === false ? 0 : 1)), f = t => t ? u.ora(t) : '—';
    UI.info('🔔 Stato delle fonti', K.length ? K.map(k => { const r = R[k]; return (r.ok === false ? '🔴 ' : '🟢 ') + k + (r.ok === false ? '\n   ' + r.msg + '\n   da ' + f(r.da) + ' · ultimo successo ' + f(r.tOk) : '\n   ok · ultimo successo ' + f(r.tOk)); }).join('\n\n') +
      '\n\nSe una fonte resta rossa: Binance → il bot riprova da solo (se ti blocca per troppe richieste lo dice qui); GeckoTerminal → solo le crypto solo-Solana restano senza grafico; Jupiter → niente prezzi DEX, elenchi e acquisti in reale.' : 'Nessuna fonte ancora interrogata.');
  },
  ck: el => { if (UI.scrivi(el.dataset.bind, !el.classList.contains('on'))) UI.render(); },
  seg: el => { const raw = el.dataset.v, v = /^-?\d+(\.\d+)?$/.test(raw) ? Number(raw) : raw; if (UI.scrivi(el.dataset.bind, v)) UI.render(); }
};
UI.avviaEventi = function () {
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-az]'); if (!el) return;
    const f = UI.azioni[el.dataset.az]; if (f) { e.preventDefault(); e.stopPropagation(); Promise.resolve(f(el, e)).catch(x => UI.avvisa('Errore: ' + (x && x.message || x))); }
  });
  document.addEventListener('change', e => {
    const el = e.target; if (el.dataset && el.dataset.prk != null && UI.profiloCambia) { UI.profiloCambia(el); return; }
    if (!el.dataset || !el.dataset.bind) return;
    const r = leggiValore(el); if (r.err) { UI.avvisa(r.err); UI.render(); return; }
    UI.scrivi(el.dataset.bind, r.v); UI.render();
  });
  document.addEventListener('input', e => { const el = e.target; if (el.dataset && el.dataset.prk != null && UI.profiloInput) { UI.profiloInput(el); return; } if (el.dataset && el.dataset.cerca != null && UI.azioni.cerca) UI.azioni.cerca(el); });
};
})(globalThis.BS = globalThis.BS || {});
