/* m88-ui-profili.js — 🐾 PROFILO DEL BOT: fila di animali ⇄ 6 manopole (cursori a LED con − e +), disegno dell'animale a LED,
   esagono del profilo, RESOCONTO in parole semplici e ANTEPRIMA sul passato; profili salvati con nome; 🦎 Camaleonte. */
(function (BS) {
'use strict';
const u = BS.u, h = u.esc, UI = BS.ui, P = BS.profili;
const trovaBot = id => BS.app.S.bots.find(b => String(b.id) === String(id));
UI.V.anteprima = UI.V.anteprima || {};

// ---------- disegni a LED (linee semplici, originali) ----------
const DIS = {
  formica: '<ellipse cx="28" cy="55" rx="10" ry="9"/><ellipse cx="50" cy="55" rx="9" ry="7"/><ellipse cx="74" cy="56" rx="15" ry="11"/><path d="M22 47 L12 30 M28 46 L26 28 M45 61 L36 78 M50 62 L50 80 M55 61 L64 78 M46 49 L38 34 M54 49 L62 34"/><circle cx="25" cy="53" r="1.5"/>',
  tartaruga: '<path d="M18 62 Q22 30 50 28 Q78 30 82 62 Z"/><path d="M38 34 L50 44 L62 34 M50 44 L50 62 M32 62 L38 48 L50 44 L62 48 L68 62"/><circle cx="90" cy="58" r="7"/><path d="M24 62 L20 74 M40 62 L38 74 M60 62 L62 74 M76 62 L80 74 M10 60 L18 62"/><circle cx="92" cy="56" r="1.3"/>',
  gufo: '<ellipse cx="50" cy="56" rx="26" ry="32"/><circle cx="39" cy="44" r="9"/><circle cx="61" cy="44" r="9"/><circle cx="39" cy="44" r="3"/><circle cx="61" cy="44" r="3"/><path d="M46 54 L50 61 L54 54 Z M28 28 L32 18 L40 26 M72 28 L68 18 L60 26 M38 76 Q50 84 62 76 M42 88 L42 94 M58 88 L58 94"/>',
  volpe: '<path d="M22 22 L34 46 L50 40 L66 46 L78 22 L62 34 L50 32 L38 34 Z"/><path d="M34 46 Q36 64 50 74 Q64 64 66 46"/><circle cx="42" cy="50" r="2"/><circle cx="58" cy="50" r="2"/><path d="M47 64 L50 68 L53 64"/><path d="M66 74 Q92 70 90 92 Q80 82 64 84"/>',
  lupo: '<path d="M26 18 L34 40 L50 36 L66 40 L74 18 L62 30 L50 28 L38 30 Z"/><path d="M34 40 L30 58 L42 76 L50 86 L58 76 L70 58 L66 40"/><circle cx="41" cy="50" r="2"/><circle cx="59" cy="50" r="2"/><path d="M45 74 L50 79 L55 74 M42 64 L50 70 L58 64"/>',
  aquila: '<path d="M50 36 L8 26 L22 38 L6 44 L26 48 L14 58 L44 54 M50 36 L92 26 L78 38 L94 44 L74 48 L86 58 L56 54"/><path d="M44 54 Q50 76 56 54 M50 70 L44 86 L50 82 L56 86 L50 70"/><circle cx="50" cy="30" r="7"/><path d="M55 30 L62 33 L55 35"/><circle cx="51" cy="29" r="1.3"/>',
  leone: '<circle cx="50" cy="52" r="20"/><path d="M50 18 L56 26 L66 20 L68 31 L80 30 L76 41 L86 46 L77 54 L84 64 L72 66 L72 78 L62 74 L56 86 L50 76 L44 86 L38 74 L28 78 L28 66 L16 64 L23 54 L14 46 L24 41 L20 30 L32 31 L34 20 L44 26 Z"/><circle cx="43" cy="47" r="2"/><circle cx="57" cy="47" r="2"/><path d="M46 57 L50 61 L54 57 M44 64 Q50 68 56 64"/>',
  squalo: '<path d="M8 56 Q36 36 70 46 L92 34 L84 54 L92 72 L70 62 Q36 74 8 56 Z"/><path d="M38 42 L48 20 L56 44 M30 62 L36 72 L42 64"/><path d="M54 50 L54 58 M58 49 L58 59 M62 50 L62 58"/><circle cx="20" cy="52" r="2"/><path d="M12 60 L22 60"/>',
  camaleonte: '<path d="M14 54 Q24 32 52 34 Q76 36 82 54 Q86 70 72 74 Q62 76 62 66 Q62 58 70 60"/><path d="M14 54 Q20 62 34 60 L52 62"/><circle cx="24" cy="46" r="6"/><circle cx="24" cy="46" r="2"/><path d="M34 60 L30 74 L36 76 M58 60 L60 74 L66 76 M40 34 L44 26 L50 33 L56 26 L60 34"/>'
};
const disegno = (id, agi, px) => '<svg class="bs-ani" viewBox="0 0 100 100" width="' + (px || 92) + '" height="' + (px || 92) + '" style="--agi:' + (agi || 0).toFixed(2) + '">' + (DIS[id] || DIS.lupo) + '</svg>';
const agitazione = m => Math.max(0, Math.min(1, (m[0] + (100 - m[5]) + m[3]) / 300));
function esagono(m) {
  const pt = (k, r) => { const a = -Math.PI / 2 + k * Math.PI / 3; return (50 + r * Math.cos(a)).toFixed(1) + ',' + (50 + r * Math.sin(a)).toFixed(1); };
  const griglia = [40, 20].map(r => '<polygon class="g" points="' + [0, 1, 2, 3, 4, 5].map(k => pt(k, r)).join(' ') + '"/>').join('');
  const assi = [0, 1, 2, 3, 4, 5].map(k => '<line class="g" x1="50" y1="50" x2="' + pt(k, 40).split(',')[0] + '" y2="' + pt(k, 40).split(',')[1] + '"/>').join('');
  const et = P.MANOPOLE.map((M, k) => { const [x, y] = pt(k, 47).split(','); return '<text x="' + x + '" y="' + (+y + 3) + '">' + M.ico + '</text>'; }).join('');
  return '<svg class="bs-hex" viewBox="0 0 100 100" width="92" height="92">' + griglia + assi + '<polygon class="v" points="' + m.map((v, k) => pt(k, 4 + 36 * v / 100)).join(' ') + '"/>' + et + '</svg>';
}

// ---------- sezione nel bot ----------
function sezione(b) {
  const id = b.id, pr = b.profilo, cam = pr && pr.tipo === 'camaleonte', m = pr && pr.m ? pr.m : P.ANIMALI.lupo.m, vic = P.vicino(m);
  const aid = cam ? null : pr ? (pr.animale && !vic.ritoccato ? pr.animale : vic.id) : null, ed = pr && !cam && (vic.ritoccato || P.personalizzato(b));
  const fila = '<div class="bs-anirow">' + Object.keys(P.ANIMALI).map(k => '<button class="bs-anib' + (pr && !cam && aid === k ? ' on' : '') + '" data-az="prAnimale" data-bot="' + id + '" data-v="' + k + '" title="' + P.ANIMALI[k].nome + '">' + P.ANIMALI[k].ico + '</button>').join('') +
    '<button class="bs-anib' + (cam ? ' on' : '') + '" data-az="prAnimale" data-bot="' + id + '" data-v="camaleonte" title="Camaleonte">🦎</button>' +
    (pr ? '<button class="bs-anib" data-az="prAnimale" data-bot="' + id + '" data-v="" title="nessun profilo">✕</button>' : '') + '</div>';
  if (!pr) return fila + '<div class="mut" style="font-size:11.5px;margin:4px 0">nessun profilo: tocca un animale o muovi una manopola ' + UI.qm('Il profilo imposta insieme rischio, esigenza dei segnali, protezioni, trailing, pazienza e prudenza in modo coerente. I valori esatti restano visibili e modificabili nelle altre sezioni del bot.') + '</div>' + manopole(b, m);
  if (cam) {
    const ult = b.posizioni.filter(p => p.animale).slice(-1)[0];
    return fila + '<div class="bs-prof"><div class="bs-profl">' + disegno('camaleonte', 0.5) + '</div><div class="bs-profr"><b>🦎 Camaleonte</b> ' + UI.qm('A ogni nuova posizione guarda la crypto e il mercato e sceglie l\'animale adatto; la posizione tiene quel profilo fino alla chiusura. Leone e Squalo non li sceglie mai da solo.') +
      '<div class="bs-res">🐢 discesa forte o BTC in ribasso · 🦊 volatilità molto alta · 🦅 trend forte in salita · 🐺 salita ordinata · 🦉 laterale con volumi bassi · 🐜 laterale' +
      (ult ? '<br>ultima scelta: ' + P.ANIMALI[ult.animale].ico + ' ' + P.ANIMALI[ult.animale].nome + ' su ' + h(ult.nome) : '<br>nessuna posizione ancora') +
      '<br><span class="mut">Anteprima non disponibile per il Camaleonte: confrontalo con gli animali fissi guardando i risultati dei bot.</span></div></div></div>';
  }
  const R = P.resoconto(m, aid), A = R.animale, ap = UI.V.anteprima[id];
  return fila +
    '<div class="bs-prof"><div class="bs-profl">' + disegno(aid, agitazione(m)) + esagono(m) + '</div><div class="bs-profr">' +
    '<b>' + A.ico + ' ' + A.nome + (ed ? ' ✎' : '') + '</b>' + (ed ? ' <span class="mut" style="font-size:11px">personalizzato</span>' : '') +
    '<div class="bs-res">' + R.frasi.map(h).join('<br>') + '<br><b>Adatto a:</b> ' + h(R.adatto) + '<br><b>Rischio:</b> ' + h(R.rischio) + '</div>' +
    '<div class="bs-res" style="margin-top:4px">' + (ap ? (ap.stato === 'calcolo' ? '⏳ anteprima sul passato in corso…' : h(ap.testo)) : '') + '</div></div></div>' +
    manopole(b, m) + salvati(b);
}
function manopole(b, m) {
  return '<div class="bs-knobs">' + P.MANOPOLE.map((M, i) => '<div class="bs-knob"><span class="bs-kn">' + M.ico + ' ' + M.nome + UI.qm(M.aiuto) + '</span>' +
    '<button data-az="prPasso" data-bot="' + b.id + '" data-i="' + i + '" data-d="-5">−</button><input type="range" min="0" max="100" step="1" value="' + m[i] + '" data-prk="' + i + '" data-bot="' + b.id + '" style="--v:' + m[i] + '%">' +
    '<button data-az="prPasso" data-bot="' + b.id + '" data-i="' + i + '" data-d="5">+</button><b class="bs-kv" id="kv' + b.id + '_' + i + '">' + m[i] + '</b></div>').join('') + '</div>';
}
function salvati(b) {
  const L = BS.app.S.impostazioni.profili || [];
  return '<div class="bs-riga" style="margin-top:6px;gap:6px;flex-wrap:wrap"><input class="bs-in" id="prn' + b.id + '" placeholder="nome del profilo" style="flex:1;min-width:120px">' +
    '<button class="bs-q" data-az="prSalva" data-bot="' + b.id + '">💾 SALVA</button></div>' +
    (L.length ? '<div class="bs-chips" style="margin-top:4px">' + L.map((p, i) => '<span data-az="prUsa" data-bot="' + b.id + '" data-i="' + i + '">' + (p.cam ? '🦎' : P.ANIMALI[P.vicino(p.m).id].ico) + ' ' + h(p.nome) +
      '<b data-az="prTogli" data-i="' + i + '">✕</b></span>').join('') + '</div>' : '');
}
UI.profiloSez = b => {
  const pr = b.profilo, des = !pr ? 'nessuno' : pr.tipo === 'camaleonte' ? '🦎 Camaleonte' : (() => { const v = P.vicino(pr.m), a = P.ANIMALI[pr.animale && !v.ritoccato ? pr.animale : v.id]; return a.ico + ' ' + a.nome + (v.ritoccato || P.personalizzato(b) ? ' ✎' : ''); })();
  return UI.sez('bp' + b.id, '🐾 Profilo', des, () => sezione(b), true);
};
UI.chipProfilo = b => { const pr = b.profilo; if (!pr) return ''; if (pr.tipo === 'camaleonte') return '<span class="bs-pp">🦎 Camaleonte</span>';
  const v = P.vicino(pr.m), a = P.ANIMALI[pr.animale && !v.ritoccato ? pr.animale : v.id]; return '<span class="bs-pp">' + a.ico + ' ' + a.nome + (v.ritoccato || P.personalizzato(b) ? ' ✎' : '') + '</span>'; };

// ---------- applicare ----------
function applica(b, m, animale) {
  const prova = u.copia(b); P.applica(prova, m, animale);
  const e = BS.config.controllaBot(prova); if (e.length) { UI.avvisa(e[0]); return false; }
  P.applica(b, m, animale); BS.app.salva(); UI.botCambiato(b); anteprima(b); UI.render(); return true;
}
// ANTEPRIMA: stesso profilo provato in pochi secondi sulle candele delle crypto del bot (massimo 6), con le stesse regole del bot
const CACHE = {};
let attesa = 0;
function anteprima(b) {
  clearTimeout(attesa);
  attesa = setTimeout(async () => {
    const S = BS.app.S, id = b.id, st = b.strategia, prima = UI.V.anteprima[id] && UI.V.anteprima[id].ris;
    UI.V.anteprima[id] = {stato: 'calcolo', ris: prima}; UI.aggiorna();
    const v = P.valori(b.profilo.m), o = {strategia: st, param: BS.strategie.parametri(st, S.impostazioni.paramStrategie[st]), ordine: Object.assign({}, b.ordine, {scadenzaOre: v.scadenzaOre}),
      uscite: P.uscite(b.uscite, v), costi: S.impostazioni.costi, rrMin: v.rrMin};
    const L = b.universo.lista.filter(x => !BS.universi.vietato(S, b, x)).slice(0, 6), pnl = []; let giorni = 0, nc = 0;
    for (const x of L) {
      const k = x.sym + '|' + b.tf; let c = CACHE[k] && Date.now() - CACHE[k].t < 10 * 60e3 ? CACHE[k].c : null;
      if (!c) { try { c = await BS.app.fonte.candele(x.sym, b.tf, 1000); CACHE[k] = {c, t: Date.now()}; } catch (e) { c = null; } }
      if (!c || c.length < 100) continue;
      try { const r = BS.prova.provaRapida(c, o); r.trade.forEach(t => pnl.push(t.pnlPct)); nc++; giorni = Math.max(giorni, (c[c.length - 1].t - c[0].t) / 864e5); } catch (e) { /* niente */ }
    }
    const n = pnl.length, vinte = pnl.filter(x => x > 0).length, med = n ? pnl.reduce((a, x) => a + x, 0) / n : 0, peg = n ? Math.min(...pnl) : 0;
    const ris = {n, vp: n ? Math.round(vinte / n * 100) : 0, med, peg};
    const f = x => (x >= 0 ? '+' : '') + x.toFixed(2).replace('.', ',') + '%';
    const testo = !nc ? 'Anteprima non disponibile: nessuna candela scaricabile ora.' : 'Anteprima sul passato (~' + Math.round(giorni) + ' giorni, ' + nc + ' crypto, costi inclusi): ' + n + ' operazioni' +
      (n ? ' · ' + ris.vp + '% vincenti · media ' + f(med) + ' · peggiore ' + f(peg) : '') +
      (prima ? ' · prima: ' + prima.n + ' op, ' + prima.vp + '% vincenti, media ' + f(prima.med) : '') + '. È un test veloce, non una previsione: il giudizio vero lo dà il Lab.';
    UI.V.anteprima[id] = {stato: 'ok', testo, ris}; UI.aggiorna();
  }, 900);
}
UI.profiloInput = el => { const s = document.getElementById('kv' + el.dataset.bot + '_' + el.dataset.prk); if (s) s.textContent = el.value; el.style.setProperty('--v', el.value + '%'); };
UI.profiloCambia = el => { const b = trovaBot(el.dataset.bot); if (!b) return; const m = (b.profilo && b.profilo.m ? b.profilo.m : P.ANIMALI.lupo.m).slice(); m[+el.dataset.prk] = +el.value; applica(b, m, null); };
Object.assign(UI.azioni, {
  prAnimale: el => {
    const b = trovaBot(el.dataset.bot), v = el.dataset.v; if (!b) return;
    if (!v) { P.togli(b); BS.app.salva(); UI.botCambiato(b); UI.render(); return; }
    if (v === 'camaleonte') { P.camaleonte(b); BS.app.salva(); UI.botCambiato(b); UI.render(); return; }
    applica(b, P.ANIMALI[v].m.slice(), v);
  },
  prPasso: el => { const b = trovaBot(el.dataset.bot); if (!b) return; const m = (b.profilo && b.profilo.m ? b.profilo.m : P.ANIMALI.lupo.m).slice(), i = +el.dataset.i;
    m[i] = Math.max(0, Math.min(100, m[i] + (+el.dataset.d))); applica(b, m, null); },
  prSalva: el => {
    const b = trovaBot(el.dataset.bot), inp = document.getElementById('prn' + el.dataset.bot), nome = (inp && inp.value || '').trim().slice(0, 24);
    if (!b || !b.profilo) { UI.avvisa('Scegli prima un animale o muovi una manopola'); return; }
    if (!nome) { UI.avvisa('Scrivi un nome per il profilo'); return; }
    const I = BS.app.S.impostazioni, L = I.profili = I.profili || [], p = {nome, m: b.profilo.m.slice(), cam: b.profilo.tipo === 'camaleonte'};
    const j = L.findIndex(x => x.nome === nome); if (j >= 0) L[j] = p; else L.push(p);
    BS.app.salva(); UI.avvisa('Profilo «' + nome + '» salvato', true); UI.render();
  },
  prUsa: el => { const b = trovaBot(el.dataset.bot), p = (BS.app.S.impostazioni.profili || [])[+el.dataset.i]; if (!b || !p) return;
    if (p.cam) { P.camaleonte(b); BS.app.salva(); UI.botCambiato(b); UI.render(); } else applica(b, p.m.slice(), null); },
  prTogli: el => { const L = BS.app.S.impostazioni.profili || []; L.splice(+el.dataset.i, 1); BS.app.salva(); UI.render(); }
});
BS.uiProfili = {DIS, esagono, disegno};
})(globalThis.BS = globalThis.BS || {});
