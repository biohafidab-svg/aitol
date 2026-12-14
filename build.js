// build.js — unisce i file in UNA pagina: _site/index.html (la usa GitHub Actions; nessuna dipendenza).
// Ordine dei moduli = ordine alfabetico dei nomi (m00, m10, … m99). Controlla la sintassi di ogni file prima di unirlo.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const D = __dirname, errori = [];
const pagina = fs.readFileSync(path.join(D, 'pagina.html'), 'utf8');
const stile = fs.readFileSync(path.join(D, 'stile.css'), 'utf8');
const moduli = fs.readdirSync(D).filter(f => /^m\d\d-.+\.js$/.test(f)).sort();
const pezzi = moduli.map(f => {
  const t = fs.readFileSync(path.join(D, f), 'utf8');
  try { new vm.Script(t, {filename: f}); } catch (e) { errori.push(f + ': ' + e.message); }
  if (/<\/script/i.test(t)) errori.push(f + ': contiene "</script" (romperebbe la pagina)');
  return '/* ===== ' + f + ' ===== */\n' + t;
});
if (!pagina.includes('/*@@STILE@@*/') || !pagina.includes('/*@@CODICE@@*/')) errori.push('pagina.html: segnaposto mancanti');
if (errori.length) { console.error('❌ Build fermata:\n - ' + errori.join('\n - ')); process.exit(1); }
const html = pagina.replace('/*@@STILE@@*/', () => stile).replace('/*@@CODICE@@*/', () => pezzi.join('\n'));
fs.mkdirSync(path.join(D, '_site'), {recursive: true});
fs.writeFileSync(path.join(D, '_site', 'index.html'), html);
console.log('✅ _site/index.html · ' + Math.round(html.length / 1024) + ' KB · moduli: ' + moduli.join(', '));
