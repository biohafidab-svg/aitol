/* m53-wallet.js — WALLET DEDICATO AL BOT. La chiave privata resta SOLO su questo telefono, cifrata con la tua password:
   PBKDF2-SHA256 (600.000 giri) → AES-GCM 256. In memoria solo mentre il wallet è sbloccato, come chiave NON esportabile.
   Mai nei log, mai nei backup dello stato, mai inviata in rete. Formato della chiave: 64 byte in base58, lo stesso di Phantom/Solflare
   («esporta chiave privata»), quindi il backup si può importare in Phantom. Firma Ed25519 con WebCrypto (nessuna libreria esterna). */
(function (BS) {
'use strict';
const u = BS.u, CH = 'botsemplice.wallet', PKCS8 = new Uint8Array([0x30, 0x2e, 0x02, 0x01, 0x00, 0x30, 0x05, 0x06, 0x03, 0x2b, 0x65, 0x70, 0x04, 0x22, 0x04, 0x20]);
const sub = () => { if (!globalThis.crypto || !crypto.subtle) throw new Error('questo browser non ha la crittografia necessaria'); return crypto.subtle; };
const b64url = s => u.b64dec(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
const conc = (a, b) => { const o = new Uint8Array(a.length + b.length); o.set(a); o.set(b, a.length); return o; };

async function daSeme(seed, estraibile) {
  const k = await sub().importKey('pkcs8', conc(PKCS8, seed), {name: 'Ed25519'}, true, ['sign']);
  const pub = b64url((await sub().exportKey('jwk', k)).x);
  return {pub, chiave: estraibile ? k : await sub().importKey('pkcs8', conc(PKCS8, seed), {name: 'Ed25519'}, false, ['sign'])};
}
// nuovo wallet: 64 byte = seme (32) + pubblica (32)
async function crea() {
  let kp; try { kp = await sub().generateKey({name: 'Ed25519'}, true, ['sign', 'verify']); } catch (e) { throw new Error('il browser non supporta Ed25519 (serve Chrome recente)'); }
  const p8 = new Uint8Array(await sub().exportKey('pkcs8', kp.privateKey)), seed = p8.slice(p8.length - 32), pub = new Uint8Array(await sub().exportKey('raw', kp.publicKey));
  return conc(seed, pub);
}
// importa: base58 (64 byte) oppure array JSON [n,…] come i file di Solana. Controlla che la parte pubblica corrisponda al seme.
async function leggi(testo) {
  const t = String(testo || '').trim(); let b;
  if (t.startsWith('[')) { let a; try { a = JSON.parse(t); } catch (e) { throw new Error('array non valido'); } if (!Array.isArray(a) || a.some(x => !Number.isInteger(x) || x < 0 || x > 255)) throw new Error('array di byte non valido'); b = new Uint8Array(a); }
  else { try { b = u.b58dec(t); } catch (e) { throw new Error('chiave non valida (base58)'); } }
  if (b.length !== 64) throw new Error('servono 64 byte (chiave privata completa), trovati ' + b.length + '. Le 12/24 parole non sono supportate: esporta la chiave privata da Phantom.');
  const {pub} = await daSeme(b.slice(0, 32), false);
  if (u.hex(pub) !== u.hex(b.slice(32))) throw new Error('chiave incoerente: la parte pubblica non corrisponde');
  return b;
}
async function chiaveDaPassword(pw, salt, giri) {
  const base = await sub().importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey']);
  return sub().deriveKey({name: 'PBKDF2', salt, iterations: giri, hash: 'SHA-256'}, base, {name: 'AES-GCM', length: 256}, false, ['encrypt', 'decrypt']);
}
async function cifra(seg64, password, giri = 600000) {
  if (String(password).length < 8) throw new Error('password troppo corta (almeno 8 caratteri)');
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12)), k = await chiaveDaPassword(password, salt, giri);
  const ct = new Uint8Array(await sub().encrypt({name: 'AES-GCM', iv}, k, seg64));
  return {v: 1, pub: u.b58enc(seg64.slice(32)), salt: u.b64enc(salt), iv: u.b64enc(iv), ct: u.b64enc(ct), giri};
}
async function decifra(bloc, password) {
  const k = await chiaveDaPassword(password, u.b64dec(bloc.salt), bloc.giri);
  try { return new Uint8Array(await sub().decrypt({name: 'AES-GCM', iv: u.b64dec(bloc.iv)}, k, u.b64dec(bloc.ct))); } catch (e) { throw new Error('password sbagliata'); }
}
// sblocca: restituisce un oggetto che sa solo firmare; la chiave non è esportabile e il segreto in chiaro viene azzerato
async function sblocca(bloc, password) {
  const seg = await decifra(bloc, password), {pub, chiave} = await daSeme(seg.slice(0, 32), false);
  const pubkey = u.b58enc(pub); seg.fill(0);
  if (pubkey !== bloc.pub) throw new Error('wallet incoerente');
  return Object.freeze({pubkey, corto: u.corto(pubkey), firma: async msg => new Uint8Array(await sub().sign({name: 'Ed25519'}, chiave, msg)), toJSON: () => ({pubkey: u.corto(pubkey)})});
}
// sblocco dal Keystore di Android (APK): stesso oggetto di sblocca(), il segreto viene azzerato subito
async function daSegreto(seg, pubAtteso) {
  if (!(seg && seg.length === 64)) throw new Error('segreto del Keystore non valido');
  const {pub, chiave} = await daSeme(seg.slice(0, 32), false), pubkey = u.b58enc(pub); seg.fill(0);
  if (pubkey !== pubAtteso) throw new Error('il Keystore contiene un altro wallet');
  return Object.freeze({pubkey, corto: u.corto(pubkey), firma: async msg => new Uint8Array(await sub().sign({name: 'Ed25519'}, chiave, msg)), toJSON: () => ({pubkey: u.corto(pubkey)})});
}
// mostra la chiave per il backup (solo su richiesta, con la password)
async function chiaveBackup(bloc, password) { const s = await decifra(bloc, password), t = u.b58enc(s); s.fill(0); return t; }
const salvato = st => { try { return JSON.parse(st.getItem(CH) || 'null'); } catch (e) { return null; } };
const salva = (st, bloc) => st.setItem(CH, JSON.stringify(bloc));
const cancella = st => st.setItem(CH, '');
BS.wallet = {crea, leggi, cifra, decifra, sblocca, daSegreto, chiaveBackup, salvato, salva, cancella};
})(globalThis.BS = globalThis.BS || {});
