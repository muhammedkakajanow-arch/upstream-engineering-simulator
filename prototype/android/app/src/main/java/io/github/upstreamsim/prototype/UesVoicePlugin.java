package io.github.upstreamsim.prototype;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.speech.RecognizerIntent;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import androidx.activity.result.ActivityResult;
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
 * Narration and spoken questions through the speech engines installed on the device
 * (ROADMAP 1d.6). No third-party library, no network code and no microphone permission here:
 * listening opens the system speech dialog, which records and recognises on its own and may
 * send audio to the provider the user has set up in Android.
 */
@CapacitorPlugin(name = "UesVoice")
public class UesVoicePlugin extends Plugin implements TextToSpeech.OnInitListener {
  private static final Locale RU = new Locale("ru", "RU");
  private TextToSpeech tts;
  private boolean initDone = false;
  private boolean russian = false;
  private final List<PluginCall> waiting = new ArrayList<>();
  private final Map<String, PluginCall> speaking = new HashMap<>();
  private int counter = 0;

  @Override
  public synchronized void onInit(int status) {
    if (status == TextToSpeech.SUCCESS && tts != null) {
      int r = tts.setLanguage(RU);
      russian = r != TextToSpeech.LANG_MISSING_DATA && r != TextToSpeech.LANG_NOT_SUPPORTED;
      tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
        @Override public void onStart(String id) {}
        @Override public void onDone(String id) { finish(id); }
        @Override public void onError(String id) { finish(id); }
        @Override public void onStop(String id, boolean interrupted) { finish(id); }
      });
    }
    initDone = true;
    for (PluginCall c : waiting) c.resolve(state());
    waiting.clear();
  }

  private synchronized void finish(String id) {
    PluginCall c = speaking.remove(id);
    if (c != null) c.resolve();
  }

  private JSObject state() {
    Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
    JSObject o = new JSObject();
    o.put("tts", russian);
    o.put("stt", i.resolveActivity(getContext().getPackageManager()) != null);
    return o;
  }

  @PluginMethod
  public synchronized void available(PluginCall call) {
    if (initDone) { call.resolve(state()); return; }
    waiting.add(call);
    if (tts == null) tts = new TextToSpeech(getContext(), this);
  }

  @PluginMethod
  public synchronized void speak(PluginCall call) {
    String text = call.getString("text", "");
    if (!russian || text == null || text.isEmpty()) { call.resolve(); return; }
    String id = "ues-" + (++counter);
    speaking.put(id, call);
    if (tts.speak(text, TextToSpeech.QUEUE_FLUSH, new Bundle(), id) != TextToSpeech.SUCCESS) finish(id);
  }

  @PluginMethod
  public void stop(PluginCall call) {
    if (tts != null) tts.stop();
    call.resolve();
  }

  @PluginMethod
  public void listen(PluginCall call) {
    Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
    i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
    i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "ru-RU");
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
  protected void handleOnPause() { if (tts != null) tts.stop(); }

  @Override
  protected void handleOnDestroy() { if (tts != null) { tts.stop(); tts.shutdown(); tts = null; } }
}
