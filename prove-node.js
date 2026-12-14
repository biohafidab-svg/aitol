// prove-node.js — esegue le prove fuori dal telefono (lo usa GitHub Actions a ogni caricamento).
// Carica i moduli del motore (non l'interfaccia) nello stesso ordine della pagina e lancia BS.prove.
'use strict';
const fs = require('fs'), path = require('path');
const file = fs.readdirSync(__dirname).filter(f => /^m\d\d-.+\.js$/.test(f) && !/^m8\d|^m99/.test(f)).sort();
for (const f of file) require(path.join(__dirname, f));
globalThis.BS.prove.esegui(r => console.log((r.ok ? '✓ ' : '✗ ') + r.nome + '\n    ' + r.dettaglio)).then(ris => {
  const ko = ris.filter(r => !r.ok).length;
  console.log('\n' + (ris.length - ko) + '/' + ris.length + ' prove superate');
  process.exit(ko ? 1 : 0);
});
