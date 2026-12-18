package io.github.upstreamsim.prototype;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;
import static org.junit.Assert.fail;
import android.app.Instrumentation;
import android.content.Context;
import android.graphics.Bitmap;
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

  @Test public void packageNameMatchesApplicationId() {
    Context ctx = InstrumentationRegistry.getInstrumentation().getTargetContext();
    assertEquals(APP_ID, ctx.getPackageName());
  }

  @Test public void launchesRendersGuidedAndFreePlayRespondsToTouch() throws Exception {
    Instrumentation inst = InstrumentationRegistry.getInstrumentation();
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
      assertEquals("\"home\"", eval(webView, "document.body.dataset.step"));
      String sceneOk = eval(webView, "String(window.__USE_DIAG.sceneOk)");
      screenshot(inst, "01-mode-selection");
      assertEquals("3D scene did not initialise: " + diag, "\"true\"", sceneOk);

      tapElement(inst, webView, "guidedModeBtn");
      assertEquals("\"briefing\"", waitForString(webView, "document.body.dataset.step", "\"briefing\"", 30000));
      tapElement(inst, webView, "overlayHomeBtn");
      assertEquals("\"home\"", waitForString(webView, "document.body.dataset.step", "\"home\"", 30000));
      tapElement(inst, webView, "guidedModeBtn");
      assertEquals("\"briefing\"", waitForString(webView, "document.body.dataset.step", "\"briefing\"", 30000));
      tapElement(inst, webView, "beginBtn");
      assertEquals("\"baseline\"", waitForString(webView, "document.body.dataset.step", "\"baseline\"", 30000));
      String title = eval(webView, "document.getElementById('stepTitle').textContent");
      assertTrue("guided step title not updated", title.contains("Step 1 of 4"));
      screenshot(inst, "02-guided-baseline");
      tapElement(inst, webView, "guideAction");
      assertEquals("\"start\"", waitForString(webView, "document.body.dataset.step", "\"start\"", 30000));
      screenshot(inst, "03-guided-step2");

      tapElement(inst, webView, "homeBtn");
      assertEquals("\"home\"", waitForString(webView, "document.body.dataset.step", "\"home\"", 30000));
      tapElement(inst, webView, "freeModeBtn");
      assertEquals("\"freePlay\"", waitForString(webView, "document.body.dataset.step", "\"freePlay\"", 30000));
      screenshot(inst, "04-free-play");
      tapElement(inst, webView, "startPumpBtn");
      assertEquals(1L, waitForLong(webView, "(Number(document.getElementById('spm').textContent) > 0) ? 1 : 0", 1, 30000));
      screenshot(inst, "05-free-play-running");
      tapElement(inst, webView, "freeResetBtn");
      String resetJs = "(Number(document.getElementById('spm').textContent) === 0 && " +
        "Number(document.getElementById('flowIn').textContent) === 0 && " +
        "Number(document.getElementById('flowOut').textContent) === 0 && " +
        "document.getElementById('status').textContent === 'STOPPED') ? 1 : 0";
      assertEquals(1L, waitForLong(webView, resetJs, 1, 30000));
      screenshot(inst, "06-free-play-reset");
    }
  }

  private static String eval(WebView webView, String js) throws InterruptedException {
    CountDownLatch latch = new CountDownLatch(1);
    AtomicReference<String> result = new AtomicReference<>();
    webView.post(() -> webView.evaluateJavascript(js, v -> { result.set(v); latch.countDown(); }));
    if (!latch.await(10, TimeUnit.SECONDS)) fail("evaluateJavascript timed out: " + js);
    return result.get();
  }
  private static long waitForLong(WebView webView, String js, long min, long timeoutMs) throws InterruptedException {
    long end = SystemClock.uptimeMillis() + timeoutMs;
    long value = 0;
    while (SystemClock.uptimeMillis() < end) {
      try { value = (long) Double.parseDouble(eval(webView, js)); }
      catch (Exception ignored) { value = 0; }
      if (value >= min) return value;
      SystemClock.sleep(250);
    }
    return value;
  }
  private static String waitForString(WebView webView, String js, String expected, long timeoutMs) throws InterruptedException {
    long end = SystemClock.uptimeMillis() + timeoutMs;
    String value = null;
    while (SystemClock.uptimeMillis() < end) {
      value = eval(webView, js);
      if (expected.equals(value)) return value;
      SystemClock.sleep(250);
    }
    return value;
  }
  private static void tapElement(Instrumentation inst, WebView webView, String id) throws Exception {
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
    assertTrue("touch down injection failed", inst.getUiAutomation().injectInputEvent(down, true));
    MotionEvent up = MotionEvent.obtain(t, SystemClock.uptimeMillis() + 50, MotionEvent.ACTION_UP, x, y, 0);
    up.setSource(InputDevice.SOURCE_TOUCHSCREEN);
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
