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

/**
 * Prototype 0.2 Android runtime smoke test (Issue #19).
 *
 * Launches the packaged app, waits for the WebView page to load and the
 * scene to render frames, then performs a real touch on the "Begin" button
 * (injected via UiAutomation into the Android input pipeline, not a JS click) and checks
 * that the guided activity visibly advances to step 1. Screenshots are
 * written to the app's external files dir for the CI job to collect.
 */
@RunWith(AndroidJUnit4.class)
public class AppSmokeTest {

    private static final String TAG = "USE-SmokeTest";
    private static final String APP_ID = "io.github.upstreamsim.prototype";

    @Test
    public void packageNameMatchesApplicationId() {
        Context ctx = InstrumentationRegistry.getInstrumentation().getTargetContext();
        assertEquals(APP_ID, ctx.getPackageName());
    }

    @Test
    public void launchesRendersAndRespondsToTouch() throws Exception {
        Instrumentation inst = InstrumentationRegistry.getInstrumentation();
        try (ActivityScenario<MainActivity> scenario = ActivityScenario.launch(MainActivity.class)) {
            AtomicReference<WebView> ref = new AtomicReference<>();
            scenario.onActivity(a -> ref.set(a.getBridge().getWebView()));
            WebView webView = ref.get();
            assertTrue("WebView not available", webView != null);

            // 1. Page loaded and the render loop is running.
            long frames = waitForLong(webView, "(window.__USE_DIAG && window.__USE_DIAG.frames) || 0", 10, 120_000);
            String diag = eval(webView, "JSON.stringify(window.__USE_DIAG)");
            Log.i(TAG, "diag after load: " + diag);
            assertTrue("render loop not running, frames=" + frames, frames >= 10);
            assertEquals("\"briefing\"", eval(webView, "document.body.dataset.step"));
            String sceneOk = eval(webView, "String(window.__USE_DIAG.sceneOk)");
            screenshot(inst, "01-launch-briefing");
            assertEquals("3D scene did not initialise: " + diag, "\"true\"", sceneOk);

            // 2. Real touch on the Begin button.
            tapElement(inst, webView, "beginBtn");
            String step = waitForString(webView, "document.body.dataset.step", "\"baseline\"", 15_000);
            assertEquals("guided activity did not advance after touch", "\"baseline\"", step);
            String title = eval(webView, "document.getElementById('stepTitle').textContent");
            Log.i(TAG, "step title after touch: " + title);
            assertTrue("step title not updated: " + title, title.contains("Step 1 of 4"));
            screenshot(inst, "02-after-begin-touch");

            // 3. Confirm the baseline with a second touch; the step indicator advances.
            tapElement(inst, webView, "guideAction");
            step = waitForString(webView, "document.body.dataset.step", "\"start\"", 15_000);
            assertEquals("\"start\"", step);
            screenshot(inst, "03-step2");
        }
    }

    // ---- helpers ----------------------------------------------------------

    private static String eval(WebView webView, String js) throws InterruptedException {
        CountDownLatch latch = new CountDownLatch(1);
        AtomicReference<String> result = new AtomicReference<>();
        webView.post(() -> webView.evaluateJavascript(js, v -> {
            result.set(v);
            latch.countDown();
        }));
        if (!latch.await(10, TimeUnit.SECONDS)) fail("evaluateJavascript timed out: " + js);
        return result.get();
    }

    private static long waitForLong(WebView webView, String js, long min, long timeoutMs) throws InterruptedException {
        long end = SystemClock.uptimeMillis() + timeoutMs;
        long v = 0;
        while (SystemClock.uptimeMillis() < end) {
            String s = eval(webView, js);
            try {
                v = (long) Double.parseDouble(s);
            } catch (Exception ignored) {
                v = 0;
            }
            if (v >= min) return v;
            SystemClock.sleep(500);
        }
        return v;
    }

    private static String waitForString(WebView webView, String js, String expected, long timeoutMs) throws InterruptedException {
        long end = SystemClock.uptimeMillis() + timeoutMs;
        String v = null;
        while (SystemClock.uptimeMillis() < end) {
            v = eval(webView, js);
            if (expected.equals(v)) return v;
            SystemClock.sleep(250);
        }
        return v;
    }

    /** Injects a real tap at the centre of a DOM element (CSS px -> screen px). */
    private static void tapElement(Instrumentation inst, WebView webView, String id) throws Exception {
        String raw = eval(webView,
            "(function(){var e=document.getElementById('" + id + "');if(!e)return null;" +
            "e.scrollIntoView({block:'center'});var r=e.getBoundingClientRect();" +
            "return JSON.stringify({x:r.left+r.width/2,y:r.top+r.height/2,dpr:window.devicePixelRatio});})()");
        assertTrue("element not found: " + id, raw != null && !"null".equals(raw));
        JSONObject r = new JSONObject(new JSONArray("[" + raw + "]").getString(0));
        int[] loc = new int[2];
        CountDownLatch latch = new CountDownLatch(1);
        webView.post(() -> {
            webView.getLocationOnScreen(loc);
            latch.countDown();
        });
        latch.await(5, TimeUnit.SECONDS);
        float x = loc[0] + (float) (r.getDouble("x") * r.getDouble("dpr"));
        float y = loc[1] + (float) (r.getDouble("y") * r.getDouble("dpr"));
        Log.i(TAG, "tap " + id + " at " + x + "," + y + " focus: " + focus(inst));
        // Inject through UiAutomation (system input pipeline, touchscreen source).
        long t = SystemClock.uptimeMillis();
        MotionEvent down = MotionEvent.obtain(t, t, MotionEvent.ACTION_DOWN, x, y, 0);
        down.setSource(InputDevice.SOURCE_TOUCHSCREEN);
        assertTrue("touch down injection failed", inst.getUiAutomation().injectInputEvent(down, true));
        MotionEvent up = MotionEvent.obtain(t, SystemClock.uptimeMillis() + 50, MotionEvent.ACTION_UP, x, y, 0);
        up.setSource(InputDevice.SOURCE_TOUCHSCREEN);
        assertTrue("touch up injection failed", inst.getUiAutomation().injectInputEvent(up, true));
        down.recycle();
        up.recycle();
    }

    /** Current focused window, for diagnosing taps landing on another window. */
    private static String focus(Instrumentation inst) {
        StringBuilder sb = new StringBuilder();
        for (String line : shell(inst, "dumpsys window displays").split("\n")) {
            if (line.contains("mCurrentFocus") || line.contains("mFocusedApp")) sb.append(line.trim()).append(" | ");
        }
        return sb.toString();
    }

    private static String shell(Instrumentation inst, String cmd) {
        try (ParcelFileDescriptor pfd = inst.getUiAutomation().executeShellCommand(cmd);
             java.io.InputStream in = new ParcelFileDescriptor.AutoCloseInputStream(pfd)) {
            java.io.ByteArrayOutputStream bos = new java.io.ByteArrayOutputStream();
            byte[] buf = new byte[4096];
            int n;
            while ((n = in.read(buf)) > 0) bos.write(buf, 0, n);
            return bos.toString("UTF-8").trim();
        } catch (Exception e) {
            return "n/a (" + e + ")";
        }
    }

    private static void screenshot(Instrumentation inst, String name) {
        try {
            Bitmap bmp = inst.getUiAutomation().takeScreenshot();
            File dir = inst.getTargetContext().getExternalFilesDir(null);
            if (bmp == null || dir == null) return;
            File f = new File(dir, "smoke-" + name + ".png");
            try (FileOutputStream os = new FileOutputStream(f)) {
                bmp.compress(Bitmap.CompressFormat.PNG, 100, os);
            }
            Log.i(TAG, "screenshot " + f.getAbsolutePath());
        } catch (Exception e) {
            Log.w(TAG, "screenshot failed: " + name, e);
        }
    }
}
