/* m54-qr.js — codice QR (byte, correzione M, versioni 1-10) per l'indirizzo di deposito. Nessuna libreria esterna.
   Verificato con un lettore QR indipendente (OpenCV) durante lo sviluppo. */
(function (BS) {
'use strict';
const EXP = new Array(512), LOG = new Array(256);
(() => { let x = 1; for (let i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 0x100) x ^= 0x11d; } for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255]; })();
const mul = (a, b) => a && b ? EXP[LOG[a] + LOG[b]] : 0;
function rs(data, n) {   // codici di correzione Reed-Solomon
  let g = [1]; for (let i = 0; i < n; i++) { const ng = new Array(g.length + 1).fill(0); g.forEach((c, j) => { ng[j] ^= c; ng[j + 1] ^= mul(c, EXP[i]); }); g = ng; }
  const r = new Array(n).fill(0);
  data.forEach(d => { const f = d ^ r[0]; r.shift(); r.push(0); g.slice(1).forEach((c, j) => { r[j] ^= mul(c, f); }); });
  return r;
}
// livello M: [codici di correzione per blocco, [[numero blocchi, dati per blocco], …]]
const TAB = {1: [10, [[1, 16]]], 2: [16, [[1, 28]]], 3: [26, [[1, 44]]], 4: [18, [[2, 32]]], 5: [24, [[2, 43]]], 6: [16, [[4, 27]]], 7: [18, [[4, 31]]], 8: [22, [[2, 38], [2, 39]]], 9: [22, [[3, 36], [2, 37]]], 10: [26, [[4, 43], [1, 44]]]};
const ALL = {2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30], 6: [6, 34], 7: [6, 22, 38], 8: [6, 24, 42], 9: [6, 26, 46], 10: [6, 28, 50]};
function bch(v, poly, bits) { let x = v << (bits - 1); const deg = Math.floor(Math.log2(poly)); for (let i = Math.floor(Math.log2(x)); i >= deg; i--) if (x & (1 << i)) x ^= poly << (i - deg); return (v << (bits - 1)) | x; }
function codifica(testo) {
  const byt = Array.from(new TextEncoder().encode(testo));
  let ver = 1; for (; ver <= 10; ver++) { const cap = TAB[ver][1].reduce((a, [n, d]) => a + n * d, 0); if (4 + 8 + byt.length * 8 <= cap * 8) break; }
  if (ver > 10) throw new Error('testo troppo lungo per il QR');
  const [ecn, gruppi] = TAB[ver], cap = gruppi.reduce((a, [n, d]) => a + n * d, 0), bits = [];
  const put = (v, n) => { for (let i = n - 1; i >= 0; i--) bits.push((v >> i) & 1); };
  put(4, 4); put(byt.length, 8); byt.forEach(b => put(b, 8)); for (let i = 0; i < 4 && bits.length < cap * 8; i++) bits.push(0); while (bits.length % 8) bits.push(0);
  const dati = []; for (let i = 0; i < bits.length; i += 8) dati.push(parseInt(bits.slice(i, i + 8).join(''), 2)); for (let p = 0; dati.length < cap; p++) dati.push(p % 2 ? 0x11 : 0xec);
  const blocchi = []; let o = 0; gruppi.forEach(([n, d]) => { for (let i = 0; i < n; i++) { const b = dati.slice(o, o + d); o += d; blocchi.push({d: b, e: rs(b, ecn)}); } });
  const fin = [], maxD = Math.max(...blocchi.map(b => b.d.length));
  for (let i = 0; i < maxD; i++) blocchi.forEach(b => { if (i < b.d.length) fin.push(b.d[i]); });
  for (let i = 0; i < ecn; i++) blocchi.forEach(b => fin.push(b.e[i]));
  const N = 17 + 4 * ver, M = Array.from({length: N}, () => new Array(N).fill(null)), F = Array.from({length: N}, () => new Array(N).fill(false));
  const set = (r, c, v) => { M[r][c] = v; F[r][c] = true; };
  const finder = (r, c) => { for (let i = -1; i <= 7; i++) for (let j = -1; j <= 7; j++) { const y = r + i, x = c + j; if (y < 0 || x < 0 || y >= N || x >= N) continue; const d = Math.max(Math.abs(i - 3), Math.abs(j - 3)); set(y, x, d !== 2 && d !== 4); } };
  finder(0, 0); finder(0, N - 7); finder(N - 7, 0);
  for (let i = 8; i < N - 8; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  (ALL[ver] || []).forEach(r => (ALL[ver] || []).forEach(c => { if (F[r][c]) return; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) set(r + i, c + j, Math.max(Math.abs(i), Math.abs(j)) !== 1); }));
  for (let i = 0; i < 9; i++) { if (!F[8][i]) set(8, i, false); if (!F[i][8]) set(i, 8, false); }
  for (let i = 0; i < 8; i++) { set(8, N - 1 - i, false); set(N - 1 - i, 8, false); }
  set(N - 8, 8, true);   // modulo scuro fisso
  if (ver >= 7) { const vb = bch(ver, 0x1f25, 13); for (let i = 0; i < 18; i++) { const b = !!((vb >> i) & 1); set(N - 11 + i % 3, Math.floor(i / 3), b); set(Math.floor(i / 3), N - 11 + i % 3, b); } }
  const fb = []; fin.forEach(b => { for (let i = 7; i >= 0; i--) fb.push((b >> i) & 1); });
  let k = 0;
  for (let c = N - 1; c > 0; c -= 2) { if (c === 6) c--; for (let t = 0; t < N; t++) { const up = ((N - 1 - c) >> 1) % 2 === 0, r = up ? N - 1 - t : t; for (let d = 0; d < 2; d++) { const x = c - d; if (!F[r][x]) M[r][x] = k < fb.length ? !!fb[k++] : false; } } }
  const MASK = [(r, c) => (r + c) % 2 === 0, r => r % 2 === 0, (r, c) => c % 3 === 0, (r, c) => (r + c) % 3 === 0, (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0, (r, c) => (r * c) % 2 + (r * c) % 3 === 0, (r, c) => ((r * c) % 2 + (r * c) % 3) % 2 === 0, (r, c) => ((r + c) % 2 + (r * c) % 3) % 2 === 0];
  const conFormato = (A, m) => {   // posizione dei 15 bit di formato (come lo standard / Nayuki)
    const fb2 = bch((0 << 3) | m, 0x537, 11) ^ 0x5412, B = A.map(r => r.slice()), g = i => !!((fb2 >> i) & 1);
    for (let i = 0; i <= 5; i++) B[i][8] = g(i);
    B[7][8] = g(6); B[8][8] = g(7); B[8][7] = g(8);
    for (let i = 9; i < 15; i++) B[8][14 - i] = g(i);
    for (let i = 0; i < 8; i++) B[8][N - 1 - i] = g(i);
    for (let i = 8; i < 15; i++) B[N - 15 + i][8] = g(i);
    B[N - 8][8] = true;
    return B;
  };
  const penal = B => { let p = 0; for (let r = 0; r < N; r++) { let run = 1; for (let c = 1; c < N; c++) { if (B[r][c] === B[r][c - 1]) { run++; if (run === 5) p += 3; else if (run > 5) p++; } else run = 1; } }
    for (let c = 0; c < N; c++) { let run = 1; for (let r = 1; r < N; r++) { if (B[r][c] === B[r - 1][c]) { run++; if (run === 5) p += 3; else if (run > 5) p++; } else run = 1; } }
    for (let r = 0; r < N - 1; r++) for (let c = 0; c < N - 1; c++) { const v = B[r][c]; if (v === B[r][c + 1] && v === B[r + 1][c] && v === B[r + 1][c + 1]) p += 3; }
    let scuri = 0; B.forEach(r => r.forEach(v => { if (v) scuri++; })); p += Math.floor(Math.abs(scuri * 100 / (N * N) - 50) / 5) * 10; return p; };
  let best = null;
  for (let m = 0; m < 8; m++) { const B = M.map((r, y) => r.map((v, x) => F[y][x] ? v : (v !== MASK[m](y, x)))), Bf = conFormato(B, m), p = penal(Bf); if (!best || p < best.p) best = {p, B: Bf}; }
  return best.B;
}
function svg(testo, px = 4) {
  const B = codifica(testo), N = B.length, q = 4, L = (N + 2 * q) * px; let d = '';
  B.forEach((r, y) => r.forEach((v, x) => { if (v) d += 'M' + ((x + q) * px) + ' ' + ((y + q) * px) + 'h' + px + 'v' + px + 'h-' + px + 'z'; }));
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + L + ' ' + L + '" width="' + L + '" height="' + L + '" shape-rendering="crispEdges"><rect width="' + L + '" height="' + L + '" fill="#fff"/><path d="' + d + '" fill="#000"/></svg>';
}
BS.qr = {codifica, svg};
})(globalThis.BS = globalThis.BS || {});
