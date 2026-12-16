/* m00-base.js — spazio dei nomi BS e piccole funzioni comuni (nessuna dipendenza, gira nel browser e in Node per le prove). */
(function (BS) {
'use strict';
BS.VERSIONE = '2.3.0';
BS.TF = {'5m': 300e3, '15m': 900e3, '30m': 1800e3, '1h': 3600e3, '2h': 7200e3, '4h': 14400e3, '1d': 86400e3};
BS.TF_ELENCO = Object.keys(BS.TF);

const u = BS.u = {};
u.num = v => typeof v === 'number' && isFinite(v);
u.lim = (x, a, b) => Math.min(b, Math.max(a, x));
u.r6 = x => Math.round(x * 1e6) / 1e6;
u.copia = o => JSON.parse(JSON.stringify(o));
// testo sicuro per innerHTML: ogni dato che viene da fuori (nomi, simboli, messaggi) passa da qui
u.esc = x => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
// numeri all'italiana, con cifre adatte al prezzo
u.prezzo = p => {
  if (!u.num(p)) return '—';
  const a = Math.abs(p), d = a >= 1000 ? 1 : a >= 10 ? 2 : a >= 1 ? 3 : a >= 0.01 ? 4 : 8;
  return p.toLocaleString('it-IT', {minimumFractionDigits: Math.min(d, 2), maximumFractionDigits: d});
};
u.usd = (x, segno) => u.num(x) ? (segno && x > 0 ? '+' : '') + x.toLocaleString('it-IT', {minimumFractionDigits: 2, maximumFractionDigits: 2}) + ' $' : '—';
u.pct = (x, segno = true) => u.num(x) ? (segno && x > 0 ? '+' : '') + x.toLocaleString('it-IT', {minimumFractionDigits: 1, maximumFractionDigits: 2}) + '%' : '—';
u.ora = t => { const d = new Date(t); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
u.dataOra = t => { const d = new Date(t); return d.toLocaleDateString('it-IT', {day: '2-digit', month: '2-digit'}) + ' ' + u.ora(t); };
// simbolo -> nome breve: SOLUSDT -> SOL; per le crypto solo-DEX ('sol:<mint>') il nome viene dal registro BS.nomi
BS.nomi = BS.nomi || {};
u.nome = sym => { const s = String(sym || ''); if (s.startsWith('sol:')) return BS.nomi[s] || (s.slice(4, 8) + '…'); return s.replace(/USDT$/, ''); };
u.corto = m => m ? String(m).slice(0, 4) + '…' + String(m).slice(-4) : '';
// base58 (alfabeto Bitcoin/Solana), senza dipendenze
const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
u.b58enc = bytes => { const b = Array.from(bytes); let n = 0n; for (const x of b) n = n * 256n + BigInt(x); let s = ''; while (n > 0n) { s = B58[Number(n % 58n)] + s; n /= 58n; } for (const x of b) { if (x === 0) s = '1' + s; else break; } return s; };
u.b58dec = str => { let n = 0n; for (const ch of String(str)) { const i = B58.indexOf(ch); if (i < 0) throw new Error('base58 non valido'); n = n * 58n + BigInt(i); } const out = []; while (n > 0n) { out.unshift(Number(n % 256n)); n /= 256n; } for (const ch of String(str)) { if (ch === '1') out.unshift(0); else break; } return new Uint8Array(out); };
u.MINT_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
u.b64dec = s => (typeof atob === 'function' ? Uint8Array.from(atob(s), c => c.charCodeAt(0)) : new Uint8Array(Buffer.from(s, 'base64')));
u.b64enc = b => { if (typeof btoa !== 'function') return Buffer.from(b).toString('base64'); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); };
u.hex = b => Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
// ATTESE che non si bloccano in sottofondo: con l'app dietro, Android/Chromium rallenta i timer della pagina fino a 1 al minuto
// (un giro con molte piccole attese durava decine di minuti). Il servizio Android chiama u.sveglia() ogni secondo e
// risolve le attese già scadute; con l'app davanti funzionano i timer normali.
const DORMIENTI = new Set();
u.dorme = ms => new Promise(r => { const d = {fine: Date.now() + ms, r}; DORMIENTI.add(d); d.id = setTimeout(() => { DORMIENTI.delete(d); r(); }, ms); });
u.sveglia = () => { const t = Date.now(); DORMIENTI.forEach(d => { if (d.fine <= t) { DORMIENTI.delete(d); clearTimeout(d.id); d.r(); } }); };
// tempo massimo per una richiesta di rete, che funziona anche in sottofondo (AbortSignal.timeout usa i timer rallentati)
// e che si interrompe subito se il giro in corso viene fermato perché bloccato (u.giro.c = controllo del giro attuale)
u.giro = {c: null};
u.segnale = ms => { const c = new AbortController(); u.dorme(ms).then(() => c.abort(new Error('nessuna risposta in ' + Math.round(ms / 1000) + ' s')));
  const g = u.giro.c; if (g) { if (g.signal.aborted) c.abort(new Error('giro interrotto')); else g.signal.addEventListener('abort', () => c.abort(new Error('giro interrotto')), {once: true}); }
  return c.signal; };
// generatore casuale ripetibile (per le prove)
u.rng = seed => { let s = seed % 2147483647 || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
})(globalThis.BS = globalThis.BS || {});
