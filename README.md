# AITOL — versione 2.0 (fasi 1-5)

Bot di trading crypto su Solana. Parte sempre in **simulazione** (prezzi veri, soldi finti). Il **reale** usa un wallet dedicato,
cifrato solo sul telefono, e si apre solo se il Lab conferma una strategia oppure con lo sblocco manuale (doppia conferma).
Nessun guadagno è garantito.
La pagina pubblicata è `https://<tuo-nome>.github.io/aitol/`.

## Come è fatto
- Tanti file piccoli `mNN-nome.js` + `pagina.html` + `stile.css`. GitHub Actions li unisce in **una** pagina (`build.js`).
- A ogni caricamento GitHub esegue le **prove** (`prove-node.js`): se una fallisce, la pagina NON viene aggiornata e l'APK non viene costruito.
- Le stesse prove si lanciano dall'app: Impostazioni → Avanzate → Prove del motore.

| file | cosa fa |
|---|---|
| m00-base | funzioni comuni (base58, base64, nomi) |
| m10-indicatori | indicatori e zone S/R (copiati senza modifiche dal motore collaudato) |
| m11-indicatori-extra | bande di Bollinger, EMA 200, ADX (per le strategie iniettate) |
| m20-strategie | registro: Rimbalzo, Trend, Rottura, Slancio + strategie iniettate |
| m21-iniettate | strategie come regole JSON (mai codice) |
| m30-config | livelli (solo soldi), universi, controllo impostazioni, limiti del reale |
| m40-uscite | stop, obiettivo, pareggio, trailing |
| m45-prova-rapida | prova sul passato con le regole del bot |
| m46-lab | Lab severo: studio/verifica per tempo, correzione per il numero di prove, conferma dal vivo |
| m50-ordini | macchina degli ordini (esito incerto), esecutore simulato, diario |
| m51-reale | REALE: nodo Solana, Jupiter, controllo della transazione prima della firma, esecutore reale |
| m53-wallet | wallet del bot: Ed25519, cifratura PBKDF2 600.000 + AES-GCM |
| m54-qr | codice QR dell'indirizzo di deposito |
| m55-nativo | ponte verso Android (solo APK): sottofondo, notifiche, backup, Keystore |
| m60-motore | un giro del bot: uscite, freno, limite onesto, segnali, anti-doppione, pausa BTC, cancello del reale |
| m65-dati | Binance: ora del server, candele chiuse, prezzi, storia lunga per il Lab |
| m66-dex | GeckoTerminal (candele DEX) e Jupiter Tokens (ricerca, prezzi, elenchi) |
| m67-antitruffa | semaforo 🟢🟡🔴 |
| m68-universi | Meme affermate, Automatico, Nuove nate |
| m70-stato | salvataggio sul telefono, backup |
| m75-ctx | collega i pezzi |
| m80…m84 | interfaccia come aioiii Lite (base, BOT, STRATEGIE, IMPOSTAZIONI, procedura guidata) |
| m85-ui-radar | ▌RADAR (solo lettura) |
| m86-ui-reale | pagina REALE: wallet, deposito, saldi, crypto orfane |
| m87-ui-lab | aggiungi strategia (JSON) e Lab |
| m89-ui-aspetto-orig | 🎨 Aspetto ORIGINALE di aioiii Lite: temi, LED spia, display crypto, bordo luminoso, tipi di bot, cornici, pagine |
| m90, m91 | prove con dati, rete e blockchain finti |
| m99-avvio | avvio |

## Android (cartella android-nativo)
- `AitolNativo.java`, `ServizioBot.java`, `MainActivity.java`: servizio in primo piano, notifiche, Keystore, backup in Download.
- `applica.js`: GitHub Actions lo esegue dopo `cap add android` (permessi, servizio, firma, versione).
- `firma/aitol.jks`: chiave di firma fissa, protetta da password. La password sta SOLO nel segreto `AITOL_KS_PASS`.

## GitHub
- `costruisci.yml` → `.github/workflows/costruisci.yml` (prove + sito su GitHub Pages)
- `apk.yml` → `.github/workflows/apk.yml` (prove + APK Android scaricabile da Actions)

## Aggiornare
Carica su GitHub **solo i file cambiati** (Add file → Upload files). Il resto lo fa GitHub Actions.
