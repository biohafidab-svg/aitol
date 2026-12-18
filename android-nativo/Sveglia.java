package it.aitol.app;

// ⏰ SVEGLIA: allarme di sistema ogni ~15 minuti, che Android consegna anche se l'app è stata chiusa (memoria, crash, pulizia).
// Se il servizio non c'è più o da 20 minuti non si completa un giro: riapre l'app (se ha il permesso «mostra sopra altre app»)
// e manda una notifica. Parte anche all'accensione del telefono.
import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.ContextCompat;

public class Sveglia extends BroadcastReceiver {
    static final long OGNI = 15 * 60000L, FERMO = 20 * 60000L, NOTIFICA_OGNI = 2 * 3600000L;

    public static void programma(Context c) {
        try {
            AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
            PendingIntent pi = PendingIntent.getBroadcast(c, 7, new Intent(c, Sveglia.class), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
            long t = System.currentTimeMillis() + OGNI;
            if (Build.VERSION.SDK_INT >= 23) am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t, pi); else am.set(AlarmManager.RTC_WAKEUP, t, pi);
        } catch (Exception ignored) { }
    }

    @Override
    public void onReceive(Context c, Intent in) {
        programma(c);   // la prossima
        SharedPreferences sv = c.getSharedPreferences("aitol_servizio", Context.MODE_PRIVATE);
        long now = System.currentTimeMillis();
        sv.edit().putLong("sveglie", sv.getLong("sveglie", 0) + 1).putLong("svegliaT", now).apply();
        if (!sv.getBoolean("attesa", false)) return;   // sottofondo spento dall'utente: niente da fare
        boolean servizioVivo = ServizioBot.attivo != null;   // dopo una chiusura il processo è nuovo e il servizio non c'è
        long giroOk = sv.getLong("giroOk", 0);
        if (servizioVivo && now - giroOk < FERMO) return;
        long fermoMin = giroOk > 0 ? (now - giroOk) / 60000L : -1;
        sv.edit().putLong("rianimazioni", sv.getLong("rianimazioni", 0) + 1).putLong("rianimazioneT", now)
                .putString("rianimazioneMotivo", servizioVivo ? "giri fermi" : "app chiusa da Android").apply();
        boolean riaperta = false;
        try {   // riapro la pagina: senza la pagina i bot non lavorano
            if (Build.VERSION.SDK_INT < 23 || Settings.canDrawOverlays(c)) {
                Intent a = new Intent(c, MainActivity.class);
                a.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
                c.startActivity(a); riaperta = true;
            }
        } catch (Exception ignored) { }
        try { if (!servizioVivo) ContextCompat.startForegroundService(c, new Intent(c, ServizioBot.class)); } catch (Exception ignored) { }
        if (now - sv.getLong("notificaRianimazioneT", 0) > NOTIFICA_OGNI) {
            sv.edit().putLong("notificaRianimazioneT", now).apply();
            String quanto = fermoMin >= 0 ? " (fermo da " + fermoMin + " min)" : "";
            try {
                ServizioBot.notificaOperazione(c, "AITOL ⏰ " + (riaperta ? "riaperta" : "ferma"),
                    (servizioVivo ? "I giri si erano fermati" : "Android aveva chiuso l'app") + quanto + ". " +
                    (riaperta ? "L'ho riaperta da sola." : "Tocca qui per riaprirla (per farlo da sola: permesso «mostra sopra altre app»)."));
            } catch (Exception ignored) { }
        }
    }
}
