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
// 🧠 MOTORE NEL SERVIZIO: gli stessi moduli del motore (m00–m79, niente grafica) + n96 in _site/nodejs/ (Node.js dentro l'APK)
const motore = moduli.filter(f => /^m[0-7]\d-/.test(f)).concat(fs.readdirSync(D).filter(f => /^n\d\d-.+\.js$/.test(f)).sort());
const codMotore = motore.map(f => { const t = fs.readFileSync(path.join(D, f), 'utf8'); try { new vm.Script(t, {filename: f}); } catch (e) { console.error('❌ ' + f + ': ' + e.message); process.exit(1); } return '/* ===== ' + f + ' ===== */\n' + t; }).join('\n');
fs.mkdirSync(path.join(D, '_site', 'nodejs'), {recursive: true});
fs.writeFileSync(path.join(D, '_site', 'nodejs', 'index.js'), "'use strict';\n" + codMotore);
fs.writeFileSync(path.join(D, '_site', 'nodejs', 'package.json'), JSON.stringify({name: 'aitol-motore', version: '1.0.0', main: 'index.js', private: true}, null, 1));
console.log('✅ _site/nodejs/index.js · motore ' + Math.round(codMotore.length / 1024) + ' KB · ' + motore.length + ' moduli');
console.log('✅ _site/index.html · ' + Math.round(html.length / 1024) + ' KB · moduli: ' + moduli.join(', '));
