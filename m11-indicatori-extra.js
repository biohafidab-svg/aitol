/* m11-indicatori-extra.js — serie in più per le strategie a regole (JSON): media 200, bande di Bollinger, ADX.
   Ripresi dal Lab di aioiii (lab.js: SMA, estendi, adxSerie). Tutte CAUSALI: il valore all'indice i usa solo candele fino a i. */
(function (BS) {
'use strict';
const SMA = (v, p) => { const o = new Array(v.length).fill(NaN); let t = 0; for (let i = 0; i < v.length; i++) { t += v[i]; if (i >= p) t -= v[i - p]; if (i >= p - 1) o[i] = t / p; } return o; };
function adxSerie(hi, lo, cl, p) {
  p = p || 14; const n = cl.length, o = new Array(n).fill(NaN); if (n < 2 * p + 2) return o;
  const tr = [0], pd = [0], md = [0];
  for (let i = 1; i < n; i++) { const up = hi[i] - hi[i - 1], dn = lo[i - 1] - lo[i]; tr.push(Math.max(hi[i] - lo[i], Math.abs(hi[i] - cl[i - 1]), Math.abs(lo[i] - cl[i - 1]))); pd.push(up > dn && up > 0 ? up : 0); md.push(dn > up && dn > 0 ? dn : 0); }
  let st = 0, sp = 0, sm = 0; for (let i = 1; i <= p; i++) { st += tr[i]; sp += pd[i]; sm += md[i]; }
  const dx = new Array(n).fill(NaN);
  for (let i = p; i < n; i++) {
    if (i > p) { st = st - st / p + tr[i]; sp = sp - sp / p + pd[i]; sm = sm - sm / p + md[i]; }
    const pi = st ? 100 * sp / st : 0, mi = st ? 100 * sm / st : 0; dx[i] = pi + mi ? 100 * Math.abs(pi - mi) / (pi + mi) : 0;
  }
  let a = 0; for (let i = p; i < 2 * p; i++) a += dx[i]; a /= p; o[2 * p - 1] = a;
  for (let i = 2 * p; i < n; i++) { a = (a * (p - 1) + dx[i]) / p; o[i] = a; }
  return o;
}
// aggiunge le serie una sola volta per analisi (le viste condividono gli stessi array)
function estendi(A) {
  if (!A || A.bbm) return A;
  const cl = A.cl, n = cl.length, m = SMA(cl, 20), sd = new Array(n).fill(NaN);
  for (let i = 19; i < n; i++) { let q = 0; for (let k = i - 19; k <= i; k++) q += (cl[k] - m[i]) * (cl[k] - m[i]); sd[i] = Math.sqrt(q / 20); }
  A.bbm = m; A.bbs = sd; A.e200 = BS.ind.ema(cl, 200); A.adx = adxSerie(A.hi, A.lo, cl, 14);
  A.bw = cl.map((x, i) => m[i] > 0 && isFinite(sd[i]) ? 4 * sd[i] / m[i] * 100 : NaN);
  return A;
}
Object.assign(BS.ind, {SMA, adxSerie, estendi});
})(globalThis.BS = globalThis.BS || {});
