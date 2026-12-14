package it.aitol.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(AitolNativo.class);
        super.onCreate(savedInstanceState);
    }

    // con il servizio in sottofondo attivo, la pagina del bot NON deve essere messa in pausa quando l'app va dietro
    @Override
    public void onPause() {
        super.onPause();
        if (ServizioBot.attivo != null && getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().onResume();
            getBridge().getWebView().resumeTimers();
        }
    }

    @Override
    public void onStop() {
        super.onStop();
        if (ServizioBot.attivo != null && getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().onResume();
            getBridge().getWebView().resumeTimers();
        }
    }
}
