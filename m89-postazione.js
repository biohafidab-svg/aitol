/* m89-postazione.js — 🖥 MODALITÀ POSTAZIONE: per un telefono dedicato al bot, in carica.
   Schermo sempre acceso ma tutto nero con la luminosità al minimo: con lo schermo acceso Android/Xiaomi non rallenta la pagina,
   quindi i giri lavorano come con l'app in mano. Un piccolo LED verde si sposta ogni minuto (lo schermo non si «segna»). Un tocco per uscire. */
(function (BS) {
'use strict';
const UI = BS.ui;
let el = null, timer = null, wl = null;
function testo() {
  const A = BS.app, S = A && A.S; if (!S) return '';
  const pos = S.bots.reduce((a, b) => a + b.posizioni.length, 0), acc = S.bots.filter(b => b.acceso).length;
  const ug = S.ultimoGiro ? new Date(S.ultimoGiro).toLocaleTimeString('it-IT', {hour: '2-digit', minute: '2-digit'}) : '—';
  return 'giro ' + ug + ' · ' + acc + ' bot · ' + pos + ' pos';
}
function sposta() {
  if (!el) return; const d = el.firstChild, W = innerWidth - 140, H = innerHeight - 40;
  d.style.left = Math.round(10 + Math.random() * Math.max(0, W)) + 'px'; d.style.top = Math.round(10 + Math.random() * Math.max(0, H)) + 'px';
  d.lastChild.textContent = testo();
}
async function entra() {
  if (el) return;
  el = document.createElement('div'); el.id = 'bsPostazione';
  el.innerHTML = '<div class="bs-post"><span class="bs-post-led"></span><span class="bs-post-t"></span></div>';
  el.addEventListener('click', esci); document.body.appendChild(el); sposta(); timer = setInterval(sposta, 60e3);
  try { if (BS.nativo.presente()) await BS.nativo.postazione(true); else if (navigator.wakeLock) wl = await navigator.wakeLock.request('screen'); } catch (e) {}
}
async function esci() {
  if (!el) return; clearInterval(timer); el.remove(); el = null;
  try { if (BS.nativo.presente()) await BS.nativo.postazione(false); else if (wl) { await wl.release(); wl = null; } } catch (e) {}
}
BS.postazione = {entra, esci, attiva: () => !!el};
if (UI && UI.azioni) UI.azioni.postazione = entra;
})(globalThis.BS = globalThis.BS || {});
