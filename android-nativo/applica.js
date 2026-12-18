// applica.js — eseguito da GitHub Actions DOPO «npx cap add android»: copia il codice nativo di AITOL nel progetto generato,
// aggiunge permessi e servizio al manifest, firma fissa e numero di versione crescente al build.gradle.
// Uso: node android-nativo/applica.js <cartella android>
'use strict';
const fs = require('fs'), path = require('path');
const AND = process.argv[2], QUI = __dirname;
const leggi = f => fs.readFileSync(f, 'utf8'), scrivi = (f, t) => { fs.mkdirSync(path.dirname(f), {recursive: true}); fs.writeFileSync(f, t); };
const ferma = m => { console.error('❌ ' + m); process.exit(1); };

// 1) codice Java
const java = path.join(AND, 'app/src/main/java/it/aitol/app');
if (!fs.existsSync(java)) ferma('cartella Java non trovata: ' + java);
for (const f of ['MainActivity.java', 'AitolNativo.java', 'ServizioBot.java', 'Sveglia.java']) fs.copyFileSync(path.join(QUI, f), path.join(java, f));

// 2) manifest: permessi + servizio
const man = path.join(AND, 'app/src/main/AndroidManifest.xml');
let m = leggi(man);
const permessi = ['android.permission.FOREGROUND_SERVICE', 'android.permission.FOREGROUND_SERVICE_SPECIAL_USE', 'android.permission.WAKE_LOCK',
  'android.permission.POST_NOTIFICATIONS', 'android.permission.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS', 'android.permission.INTERNET', 'android.permission.ACCESS_NETWORK_STATE',
  'android.permission.RECEIVE_BOOT_COMPLETED', 'android.permission.SYSTEM_ALERT_WINDOW'];
const nuovi = permessi.filter(p => !m.includes('"' + p + '"')).map(p => '    <uses-permission android:name="' + p + '" />').join('\n');
if (!m.includes('</manifest>')) ferma('manifest non riconosciuto');
m = m.replace('</manifest>', nuovi + '\n</manifest>');
const servizio = '        <service android:name="it.aitol.app.ServizioBot" android:exported="false" android:foregroundServiceType="specialUse">\n' +
  '            <property android:name="android.app.PROPERTY_SPECIAL_USE_FGS_SUBTYPE" android:value="Bot di trading che controlla i prezzi a intervalli regolari" />\n' +
  '        </service>\n';
const sveglia = '        <receiver android:name="it.aitol.app.Sveglia" android:exported="true">\n' +
  '            <intent-filter><action android:name="android.intent.action.BOOT_COMPLETED" /><action android:name="android.intent.action.MY_PACKAGE_REPLACED" /></intent-filter>\n' +
  '        </receiver>\n';
if (!m.includes('</application>')) ferma('manifest senza <application>');
m = m.replace('</application>', servizio + sveglia + '    </application>');
scrivi(man, m);

// 3) percorsi condivisibili del FileProvider (backup condiviso dalla cache)
scrivi(path.join(AND, 'app/src/main/res/xml/file_paths.xml'),
  '<?xml version="1.0" encoding="utf-8"?>\n<paths xmlns:android="http://schemas.android.com/apk/res/android">\n' +
  '    <external-path name="my_images" path="." />\n    <cache-path name="my_cache_images" path="." />\n</paths>\n');

// 4) build.gradle: firma fissa (se c'è la password), versione crescente, niente lint bloccante
const gr = path.join(AND, 'app/build.gradle');
let g = leggi(gr);
const firma = !!process.env.AITOL_KS_PASS;
g += '\n// --- AITOL ---\nandroid {\n' +
  '    defaultConfig {\n        versionCode Integer.parseInt(System.getenv("GITHUB_RUN_NUMBER") ?: "1")\n        versionName "2.3." + (System.getenv("GITHUB_RUN_NUMBER") ?: "0")\n    }\n' +
  (firma ? '    signingConfigs {\n        aitol {\n            storeFile file(System.getenv("AITOL_KS_FILE"))\n            storePassword System.getenv("AITOL_KS_PASS")\n            keyAlias "aitol"\n            keyPassword System.getenv("AITOL_KS_PASS")\n        }\n    }\n' +
    '    buildTypes {\n        release {\n            signingConfig signingConfigs.aitol\n            minifyEnabled false\n        }\n    }\n' : '') +
  '    lint {\n        checkReleaseBuilds false\n        abortOnError false\n    }\n' +
  // 🧠 Node.js nell'APK: solo telefoni a 64 bit (arm64, quasi tutti) e librerie compresse nell'APK (da ~370 MB a ~40 MB da scaricare)
  '    defaultConfig { ndk { abiFilters "arm64-v8a" } }\n    packaging { jniLibs { useLegacyPackaging true } }\n}\n';
scrivi(gr, g);
console.log('✓ codice nativo AITOL applicato' + (firma ? ' · firma fissa' : ' · SENZA firma fissa (manca il segreto AITOL_KS_PASS)'));
