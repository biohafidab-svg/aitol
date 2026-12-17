package it.aitol.app;

// ServizioBot — servizio in primo piano: tiene viva l'app con lo schermo spento (notifica fissa «AITOL attivo»)
// e ogni N secondi chiede alla pagina di fare un giro del bot. Il bot resta quello della pagina: stesse regole, stesso stato.

import android.annotation.SuppressLint;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import androidx.core.app.NotificationCompat;

public class ServizioBot extends Service {
    static volatile ServizioBot attivo;
    static volatile long periodoMs = 20000;
    static volatile String testo = "avvio…";
    // ⏰ guardiano: la pagina segnala ogni giro completato; se per 1 ora non ne arriva nessuno avviso con una notifica
    static volatile long ultimoGiroOk = System.currentTimeMillis();
    static volatile boolean allarmeGiri = false;
    private static final String CANALE = "aitol_servizio";
    private static final String CANALE_OP = "aitol_operazioni";
    private static int idOp = 100;
    private Handler h;
    private PowerManager.WakeLock wl;

    private final Runnable battito = new Runnable() {
        @Override
        public void run() {
            try { AitolNativo.giro(); } catch (Exception ignored) { }
            long fermo = System.currentTimeMillis() - ultimoGiroOk;
            if (fermo > 3600000L && !allarmeGiri) {
                allarmeGiri = true;
                try { notificaOperazione(ServizioBot.this, "AITOL ⚠ bot fermo", "Nessun giro completato da " + (fermo / 60000L) + " minuti. Apri l'app per controllare (rete, batteria, wallet)."); } catch (Exception ignored) { }
            }
            // diario del servizio: quante volte ha battuto e quando (per capire se Android lo chiude o se è la pagina a fermarsi)
            getSharedPreferences("aitol_servizio", MODE_PRIVATE).edit().putLong("n", getSharedPreferences("aitol_servizio", MODE_PRIVATE).getLong("n", 0) + 1).putLong("t", System.currentTimeMillis()).apply();
            h.postDelayed(this, periodoMs);
        }
    };

    static void canali(Context c) {
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationManager nm = c.getSystemService(NotificationManager.class);
            if (nm.getNotificationChannel(CANALE) == null) nm.createNotificationChannel(new NotificationChannel(CANALE, "Bot attivo", NotificationManager.IMPORTANCE_LOW));
            if (nm.getNotificationChannel(CANALE_OP) == null) nm.createNotificationChannel(new NotificationChannel(CANALE_OP, "Operazioni e avvisi", NotificationManager.IMPORTANCE_DEFAULT));
        }
    }

    private static PendingIntent apri(Context c) {
        Intent i = new Intent(c, MainActivity.class);
        i.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return PendingIntent.getActivity(c, 0, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    private Notification notifica() {
        return new NotificationCompat.Builder(this, CANALE)
                .setSmallIcon(android.R.drawable.stat_notify_sync)
                .setContentTitle("AITOL attivo")
                .setContentText(testo)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(testo))
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setContentIntent(apri(this))
                .build();
    }

    @SuppressLint("MissingPermission")
    void aggiornaNotifica() {
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.notify(1, notifica());
    }

    @SuppressLint("MissingPermission")
    static void notificaOperazione(Context c, String titolo, String testo) {
        canali(c);
        Notification n = new NotificationCompat.Builder(c, CANALE_OP)
                .setSmallIcon(android.R.drawable.stat_notify_more)
                .setContentTitle(titolo)
                .setContentText(testo)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(testo))
                .setAutoCancel(true)
                .setContentIntent(apri(c))
                .build();
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.notify(idOp++ % 1000 + 100, n);
    }

    // ogni secondo: risveglia le attese della pagina (in sottofondo i timer della pagina sono rallentati)
    private final Runnable sveglia = new Runnable() {
        @Override
        public void run() {
            try { AitolNativo.sveglia(); } catch (Exception ignored) { }
            h.postDelayed(this, 1000);
        }
    };

    @Override
    public void onCreate() {
        super.onCreate();
        canali(this);
        if (Build.VERSION.SDK_INT >= 34) startForeground(1, notifica(), ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
        else startForeground(1, notifica());
        PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
        wl = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "aitol:bot");
        wl.setReferenceCounted(false);
        wl.acquire();
        h = new Handler(Looper.getMainLooper());
        h.postDelayed(battito, 3000);
        h.postDelayed(sveglia, 1000);
        attivo = this;
        getSharedPreferences("aitol_servizio", MODE_PRIVATE).edit().putLong("avvio", System.currentTimeMillis()).putLong("avvii", getSharedPreferences("aitol_servizio", MODE_PRIVATE).getLong("avvii", 0) + 1).apply();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) { return START_STICKY; }

    @Override
    public void onDestroy() {
        attivo = null;
        if (h != null) { h.removeCallbacks(battito); h.removeCallbacks(sveglia); }
        if (wl != null && wl.isHeld()) wl.release();
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) { return null; }
}
