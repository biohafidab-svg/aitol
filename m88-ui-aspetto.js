/* m88-ui-aspetto.js — 🎨 ASPETTO (Impostazioni): colori dei segnali e dei LED, dimensione dei LED, alone, bordi, angoli,
   dimensione del testo, animazioni. Cambia solo la grafica: il motore non lo vede. Salvato nello stato (va anche nel backup). */
(function (BS) {
'use strict';
const u = BS.u, h = u.esc, UI = BS.ui;
const BASE = {ok: '#19ff8c', bad: '#ff4d5e', warn: '#ffc531', acc: '#19e6ff', real: '#2fa8ff', txt: '#d3f5e3', bg: '#030a07', line: '#124632',
  led: 7, alone: 'normale', bordi: true, angoli: 10, testo: 100, animazioni: true};
const COLORI = [['ok', 'positivo / LED acceso'], ['bad', 'negativo / errore'], ['warn', 'attenzione'], ['acc', 'aiuto (?) e dettagli'], ['real', 'soldi veri'], ['txt', 'testo'], ['bg', 'sfondo'], ['line', 'bordi']];
const TEMI = {hud: ['HUD verde', {}], ambra: ['Ambra', {ok: '#ffb000', acc: '#ffd966', line: '#4a3510', txt: '#ffe9c2', bg: '#0a0703'}], ghiaccio: ['Ghiaccio', {ok: '#6fe3ff', acc: '#b4f0ff', line: '#12404a', txt: '#dff7ff', bg: '#02080a'}], sobrio: ['Sobrio', {alone: 'spento', animazioni: false, ok: '#3fb950', acc: '#58a6ff', line: '#30363d', txt: '#e6edf3', bg: '#0d1117'}]};
const ottieni = () => Object.assign({}, BASE, (BS.app && BS.app.S.impostazioni.aspetto) || {});
const hexOk = v => /^#[0-9a-f]{6}$/i.test(v);

function applica() {
  const a = ottieni(); let el = document.getElementById('bsAspetto');
  if (!el) { el = document.createElement('style'); el.id = 'bsAspetto'; document.head.appendChild(el); }
  const v = COLORI.map(([k]) => hexOk(a[k]) ? '--' + k + ':' + a[k] + ';' : '').join('') + (hexOk(a.ok) ? '--okv:' + a.ok + ';' : '') + (hexOk(a.bad) ? '--badv:' + a.bad + ';' : '') + (hexOk(a.warn) ? '--warnv:' + a.warn + ';' : '');
  const led = u.lim(+a.led || 7, 4, 14), r = u.lim(+a.angoli || 0, 0, 18), t = u.lim(+a.testo || 100, 85, 125);
  let css = ':root{' + v + '}' +
    '.bs-rad .bs-led,.bs-hl,.bs-dot{width:' + led + 'px!important;height:' + led + 'px!important}' +
    '.bs-b,.bs-card,.bs-hud,.bs-q,.bs-hb,.bs-inp,.bs-dlg,.bs-rad,.bs-gialla,.bs-blu,.bs-liv,.bs-sugg{border-radius:' + r + 'px!important}' +
    'body{zoom:' + (t / 100) + '}';
  if (!a.bordi) css += '.bs-b,.bs-card,.bs-hud{border-color:transparent!important}';
  if (a.alone === 'spento') css += '*{text-shadow:none!important;box-shadow:none!important}';
  if (a.alone === 'forte') css += '.bs-rad .bs-led,.bs-hl,.bs-dot,.up,.dn{filter:drop-shadow(0 0 4px currentColor) drop-shadow(0 0 8px currentColor)}.bs-hud b{text-shadow:0 0 12px currentColor!important}';
  if (!a.animazioni) css += '*,*::before,*::after{animation:none!important;transition:none!important}';
  el.textContent = css;
}
UI.applicaAspetto = applica;

UI.aspettoSezione = function () {
  const a = ottieni();
  return UI.et('TEMA') + '<div class="bs-seg">' + Object.keys(TEMI).map(k => '<button data-az="aspTema" data-v="' + k + '">' + TEMI[k][0] + '</button>').join('') + '</div>' +
    UI.et('COLORI', 'Ogni colore ha un significato e resta lo stesso in tutta l\'app.') +
    '<div class="bs-colori">' + COLORI.map(([k, et]) => '<label class="bs-col"><input type="color" data-asp="' + k + '" value="' + h(hexOk(a[k]) ? a[k] : BASE[k]) + '"><span>' + h(et) + '</span></label>').join('') + '</div>' +
    UI.et('LED E ALONE') + '<div class="bs-seg">' + [[5, 'piccoli'], [7, 'normali'], [10, 'grandi']].map(([n, e]) => '<button data-az="aspSet" data-k="led" data-v="' + n + '"' + (+a.led === n ? ' class="on"' : '') + '>' + e + '</button>').join('') + '</div>' +
    '<div class="bs-seg">' + ['spento', 'normale', 'forte'].map(e => '<button data-az="aspSet" data-k="alone" data-v="' + e + '"' + (a.alone === e ? ' class="on"' : '') + '>alone ' + e + '</button>').join('') + '</div>' +
    UI.et('FORME') + '<div class="bs-seg">' + [[0, 'angoli vivi'], [6, 'poco tondi'], [10, 'tondi'], [16, 'molto tondi']].map(([n, e]) => '<button data-az="aspSet" data-k="angoli" data-v="' + n + '"' + (+a.angoli === n ? ' class="on"' : '') + '>' + e + '</button>').join('') + '</div>' +
    '<div class="bs-seg">' + [[90, 'testo piccolo'], [100, 'normale'], [112, 'grande']].map(([n, e]) => '<button data-az="aspSet" data-k="testo" data-v="' + n + '"' + (+a.testo === n ? ' class="on"' : '') + '>' + e + '</button>').join('') + '</div>' +
    UI.ck('bordi dei riquadri', 'v:aspBordi', a.bordi, 'Spenti = più spazio visivo, riquadri distinti solo dallo sfondo.', 'aspBordi') +
    UI.ck('animazioni (LED che pulsano)', 'v:aspAnim', a.animazioni, 'Spente = meno distrazioni e un po\' meno batteria.', 'aspAnim') +
    '<button class="bs-q bs-larga" style="margin-top:6px" data-az="aspBase">↺ TORNA ALL\'ASPETTO DI BASE</button>';
};
function cambia(o) { const A = BS.app; A.S.impostazioni.aspetto = Object.assign(ottieni(), o); applica(); A.salva(); UI.render(); }
Object.assign(UI.azioni, {
  aspTema: el => cambia(Object.assign({}, BASE, TEMI[el.dataset.v][1])),
  aspSet: el => { const k = el.dataset.k, v = el.dataset.v; cambia({[k]: isNaN(+v) ? v : +v}); },
  aspBordi: () => cambia({bordi: !ottieni().bordi}),
  aspAnim: () => cambia({animazioni: !ottieni().animazioni}),
  aspBase: () => cambia(Object.assign({}, BASE))
});
// i selettori di colore: cambio dal vivo, salvataggio al rilascio
document.addEventListener('input', e => { const k = e.target && e.target.dataset && e.target.dataset.asp; if (!k || !hexOk(e.target.value)) return; BS.app.S.impostazioni.aspetto = Object.assign(ottieni(), {[k]: e.target.value}); applica(); });
document.addEventListener('change', e => { if (e.target && e.target.dataset && e.target.dataset.asp) BS.app.salva(); });
BS.aspetto = {BASE, TEMI, applica};
})(globalThis.BS = globalThis.BS || {});
