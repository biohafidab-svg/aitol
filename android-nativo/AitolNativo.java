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
