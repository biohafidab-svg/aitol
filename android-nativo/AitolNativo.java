package it.aitol.app;

// AitolNativo — il pezzo Android dell'app. Lo chiama la pagina (m55-nativo.js). Fa SOLO cose del telefono:
// salvare/condividere il backup, servizio in sottofondo, notifiche, Keystore per lo sblocco automatico del wallet,
// eccezione batteria. Non decide niente di trading e non manda niente in rete.

import android.Manifest;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.os.PowerManager;
import android.provider.MediaStore;
import android.provider.Settings;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

@CapacitorPlugin(name = "AitolNativo")
public class AitolNativo extends Plugin {
    static volatile AitolNativo io;
    private static final String KS_ALIAS = "aitol_wallet";
    private static final String PREF = "aitol_ks";

    @Override
    public void load() { io = this; }

    // chiamato dal servizio a ogni battito: fa fare un giro al bot nella pagina
    static void giro() {
        AitolNativo p = io;
        if (p != null && p.getBridge() != null) {
            p.getBridge().eval("window.BS&&BS.app&&BS.app.giroDaServizio&&BS.app.giroDaServizio()", null);
        }
    }

    static void sveglia() {
        AitolNativo p = io;
        if (p != null && p.getBridge() != null) p.getBridge().eval("window.BS&&BS.u&&BS.u.sveglia&&BS.u.sveglia()", null);
    }

    private Context ctx() { return getContext(); }

    @PluginMethod
    public void info(PluginCall call) {
        JSObject r = new JSObject();
        r.put("sdk", Build.VERSION.SDK_INT);
        r.put("servizio", ServizioBot.attivo != null);
        PowerManager pm = (PowerManager) ctx().getSystemService(Context.POWER_SERVICE);
        r.put("batteriaLibera", pm != null && pm.isIgnoringBatteryOptimizations(ctx().getPackageName()));
        r.put("notifiche", Build.VERSION.SDK_INT < 33 || ContextCompat.checkSelfPermission(ctx(), Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED);
        r.put("keystore", ctx().getSharedPreferences(PREF, Context.MODE_PRIVATE).contains("w"));
        SharedPreferences sv = ctx().getSharedPreferences("aitol_servizio", Context.MODE_PRIVATE);
        r.put("battiti", sv.getLong("n", 0)); r.put("ultimoBattito", sv.getLong("t", 0)); r.put("avvioServizio", sv.getLong("avvio", 0)); r.put("avviiServizio", sv.getLong("avvii", 0));
        r.put("produttore", Build.MANUFACTURER);
        // stato della rete e del risparmio energetico visto da Android (per capire perché la rete non risponde in sottofondo)
        try {
            JSObject rete = new JSObject();
            android.net.ConnectivityManager cm = (android.net.ConnectivityManager) ctx().getSystemService(Context.CONNECTIVITY_SERVICE);
            if (cm != null) {
                android.net.Network n = cm.getActiveNetwork();
                android.net.NetworkCapabilities nc = n != null ? cm.getNetworkCapabilities(n) : null;
                rete.put("connessa", nc != null);
                rete.put("internet", nc != null && nc.hasCapability(android.net.NetworkCapabilities.NET_CAPABILITY_INTERNET));
                rete.put("validata", nc != null && nc.hasCapability(android.net.NetworkCapabilities.NET_CAPABILITY_VALIDATED));
                rete.put("tipo", nc == null ? "nessuna" : nc.hasTransport(android.net.NetworkCapabilities.TRANSPORT_WIFI) ? "wifi" : nc.hasTransport(android.net.NetworkCapabilities.TRANSPORT_CELLULAR) ? "dati mobili" : "altro");
                int rb = cm.getRestrictBackgroundStatus();
                rete.put("risparmioDati", rb == android.net.ConnectivityManager.RESTRICT_BACKGROUND_STATUS_ENABLED ? "acceso" : rb == android.net.ConnectivityManager.RESTRICT_BACKGROUND_STATUS_WHITELISTED ? "acceso ma AITOL esclusa" : "spento");
            }
            if (pm != null) { rete.put("sonnoProfondo", pm.isDeviceIdleMode()); rete.put("risparmioEnergia", pm.isPowerSaveMode()); rete.put("schermoAcceso", pm.isInteractive()); }
            r.put("rete", rete);
        } catch (Exception ignored) { }
        try {
            android.content.pm.PackageInfo pi = ctx().getPackageManager().getPackageInfo(ctx().getPackageName(), 0);
            r.put("versione", pi.versionName);
            r.put("codice", Build.VERSION.SDK_INT >= 28 ? pi.getLongVersionCode() : pi.versionCode);
        } catch (Exception ignored) { }
        call.resolve(r);
    }

    // ---------- servizio in sottofondo ----------
    @PluginMethod
    public void avviaServizio(PluginCall call) {
        int sec = call.getInt("periodoSec", 20);
        ServizioBot.periodoMs = Math.max(10, Math.min(300, sec)) * 1000L;
        Intent i = new Intent(ctx(), ServizioBot.class);
        ContextCompat.startForegroundService(ctx(), i);
        call.resolve();
    }

    @PluginMethod
    public void fermaServizio(PluginCall call) {
        ctx().stopService(new Intent(ctx(), ServizioBot.class));
        call.resolve();
    }

    @PluginMethod
    public void aggiornaServizio(PluginCall call) {
        ServizioBot.testo = call.getString("testo", "");
        if (Boolean.TRUE.equals(call.getBoolean("giroOk", false))) { ServizioBot.ultimoGiroOk = System.currentTimeMillis(); ServizioBot.allarmeGiri = false; }
        Integer sec = call.getInt("periodoSec");
        if (sec != null) ServizioBot.periodoMs = Math.max(10, Math.min(300, sec)) * 1000L;
        ServizioBot s = ServizioBot.attivo;
        if (s != null) s.aggiornaNotifica();
        call.resolve();
    }

    @PluginMethod
    public void batteria(PluginCall call) {
        try {
            Intent i = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + ctx().getPackageName()));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            ctx().startActivity(i);
        } catch (Exception e) {
            Intent i = new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS);
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            ctx().startActivity(i);
        }
        call.resolve();
    }

    // ---------- 🖥 modalità postazione: schermo sempre acceso al minimo della luminosità ----------
    @PluginMethod
    public void postazione(PluginCall call) {
        final boolean on = Boolean.TRUE.equals(call.getBoolean("on", false));
        if (getActivity() == null) { call.reject("schermo non disponibile"); return; }
        getActivity().runOnUiThread(() -> {
            android.view.Window w = getActivity().getWindow();
            android.view.WindowManager.LayoutParams lp = w.getAttributes();
            if (on) { w.addFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); lp.screenBrightness = 0.01f; }
            else { w.clearFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); lp.screenBrightness = android.view.WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE; }
            w.setAttributes(lp);
            call.resolve();
        });
    }

    // ---------- notifiche ----------
    @PluginMethod
    public void permessoNotifiche(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 33 && getActivity() != null
                && ContextCompat.checkSelfPermission(ctx(), Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            ActivityCompat.requestPermissions(getActivity(), new String[]{Manifest.permission.POST_NOTIFICATIONS}, 7301);
        }
        call.resolve();
    }

    @PluginMethod
    public void notifica(PluginCall call) {
        ServizioBot.notificaOperazione(ctx(), call.getString("titolo", "AITOL"), call.getString("testo", ""));
        call.resolve();
    }

    // ---------- backup: salva in Download e/o condividi ----------
    @PluginMethod
    public void salvaFile(PluginCall call) {
        String nome = call.getString("nome", "aitol-backup.json").replaceAll("[^A-Za-z0-9._ -]", "_");
        String testo = call.getString("testo", "");
        try {
            String dove;
            if (Build.VERSION.SDK_INT >= 29) {
                ContentValues v = new ContentValues();
                v.put(MediaStore.Downloads.DISPLAY_NAME, nome);
                v.put(MediaStore.Downloads.MIME_TYPE, "application/json");
                v.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/AITOL");
                Uri uri = ctx().getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                if (uri == null) throw new Exception("cartella Download non disponibile");
                try (OutputStream os = ctx().getContentResolver().openOutputStream(uri)) { os.write(testo.getBytes(StandardCharsets.UTF_8)); }
                dove = "Download/AITOL/" + nome;
            } else {
                File d = new File(ctx().getExternalFilesDir(null), "backup");
                if (!d.exists()) d.mkdirs();
                File f = new File(d, nome);
                try (FileOutputStream os = new FileOutputStream(f)) { os.write(testo.getBytes(StandardCharsets.UTF_8)); }
                dove = f.getAbsolutePath();
            }
            JSObject r = new JSObject();
            r.put("dove", dove);
            call.resolve(r);
        } catch (Exception e) {
            call.reject("salvataggio non riuscito: " + e.getMessage());
        }
    }

    @PluginMethod
    public void condividiFile(PluginCall call) {
        String nome = call.getString("nome", "aitol-backup.json").replaceAll("[^A-Za-z0-9._ -]", "_");
        String testo = call.getString("testo", "");
        try {
            File d = new File(ctx().getCacheDir(), "condivisi");
            if (!d.exists()) d.mkdirs();
            File f = new File(d, nome);
            try (FileOutputStream os = new FileOutputStream(f)) { os.write(testo.getBytes(StandardCharsets.UTF_8)); }
            Uri uri = FileProvider.getUriForFile(ctx(), ctx().getPackageName() + ".fileprovider", f);
            Intent s = new Intent(Intent.ACTION_SEND);
            s.setType("application/json");
            s.putExtra(Intent.EXTRA_STREAM, uri);
            s.putExtra(Intent.EXTRA_SUBJECT, nome);
            s.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            Intent ch = Intent.createChooser(s, "Salva o invia il backup");
            ch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            ctx().startActivity(ch);
            call.resolve();
        } catch (Exception e) {
            call.reject("condivisione non riuscita: " + e.getMessage());
        }
    }

    // ---------- aggiornamenti dall'app: ultima versione pubblicata su GitHub (Releases) ----------
    // Richiesta di rete fatta da Android (non dalla pagina): con lo schermo spento la pagina web può restare senza rete,
    // il servizio Android no. Usata dall'app solo quando è dietro (prova della diagnosi 17/12).
    @PluginMethod
    public void richiesta(PluginCall call) {
        final String url = call.getString("url"), metodo = call.getString("metodo", "GET"), corpo = call.getString("corpo");
        final JSObject intest = call.getObject("intestazioni", new JSObject());
        final int tmo = call.getInt("timeoutMs", 20000);
        new Thread(() -> {
            HttpURLConnection c = null;
            try {
                c = (HttpURLConnection) new URL(url).openConnection();
                c.setConnectTimeout(tmo); c.setReadTimeout(tmo); c.setRequestMethod(metodo); c.setUseCaches(false);
                java.util.Iterator<String> k = intest.keys();
                while (k.hasNext()) { String n = k.next(); c.setRequestProperty(n, intest.getString(n)); }
                if (corpo != null && !"GET".equals(metodo)) { c.setDoOutput(true); OutputStream o = c.getOutputStream(); o.write(corpo.getBytes(StandardCharsets.UTF_8)); o.close(); }
                int st = c.getResponseCode();
                InputStream in = st >= 400 ? c.getErrorStream() : c.getInputStream();
                java.io.ByteArrayOutputStream b = new java.io.ByteArrayOutputStream();
                if (in != null) { byte[] buf = new byte[16384]; int n; while ((n = in.read(buf)) > 0) b.write(buf, 0, n); in.close(); }
                JSObject h = new JSObject();
                for (java.util.Map.Entry<String, java.util.List<String>> e : c.getHeaderFields().entrySet())
                    if (e.getKey() != null && e.getValue() != null && !e.getValue().isEmpty()) h.put(e.getKey().toLowerCase(), e.getValue().get(0));
                JSObject r = new JSObject();
                r.put("status", st); r.put("testo", b.toString("UTF-8")); r.put("intestazioni", h);
                call.resolve(r);
            } catch (Exception e) {
                call.reject("rete (Android): " + e.getMessage());
            } finally { if (c != null) c.disconnect(); }
        }).start();
    }

    private static final String REPO = "biohafidab-svg/aitol";

    @PluginMethod
    public void controllaAggiornamento(PluginCall call) {
        new Thread(() -> {
            HttpURLConnection c = null;
            try {
                c = (HttpURLConnection) new URL("https://api.github.com/repos/" + REPO + "/releases/latest").openConnection();
                c.setConnectTimeout(15000); c.setReadTimeout(15000);
                c.setRequestProperty("Accept", "application/vnd.github+json");
                int st = c.getResponseCode();
                if (st == 404) { call.reject("aggiornamenti non raggiungibili: il repository è privato o non ha ancora versioni pubblicate"); return; }
                if (st != 200) { call.reject("GitHub ha risposto " + st); return; }
                InputStream in = c.getInputStream();
                java.io.ByteArrayOutputStream b = new java.io.ByteArrayOutputStream();
                byte[] buf = new byte[8192]; int n;
                while ((n = in.read(buf)) > 0) b.write(buf, 0, n);
                JSONObject j = new JSONObject(b.toString("UTF-8"));
                JSONArray as = j.optJSONArray("assets");
                String url = null;
                if (as != null) for (int i = 0; i < as.length(); i++) {
                    JSONObject a = as.getJSONObject(i);
                    if ("AITOL.apk".equals(a.optString("name"))) url = a.optString("browser_download_url");
                }
                JSObject r = new JSObject();
                r.put("tag", j.optString("tag_name"));
                r.put("note", j.optString("name"));
                r.put("url", url);
                call.resolve(r);
            } catch (Exception e) {
                call.reject("controllo non riuscito: " + e.getMessage());
            } finally { if (c != null) c.disconnect(); }
        }).start();
    }

    // apre lo scaricamento dell'APK nel browser: poi tocchi il file scaricato e «Installa».
    // (niente permesso «installare altre app»: è quello che fa scattare il blocco di Play Protect)
    @PluginMethod
    public void installaAggiornamento(PluginCall call) {
        String url = call.getString("url", "");
        if (!url.startsWith("https://github.com/" + REPO + "/releases/download/")) { call.reject("indirizzo dell'aggiornamento non valido"); return; }
        Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        ctx().startActivity(i);
        call.resolve();
    }

    // ---------- Keystore: il segreto del wallet cifrato con una chiave che non esce dal telefono ----------
    private SecretKey chiave() throws Exception {
        KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
        ks.load(null);
        if (ks.containsAlias(KS_ALIAS)) return ((KeyStore.SecretKeyEntry) ks.getEntry(KS_ALIAS, null)).getSecretKey();
        KeyGenerator kg = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        kg.init(new KeyGenParameterSpec.Builder(KS_ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .build());
        return kg.generateKey();
    }

    @PluginMethod
    public void ksSalva(PluginCall call) {
        try {
            byte[] dati = Base64.decode(call.getString("dati", ""), Base64.NO_WRAP);
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.ENCRYPT_MODE, chiave());
            byte[] ct = c.doFinal(dati);
            java.util.Arrays.fill(dati, (byte) 0);
            String v = Base64.encodeToString(c.getIV(), Base64.NO_WRAP) + ":" + Base64.encodeToString(ct, Base64.NO_WRAP);
            ctx().getSharedPreferences(PREF, Context.MODE_PRIVATE).edit().putString("w", v).putString("pub", call.getString("pub", "")).apply();
            call.resolve();
        } catch (Exception e) {
            call.reject("Keystore non disponibile: " + e.getMessage());
        }
    }

    @PluginMethod
    public void ksLeggi(PluginCall call) {
        try {
            SharedPreferences p = ctx().getSharedPreferences(PREF, Context.MODE_PRIVATE);
            String v = p.getString("w", null);
            JSObject r = new JSObject();
            if (v == null) { r.put("dati", null); call.resolve(r); return; }
            String[] parti = v.split(":");
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.DECRYPT_MODE, chiave(), new GCMParameterSpec(128, Base64.decode(parti[0], Base64.NO_WRAP)));
            byte[] dati = c.doFinal(Base64.decode(parti[1], Base64.NO_WRAP));
            r.put("dati", Base64.encodeToString(dati, Base64.NO_WRAP));
            r.put("pub", p.getString("pub", ""));
            java.util.Arrays.fill(dati, (byte) 0);
            call.resolve(r);
        } catch (Exception e) {
            call.reject("Keystore illeggibile: " + e.getMessage());
        }
    }

    @PluginMethod
    public void ksCancella(PluginCall call) {
        ctx().getSharedPreferences(PREF, Context.MODE_PRIVATE).edit().clear().apply();
        try {
            KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
            ks.load(null);
            if (ks.containsAlias(KS_ALIAS)) ks.deleteEntry(KS_ALIAS);
        } catch (Exception ignored) { }
        call.resolve();
    }
}
