package com.zeprumo.minhaobra;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.media.AudioManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.util.ArrayList;

/**
 * Microfone do Zé Prumo (ditado contínuo, no estilo do teclado do Google).
 *
 * - Mostra o texto enquanto a pessoa fala (inclui a parte "instável" que o Google manda separada).
 * - No modo contínuo, quando o Android encerra um trecho por causa de uma pausa, guarda o trecho
 *   e volta a ouvir na hora, até a pessoa apertar para parar.
 * - Ao parar, espera o resultado final do último trecho antes de encerrar (não perde o fim da frase).
 * - Manda o nível do som para o app desenhar a animação do microfone.
 *
 * Eventos: "partial" {text}, "final" {text}, "level" {value 0..1}, "state" {status}, "error" {code}, "end" {}
 */
@CapacitorPlugin(
    name = "ZeFala",
    permissions = { @Permission(alias = "microphone", strings = { Manifest.permission.RECORD_AUDIO }) }
)
public class ZeFalaPlugin extends Plugin {

    private final Handler main = new Handler(Looper.getMainLooper());
    private SpeechRecognizer rec;
    private Intent intent;
    private boolean active = false; // a pessoa ainda quer ouvir
    private boolean running = false; // existe uma sessão aberta (até mandar "end")
    private boolean continuous = false;
    private String partial = "";
    private int session = 0;
    private int netRetries = 0;
    private long lastLevelAt = 0;
    private boolean mutedNotif = false, mutedSystem = false;
    private Runnable endTimeout;

    @PluginMethod
    public void available(PluginCall call) {
        JSObject r = new JSObject();
        r.put("available", SpeechRecognizer.isRecognitionAvailable(getContext()));
        call.resolve(r);
    }

    @PluginMethod
    public void ensurePermission(PluginCall call) {
        if (getPermissionState("microphone") == PermissionState.GRANTED) {
            JSObject r = new JSObject();
            r.put("granted", true);
            call.resolve(r);
        } else {
            requestPermissionForAlias("microphone", call, "permCallback");
        }
    }

    @PermissionCallback
    private void permCallback(PluginCall call) {
        JSObject r = new JSObject();
        r.put("granted", getPermissionState("microphone") == PermissionState.GRANTED);
        call.resolve(r);
    }

    @PluginMethod
    public void start(PluginCall call) {
        if (getPermissionState("microphone") != PermissionState.GRANTED) {
            call.reject("Microfone sem permissão", "negado");
            return;
        }
        if (!SpeechRecognizer.isRecognitionAvailable(getContext())) {
            call.reject("Sem reconhecimento de voz", "indisponivel");
            return;
        }
        final String lang = call.getString("language", "pt-BR");
        final boolean cont = Boolean.TRUE.equals(call.getBoolean("continuous", false));
        main.post(() -> {
            try {
                begin(lang, cont);
                call.resolve();
            } catch (Exception e) {
                running = false;
                active = false;
                call.reject(e.getMessage() == null ? "Falha ao iniciar o microfone" : e.getMessage());
            }
        });
    }

    /** Para de ouvir, mas espera o resultado do trecho atual. */
    @PluginMethod
    public void stop(PluginCall call) {
        main.post(() -> {
            if (running) {
                active = false;
                try {
                    if (rec != null) rec.stopListening();
                } catch (Exception ignored) {}
                scheduleEnd(1800);
            }
            call.resolve();
        });
    }

    /** Para na hora, sem esperar o resultado. */
    @PluginMethod
    public void cancel(PluginCall call) {
        main.post(() -> {
            active = false;
            finishSession();
            call.resolve();
        });
    }

    private void begin(String lang, boolean cont) {
        session++;
        destroyRecognizer();
        cancelEndTimeout();
        continuous = cont;
        active = true;
        running = true;
        partial = "";
        netRetries = 0;

        intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, lang);
        intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
        intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
        intent.putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, getContext().getPackageName());
        if (cont) {
            intent.putExtra("android.speech.extra.DICTATION_MODE", true);
            intent.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 4000L);
            intent.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 3000L);
            intent.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_MINIMUM_LENGTH_MILLIS, 15000L);
        }
        if (Build.VERSION.SDK_INT >= 33) {
            intent.putExtra(RecognizerIntent.EXTRA_ENABLE_FORMATTING, RecognizerIntent.FORMATTING_OPTIMIZE_QUALITY);
        }

        rec = SpeechRecognizer.createSpeechRecognizer(getContext());
        rec.setRecognitionListener(new Listener(session));
        rec.startListening(intent);
        emitState("listening");
    }

    /** Volta a ouvir depois de uma pausa (modo contínuo). */
    private void restart(int delay) {
        final int s = session;
        main.postDelayed(() -> {
            if (s != session || !active) return;
            try {
                if (rec == null) {
                    rec = SpeechRecognizer.createSpeechRecognizer(getContext());
                    rec.setRecognitionListener(new Listener(session));
                }
                if (!mutedNotif && !mutedSystem) muteBeeps(); // sem bipe a cada pausa
                rec.startListening(intent);
                emitState("listening");
            } catch (Exception e) {
                recreate();
            }
        }, delay);
    }

    private void recreate() {
        destroyRecognizer();
        restart(250);
    }

    /** Fecha o trecho atual: o que estava parcial vira texto definitivo. */
    private void commit(String text) {
        String t = text == null ? "" : text.trim();
        if (t.isEmpty()) t = partial.trim();
        partial = "";
        if (!t.isEmpty()) {
            JSObject o = new JSObject();
            o.put("text", t);
            notifyListeners("final", o);
        }
    }

    private void segmentEnded() {
        if (active && continuous) restart(40);
        else finishSession();
    }

    private void finishSession() {
        cancelEndTimeout();
        if (!running) return;
        if (!partial.trim().isEmpty()) commit("");
        running = false;
        active = false;
        destroyRecognizer();
        unmuteBeeps();
        notifyListeners("end", new JSObject());
        emitState("idle");
    }

    private void scheduleEnd(long ms) {
        cancelEndTimeout();
        final int s = session;
        endTimeout = () -> {
            if (s == session) finishSession();
        };
        main.postDelayed(endTimeout, ms);
    }

    private void cancelEndTimeout() {
        if (endTimeout != null) main.removeCallbacks(endTimeout);
        endTimeout = null;
    }

    private void destroyRecognizer() {
        if (rec != null) {
            try {
                rec.cancel();
            } catch (Exception ignored) {}
            try {
                rec.destroy();
            } catch (Exception ignored) {}
            rec = null;
        }
    }

    private void emitState(String s) {
        JSObject o = new JSObject();
        o.put("status", s);
        notifyListeners("state", o);
    }

    private void emitError(String code) {
        JSObject o = new JSObject();
        o.put("code", code);
        notifyListeners("error", o);
    }

    private void muteBeeps() {
        try {
            AudioManager am = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
            if (am == null) return;
            if (!am.isStreamMute(AudioManager.STREAM_NOTIFICATION)) {
                am.adjustStreamVolume(AudioManager.STREAM_NOTIFICATION, AudioManager.ADJUST_MUTE, 0);
                mutedNotif = true;
            }
            if (!am.isStreamMute(AudioManager.STREAM_SYSTEM)) {
                am.adjustStreamVolume(AudioManager.STREAM_SYSTEM, AudioManager.ADJUST_MUTE, 0);
                mutedSystem = true;
            }
        } catch (Exception ignored) {}
    }

    private void unmuteBeeps() {
        try {
            AudioManager am = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
            if (am == null) return;
            if (mutedNotif) am.adjustStreamVolume(AudioManager.STREAM_NOTIFICATION, AudioManager.ADJUST_UNMUTE, 0);
            if (mutedSystem) am.adjustStreamVolume(AudioManager.STREAM_SYSTEM, AudioManager.ADJUST_UNMUTE, 0);
        } catch (Exception ignored) {}
        mutedNotif = false;
        mutedSystem = false;
    }

    @Override
    protected void handleOnPause() {
        super.handleOnPause();
        active = false;
        finishSession();
    }

    @Override
    protected void handleOnDestroy() {
        active = false;
        finishSession();
        unmuteBeeps();
        super.handleOnDestroy();
    }

    private static String first(Bundle b, String key) {
        if (b == null) return "";
        ArrayList<String> l = b.getStringArrayList(key);
        return (l != null && !l.isEmpty() && l.get(0) != null) ? l.get(0) : "";
    }

    private class Listener implements RecognitionListener {

        private final int s;

        Listener(int s) {
            this.s = s;
        }

        private boolean stale() {
            return s != session || !running;
        }

        @Override
        public void onReadyForSpeech(Bundle params) {}

        @Override
        public void onBeginningOfSpeech() {
            if (!stale()) emitState("speech");
        }

        @Override
        public void onRmsChanged(float rmsdB) {
            if (stale()) return;
            long now = System.currentTimeMillis();
            if (now - lastLevelAt < 70) return;
            lastLevelAt = now;
            float v = Math.max(0f, Math.min(1f, (rmsdB + 2f) / 12f));
            JSObject o = new JSObject();
            o.put("value", v);
            notifyListeners("level", o);
        }

        @Override
        public void onBufferReceived(byte[] buffer) {}

        @Override
        public void onEndOfSpeech() {
            if (!stale()) emitState("processing");
        }

        @Override
        public void onPartialResults(Bundle b) {
            if (stale()) return;
            String stable = first(b, SpeechRecognizer.RESULTS_RECOGNITION);
            String unstable = first(b, "android.speech.extra.UNSTABLE_TEXT");
            String t = (stable + (unstable.isEmpty() ? "" : (stable.isEmpty() ? "" : " ") + unstable)).trim();
            if (t.isEmpty() || t.equals(partial)) return;
            partial = t;
            JSObject o = new JSObject();
            o.put("text", t);
            notifyListeners("partial", o);
        }

        @Override
        public void onResults(Bundle b) {
            if (stale()) return;
            netRetries = 0;
            commit(first(b, SpeechRecognizer.RESULTS_RECOGNITION));
            segmentEnded();
        }

        @Override
        public void onError(int error) {
            if (stale()) return;
            switch (error) {
                case SpeechRecognizer.ERROR_NO_MATCH:
                case SpeechRecognizer.ERROR_SPEECH_TIMEOUT:
                    commit("");
                    segmentEnded();
                    break;
                case SpeechRecognizer.ERROR_RECOGNIZER_BUSY:
                case SpeechRecognizer.ERROR_CLIENT:
                    commit("");
                    if (active && continuous) recreate();
                    else finishSession();
                    break;
                case SpeechRecognizer.ERROR_NETWORK:
                case SpeechRecognizer.ERROR_NETWORK_TIMEOUT:
                case SpeechRecognizer.ERROR_SERVER:
                    commit("");
                    if (active && continuous && netRetries++ < 2) {
                        recreate();
                    } else {
                        emitError("rede");
                        finishSession();
                    }
                    break;
                case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS:
                    emitError("negado");
                    finishSession();
                    break;
                default:
                    commit("");
                    if (error == 12 || error == 13) emitError("idioma");
                    else emitError("falha");
                    finishSession();
            }
        }

        @Override
        public void onEvent(int eventType, Bundle params) {}
    }
}
