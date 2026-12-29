package io.github.upstreamsim.prototype;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;
import static org.junit.Assert.fail;
import android.app.Instrumentation;
import android.content.Context;
import android.graphics.Bitmap;
import android.os.Bundle;
import android.os.ParcelFileDescriptor;
import android.os.SystemClock;
import android.util.Log;
import android.view.InputDevice;
import android.view.MotionEvent;
import android.webkit.WebView;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import java.io.File;
import java.io.FileOutputStream;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Test;
import org.junit.runner.RunWith;

@RunWith(AndroidJUnit4.class)
public class AppSmokeTest {
  private static final String TAG = "USE-SmokeTest";
  private static final String APP_ID = "io.github.upstreamsim.prototype";
  // How long one poll may wait for the page's main thread. Software WebGL on the CI emulator
  // can block that thread for several seconds (first-use shader compilation, texture uploads);
  // a single slow poll must not fail a step that still completes within its own timeout.
  private static final long EVAL_TIMEOUT_MS = 30000;
  private static final long TAP_MS = 50; // finger-down time of an injected tap
  // number in the panel "Depth along the hole" of the bit view (1f.5)
  private static final String DEPTH_JS = "parseFloat(document.querySelector('[data-drill=depth]').textContent)";
  private static final int LONG_PRESS_MS = 10000; // touch-and-hold delay while the test runs

  @Test public void packageNameMatchesApplicationId() {
    Context ctx = InstrumentationRegistry.getInstrumentation().getTargetContext();
    assertEquals(APP_ID, ctx.getPackageName());
  }

  @Test public void launchesRendersGuidedAndFreePlayRespondsToTouch() throws Exception {
    Instrumentation inst = InstrumentationRegistry.getInstrumentation();
    // The software-rendered CI emulator draws about 4 frames per second, so the release of a 50 ms
    // tap can be handled after the default long-press timeout; a long press gives no click (seen in
    // run 50997116586: contextmenu 542 ms after pointerdown). Raise the system "touch and hold delay"
    // for this run. It must be set before the WebView is created.
    shell(inst, "settings put secure long_press_timeout " + LONG_PRESS_MS);
    SystemClock.sleep(1000); // the new value reaches the app process asynchronously
    Log.i(TAG, "long_press_timeout = " + shell(inst, "settings get secure long_press_timeout"));
    try (ActivityScenario<MainActivity> scenario = ActivityScenario.launch(MainActivity.class)) {
      AtomicReference<WebView> ref = new AtomicReference<>();
      scenario.onActivity(a -> ref.set(a.getBridge().getWebView()));
      WebView webView = ref.get();
      assertTrue("WebView not available", webView != null);
      long frames = waitForLong(webView, "(window.__USE_DIAG && window.__USE_DIAG.frames) || 0", 10, 120000);
      // Prototype 0.4: wait until the glTF models and HDRI sky have finished loading
      // (GPU uploads can stall the UI thread on the software-rendered emulator).
      long loaded = waitForLong(webView, "(window.__USE_DIAG && window.__USE_DIAG.assets && window.__USE_DIAG.assets !== 'loading' && window.__USE_DIAG.sky) ? 1 : 0", 1, 240000);
      assertEquals("assets/sky did not finish loading: " + eval(webView, "JSON.stringify(window.__USE_DIAG)"), 1L, loaded);
      long after = waitForLong(webView, "(window.__USE_DIAG && window.__USE_DIAG.frames) || 0", frames + 5, 120000);
      assertTrue("render loop stalled after asset load", after >= frames + 5);
      String diag = eval(webView, "JSON.stringify(window.__USE_DIAG)");
      Log.i(TAG, "diag after load: " + diag);
      assertEquals("3D assets did not load in the APK: " + diag, "\"ready\"", eval(webView, "String(window.__USE_DIAG.assets)"));
      assertTrue("render loop not running", frames >= 10);
      // 1e.1: the loading screen must be gone, nothing may be missing and the rig usable
      long bootGone = waitForLong(webView, "document.getElementById('boot').hidden ? 1 : 0", 1, 30000);
      assertEquals("loading screen still open: " + diag, 1L, bootGone);
      assertEquals("files missing in the APK: " + diag, "\"0\"", eval(webView, "String(window.__USE_DIAG.load().failed.length)"));
      assertEquals("start buttons still locked: " + diag, "\"false\"", eval(webView, "String(document.getElementById('exploreModeBtn').disabled)"));
      assertEquals("\"home\"", eval(webView, "document.body.dataset.step"));
      String sceneOk = eval(webView, "String(window.__USE_DIAG.sceneOk)");
      screenshot(inst, "01-mode-selection");
      assertEquals("3D scene did not initialise: " + diag, "\"true\"", sceneOk);

      // 1e.2: English on a new installation; the switch changes the page at once and back again
      assertEquals("\"en\"", eval(webView, "document.documentElement.lang"));
      assertEquals("\"Drilling site\"", eval(webView, "document.getElementById('homeTitle').textContent"));
      eval(webView, "document.querySelector('#homeLang [data-lang=ru]').click()");
      assertEquals("language did not change", "\"ru\"", waitForString(webView, "document.documentElement.lang", "\"ru\"", 30000));
      assertEquals("choice was not stored", "\"ru\"", eval(webView, "localStorage.getItem('use.lang')"));
      screenshot(inst, "01b-russian");
      eval(webView, "document.querySelector('#homeLang [data-lang=en]').click()");
      assertEquals("\"en\"", waitForString(webView, "document.documentElement.lang", "\"en\"", 30000));

      tapElement(inst, webView, "guidedModeBtn");
      expectStep(webView, "briefing", 30000);
      tapElement(inst, webView, "overlayHomeBtn");
      expectStep(webView, "home", 30000);
      tapElement(inst, webView, "guidedModeBtn");
      expectStep(webView, "briefing", 30000);
      tapElement(inst, webView, "beginBtn");
      expectStep(webView, "baseline", 30000);
      String title = eval(webView, "document.getElementById('stepTitle').textContent");
      assertTrue("guided step title not updated", title.contains("Step 1 of 4"));
      screenshot(inst, "02-guided-baseline");
      tapElement(inst, webView, "guideAction");
      expectStep(webView, "start", 30000);
      screenshot(inst, "03-guided-step2");

      tapElement(inst, webView, "homeBtn");
      expectStep(webView, "home", 30000);
      tapElement(inst, webView, "freeModeBtn");
      expectStep(webView, "freePlay", 30000);
      screenshot(inst, "04-free-play");
      tapElement(inst, webView, "startPumpBtn");
      long running = waitForLong(webView, "(Number(document.getElementById('spm').textContent) > 0) ? 1 : 0", 1, 30000);
      assertEquals("pump rate did not rise after Start pump | " + diagNow(webView), 1L, running);
      screenshot(inst, "05-free-play-running");
      tapElement(inst, webView, "freeResetBtn");
      String resetJs = "(Number(document.getElementById('spm').textContent) === 0 && " +
        "Number(document.getElementById('flowIn').textContent) === 0 && " +
        "Number(document.getElementById('flowOut').textContent) === 0 && " +
        "document.getElementById('status').textContent === 'STOPPED') ? 1 : 0";
      long reset = waitForLong(webView, resetJs, 1, 30000);
      assertEquals("model did not return to the stopped baseline after Reset | " + diagNow(webView), 1L, reset);
      screenshot(inst, "06-free-play-reset");

      // 1e.5: a lesson on the mud pump. The detailed model comes out of the APK on demand, the
      // button works the valve, and the valve arrives (state of the lesson, not only a text).
      tapElement(inst, webView, "homeBtn");
      expectStep(webView, "home", 30000);
      eval(webView, "document.querySelector('[data-start=ops]').click()");
      assertEquals("machines not listed | " + diagNow(webView), 12L, waitForLong(webView, "document.querySelectorAll('[data-module]').length", 12, 60000));
      eval(webView, "document.querySelector('[data-module=mudPump]').click()");
      waitForLong(webView, "document.querySelectorAll('[data-lesson]').length", 6, 30000);
      eval(webView, "document.querySelector('[data-lesson=bringOnLine]').click()");
      assertEquals("lesson did not start | " + diagNow(webView), 1L, waitForLong(webView, "document.querySelector('[data-control=suction] b') ? 1 : 0", 1, 120000));
      assertEquals("\"closed\"", eval(webView, "document.querySelector('[data-control=suction] b').textContent"));
      screenshot(inst, "07-lesson-pump");
      eval(webView, "document.querySelector('[data-control=suction] .act').click()");
      assertEquals("suction valve did not open | " + diagNow(webView), "\"open\"", waitForString(webView, "document.querySelector('[data-control=suction] b').textContent", "\"open\"", 90000));
      screenshot(inst, "08-lesson-valve-open");

      // 1f.7: the ground below the rig. Its files come out of the APK on demand; the bit goes deeper by itself.
      eval(webView, "document.getElementById('xHome').click()");
      expectStep(webView, "home", 30000);
      eval(webView, "document.querySelector('[data-start=geology]').click()");
      assertEquals("rocks not listed | " + diagNow(webView), 12L, waitForLong(webView, "document.querySelectorAll('[data-rock]').length", 12, 120000));
      assertTrue("no names on the block | " + diagNow(webView), waitForLong(webView, "document.querySelectorAll('.geo-label').length", 8, 60000) >= 8);
      waitUntilLive(webView);
      screenshot(inst, "09-geology-block");
      eval(webView, "document.querySelector('#sheetActions .main').click()");
      assertEquals("bit view did not open | " + diagNow(webView), 1L, waitForLong(webView, "document.querySelector('.seg [data-value=cone]') ? 1 : 0", 1, 60000));
      String depth = eval(webView, DEPTH_JS);
      long deeper = waitForLong(webView, "Number(" + DEPTH_JS + ") > " + depth + " ? 1 : 0", 1, 90000);
      assertEquals("the bit does not go deeper than " + depth + " | " + diagNow(webView), 1L, deeper);
      screenshot(inst, "10-geology-bit");

      // 1g.1: Onshore is the first choice; Offshore loads its own world out of the APK, and the way back works.
      assertEquals("\"onshore\"", eval(webView, "String(window.__USE_DIAG.environment)"));
      eval(webView, "document.getElementById('xHome').click()");
      expectStep(webView, "home", 30000);
      for (String env : new String[] { "offshore", "onshore" }) {
        eval(webView, "document.querySelector('#homeEnv [data-environment=" + env + "]').click()");
        String there = "(window.__USE_DIAG.environment === '" + env + "' && window.__USE_DIAG.assets === 'ready' && document.getElementById('boot').hidden && !document.getElementById('exploreModeBtn').disabled) ? 1 : 0";
        assertEquals(env + " did not open | " + diagNow(webView), 1L, waitForLong(webView, there, 1, 240000));
        assertEquals("files missing " + env + " | " + diagNow(webView), "\"0\"", eval(webView, "String(window.__USE_DIAG.load().failed.length)"));
        assertEquals("\"" + env + "\"", eval(webView, "localStorage.getItem('use.environment')"));
        waitUntilLive(webView);
        screenshot(inst, "11-" + env);
        if (!env.equals("offshore")) continue;
        // 1g.7: the same block of rock, now below the sea.
        String button = "[...document.querySelectorAll('[data-start=geology]')].find((b) => b.offsetHeight)";
        assertEquals("no geology at sea | " + diagNow(webView), 1L, waitForLong(webView, "(" + button + " && !" + button + ".disabled) ? 1 : 0", 1, 120000));
        eval(webView, button + ".click()");
        assertEquals("rocks below the sea not listed | " + diagNow(webView), 12L, waitForLong(webView, "document.querySelectorAll('[data-rock]').length", 12, 120000));
        String sea = "[...document.querySelectorAll('.geo-label')].some((l) => /^Sea, 50 m/.test(l.textContent)) ? 1 : 0";
        assertEquals("the sea has no name on the block | " + diagNow(webView), 1L, waitForLong(webView, sea, 1, 60000));
        waitUntilLive(webView);
        screenshot(inst, "12-geology-below-the-sea");
        eval(webView, "document.getElementById('xHome').click()");
        expectStep(webView, "home", 30000);
      }
      assertEquals("\"null\"", eval(webView, "String(window.__USE_DIAG.sceneError)"));
      // Stall diagnostics (maxFrameGapMs, stalls, warmupMs) into the instrumentation output / CI log.
      String end = diagNow(webView);
      Log.i(TAG, "diag at end: " + end);
      Bundle status = new Bundle();
      status.putString("use_diag", end);
      inst.sendStatus(2, status);
    } finally {
      shell(inst, "settings delete secure long_press_timeout");
    }
  }

  private static void expectStep(WebView webView, String step, long timeoutMs) throws InterruptedException {
    String expected = "\"" + step + "\"";
    String got = waitForString(webView, "document.body.dataset.step", expected, timeoutMs);
    if (!expected.equals(got)) fail("step " + expected + " not reached within " + timeoutMs + " ms (last: " + got + ") | " + diagNow(webView));
  }

  /** Runs js in the page; returns null if the page's main thread did not answer within timeoutMs. */
  private static String tryEval(WebView webView, String js, long timeoutMs) throws InterruptedException {
    CountDownLatch latch = new CountDownLatch(1);
    AtomicReference<String> result = new AtomicReference<>();
    webView.post(() -> webView.evaluateJavascript(js, v -> { result.set(v); latch.countDown(); }));
    return latch.await(timeoutMs, TimeUnit.MILLISECONDS) ? result.get() : null;
  }
  private static String eval(WebView webView, String js) throws InterruptedException {
    String v = tryEval(webView, js, EVAL_TIMEOUT_MS);
    if (v == null) fail("evaluateJavascript timed out after " + EVAL_TIMEOUT_MS + " ms: " + js + " | " + diagNow(webView));
    return v;
  }
  private static String diagNow(WebView webView) throws InterruptedException {
    String d = tryEval(webView, "JSON.stringify(window.__USE_DIAG)", 5000);
    return d == null ? "diag unavailable (page main thread still blocked)" : d;
  }
  // Polls until the value is reached or timeoutMs expires. A poll that times out counts as
  // "not yet" (this was the intent of the old catch block, which an AssertionError bypassed).
  private static long waitForLong(WebView webView, String js, long min, long timeoutMs) throws InterruptedException {
    long end = SystemClock.uptimeMillis() + timeoutMs;
    long value = 0;
    while (SystemClock.uptimeMillis() < end) {
      String raw = tryEval(webView, js, Math.max(1, Math.min(EVAL_TIMEOUT_MS, end - SystemClock.uptimeMillis())));
      try { value = raw == null ? 0 : (long) Double.parseDouble(raw); }
      catch (NumberFormatException ignored) { value = 0; }
      if (value >= min) return value;
      SystemClock.sleep(250);
    }
    return value;
  }
  private static String waitForString(WebView webView, String js, String expected, long timeoutMs) throws InterruptedException {
    long end = SystemClock.uptimeMillis() + timeoutMs;
    String value = null;
    while (SystemClock.uptimeMillis() < end) {
      value = tryEval(webView, js, Math.max(1, Math.min(EVAL_TIMEOUT_MS, end - SystemClock.uptimeMillis())));
      if (expected.equals(value)) return value;
      SystemClock.sleep(250);
    }
    return value;
  }
  // Waits (up to 30 s) until the page has rendered two more frames before a tap is injected, so
  // the tap is not queued behind a long UI-thread stall (the CI emulator shows stalls of over
  // 13 s; Android can drop an input event that waits about 10 s or more before dispatch). This
  // only times the tap: every check of the tap's effect is unchanged.
  private static void waitUntilLive(WebView webView) throws InterruptedException {
    String js = "(window.__USE_DIAG && window.__USE_DIAG.frames) || 0";
    String raw = tryEval(webView, js, EVAL_TIMEOUT_MS);
    long f0;
    try { f0 = raw == null ? 0 : (long) Double.parseDouble(raw); }
    catch (NumberFormatException ignored) { f0 = 0; }
    long f1 = waitForLong(webView, js, f0 + 2, 30000);
    if (f1 < f0 + 2) Log.w(TAG, "page not live before tap (frames " + f0 + " -> " + f1 + "): " + diagNow(webView));
  }
  private static void tapElement(Instrumentation inst, WebView webView, String id) throws Exception {
    waitUntilLive(webView);
    String raw = eval(webView, "(function(){var e=document.getElementById('" + id + "');if(!e)return null;" +
      "e.scrollIntoView({block:'center'});var r=e.getBoundingClientRect();" +
      "return JSON.stringify({x:r.left+r.width/2,y:r.top+r.height/2,dpr:window.devicePixelRatio});})()");
    assertTrue("element not found: " + id, raw != null && !"null".equals(raw));
    JSONObject r = new JSONObject(new JSONArray("[" + raw + "]").getString(0));
    int[] loc = new int[2];
    CountDownLatch latch = new CountDownLatch(1);
    webView.post(() -> { webView.getLocationOnScreen(loc); latch.countDown(); });
    latch.await(5, TimeUnit.SECONDS);
    float x = loc[0] + (float)(r.getDouble("x") * r.getDouble("dpr"));
    float y = loc[1] + (float)(r.getDouble("y") * r.getDouble("dpr"));
    Log.i(TAG, "tap " + id + " at " + x + ", " + y + " focus: " + focus(inst));
    long t = SystemClock.uptimeMillis();
    MotionEvent down = MotionEvent.obtain(t, t, MotionEvent.ACTION_DOWN, x, y, 0);
    down.setSource(InputDevice.SOURCE_TOUCHSCREEN);
    MotionEvent up = MotionEvent.obtain(t, t + TAP_MS, MotionEvent.ACTION_UP, x, y, 0);
    up.setSource(InputDevice.SOURCE_TOUCHSCREEN);
    // A tap is a short gesture. Do not wait for the DOWN to be handled before sending the UP:
    // on the software-rendered emulator that wait can exceed the long-press timeout, and a
    // long press produces no click (pointerdown reaches the page, click never does).
    assertTrue("touch down injection failed", inst.getUiAutomation().injectInputEvent(down, false));
    SystemClock.sleep(TAP_MS);
    assertTrue("touch up injection failed", inst.getUiAutomation().injectInputEvent(up, true));
    down.recycle(); up.recycle();
  }
  private static String focus(Instrumentation inst) {
    StringBuilder builder = new StringBuilder();
    for (String line : shell(inst, "dumpsys window displays").split("\n"))
      if (line.contains("mCurrentFocus") || line.contains("mFocusedApp")) builder.append(line.trim()).append(" | ");
    return builder.toString();
  }
  private static String shell(Instrumentation inst, String cmd) {
    try (ParcelFileDescriptor pfd = inst.getUiAutomation().executeShellCommand(cmd);
         java.io.InputStream in = new ParcelFileDescriptor.AutoCloseInputStream(pfd)) {
      java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream();
      byte[] buffer = new byte[4096]; int count;
      while ((count = in.read(buffer)) > 0) out.write(buffer, 0, count);
      return out.toString("UTF-8").trim();
    } catch (Exception e) { return "n/a (" + e + ")"; }
  }
  private static void screenshot(Instrumentation inst, String name) {
    try {
      Bitmap bitmap = inst.getUiAutomation().takeScreenshot();
      File dir = inst.getTargetContext().getExternalFilesDir(null);
      if (bitmap == null || dir == null) return;
      File file = new File(dir, "smoke-" + name + ".png");
      try (FileOutputStream stream = new FileOutputStream(file)) { bitmap.compress(Bitmap.CompressFormat.PNG, 100, stream); }
      Log.i(TAG, "screenshot " + file.getAbsolutePath());
    } catch (Exception e) { Log.w(TAG, "screenshot failed: " + name, e); }
  }
}
