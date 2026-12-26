package io.github.upstreamsim.prototype;

import android.app.Activity;
import android.content.BroadcastReceiver;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.RecognizerIntent;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Narration and spoken questions in English and Russian through the speech engines installed on
 * the device (ROADMAP 1d.6, 1e.2). No third-party library, no network code and no microphone
 * permission here: listening opens the system speech dialog, which records and recognises on its
 * own and may send audio to the provider the user has set up in Android.
 *
 * available() -> { tts: { en, ru }, stt, languages? }   languages: tags of the recogniser, absent
 *                when the device does not name them
 * speak({ text, lang, rate })   rate: factor on the usual speed, 1 when absent   listen({ prompt, lang }) -> { text }   stop()      lang: "en" | "ru"
 */
@CapacitorPlugin(name = "UesVoice")
public class UesVoicePlugin extends Plugin implements TextToSpeech.OnInitListener {
  private static final Locale EN = Locale.US;
  private static final Locale RU = new Locale("ru", "RU");
  private static final long LANGUAGES_WAIT_MS = 2000;
  private static final long ENGINE_WAIT_MS = 8000;
  private final Handler main = new Handler(Looper.getMainLooper());
  private TextToSpeech tts;
  private boolean started = false;
  private boolean engineDone = false;
  private boolean languagesDone = false;
  private boolean english = false;
  private boolean russian = false;
  private Locale current = null;
  private List<String> languages = null;
  private final List<PluginCall> waiting = new ArrayList<>();
  private final Map<String, PluginCall> speaking = new HashMap<>();
  private int counter = 0;

  @Override
  public synchronized void onInit(int status) {
    if (status == TextToSpeech.SUCCESS && tts != null) {
      english = tts.isLanguageAvailable(EN) >= TextToSpeech.LANG_AVAILABLE;
      russian = tts.isLanguageAvailable(RU) >= TextToSpeech.LANG_AVAILABLE;
      tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
        @Override public void onStart(String id) {}
        @Override public void onDone(String id) { finish(id); }
        @Override public void onError(String id) { finish(id); }
        @Override public void onStop(String id, boolean interrupted) { finish(id); }
      });
    }
    engineReported();
  }

  private synchronized void engineReported() {
    engineDone = true;
    answer();
  }

  private synchronized void languagesReported(List<String> tags) {
    if (tags != null && !tags.isEmpty()) languages = tags;
    languagesDone = true;
    answer();
  }

  /** Resolves the waiting calls once both questions are answered or have run out of time. */
  private synchronized void answer() {
    if (!engineDone || !languagesDone) return;
    for (PluginCall c : waiting) c.resolve(state());
    waiting.clear();
  }

  private synchronized void finish(String id) {
    PluginCall c = speaking.remove(id);
    if (c != null) c.resolve();
  }

  private ComponentName recognizer() {
    return new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).resolveActivity(getContext().getPackageManager());
  }

  private JSObject state() {
    JSObject voices = new JSObject();
    voices.put("en", english);
    voices.put("ru", russian);
    JSObject o = new JSObject();
    o.put("tts", voices);
    o.put("stt", recognizer() != null);
    if (languages != null) o.put("languages", new JSArray(languages));
    return o;
  }

  /** Asks the recogniser which languages it knows. Many devices never answer, hence the time limit. */
  private void askLanguages() {
    main.postDelayed(() -> languagesReported(null), LANGUAGES_WAIT_MS);
    try {
      Intent i = RecognizerIntent.getVoiceDetailsIntent(getContext());
      if (i == null) {
        ComponentName c = recognizer();
        if (c == null) { languagesReported(null); return; }
        i = new Intent(RecognizerIntent.ACTION_GET_LANGUAGE_DETAILS);
        i.setPackage(c.getPackageName());
      }
      getContext().getApplicationContext().sendOrderedBroadcast(i, null, new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
          List<String> tags = null;
          try {
            Bundle extras = getResultExtras(false);
            if (extras != null) tags = extras.getStringArrayList(RecognizerIntent.EXTRA_SUPPORTED_LANGUAGES);
          } catch (RuntimeException e) { tags = null; }
          languagesReported(tags);
        }
      }, main, Activity.RESULT_OK, null, null);
    } catch (RuntimeException e) { languagesReported(null); }
  }

  @PluginMethod
  public synchronized void available(PluginCall call) {
    waiting.add(call);
    if (!started) {
      started = true;
      askLanguages();
      main.postDelayed(this::engineReported, ENGINE_WAIT_MS);
      tts = new TextToSpeech(getContext(), this);
    }
    answer();
  }

  @PluginMethod
  public synchronized void speak(PluginCall call) {
    String text = call.getString("text", "");
    boolean ru = "ru".equals(call.getString("lang", "en"));
    if (tts == null || !(ru ? russian : english) || text == null || text.isEmpty()) { call.resolve(); return; }
    Locale locale = ru ? RU : EN;
    if (!locale.equals(current)) {
      if (tts.setLanguage(locale) < TextToSpeech.LANG_AVAILABLE) { current = null; call.resolve(); return; }
      current = locale;
    }
    Double rate = call.getDouble("rate", 1.0);
    tts.setSpeechRate(rate == null ? 1f : (float) Math.max(0.5, Math.min(2.0, rate)));
    String id = "ues-" + (++counter);
    speaking.put(id, call);
    if (tts.speak(text, TextToSpeech.QUEUE_FLUSH, new Bundle(), id) != TextToSpeech.SUCCESS) finish(id);
  }

  @PluginMethod
  public synchronized void stop(PluginCall call) {
    if (tts != null) tts.stop();
    call.resolve();
  }

  @PluginMethod
  public void listen(PluginCall call) {
    String tag = "ru".equals(call.getString("lang", "en")) ? "ru-RU" : "en-US";
    Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
    i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
    i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, tag);
    i.putExtra(RecognizerIntent.EXTRA_PROMPT, call.getString("prompt", ""));
    try { startActivityForResult(call, i, "onHeard"); }
    catch (RuntimeException e) { call.reject("speech recognition is not available"); }
  }

  @ActivityCallback
  private void onHeard(PluginCall call, ActivityResult result) {
    if (call == null) return;
    JSObject o = new JSObject();
    String text = "";
    if (result.getResultCode() == Activity.RESULT_OK && result.getData() != null) {
      ArrayList<String> all = result.getData().getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
      if (all != null && !all.isEmpty()) text = all.get(0);
    }
    o.put("text", text);
    call.resolve(o);
  }

  @Override
  protected synchronized void handleOnPause() { if (tts != null) tts.stop(); }

  @Override
  protected synchronized void handleOnDestroy() {
    main.removeCallbacksAndMessages(null);
    if (tts != null) { tts.stop(); tts.shutdown(); tts = null; }
  }
}
