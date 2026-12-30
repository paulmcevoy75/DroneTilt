package com.paulmcevoyguitars.dronetilt;

import android.content.ContentValues;
import android.content.Intent;
import android.graphics.Color;
import android.media.midi.MidiDevice;
import android.media.midi.MidiDeviceInfo;
import android.media.midi.MidiInputPort;
import android.media.midi.MidiManager;
import android.os.Handler;
import android.os.Looper;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.PowerManager;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.widget.Toast;
import android.webkit.WebView;
import androidx.core.content.FileProvider;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;
import java.io.BufferedReader;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.io.InputStream;
import java.io.InputStreamReader;

public class MainActivity extends BridgeActivity {
    // iReal Pro songs shared to (or opened in) Drone Tilt wait here until the app picks them up.
    private static String pendingImport = null;

    // miditilt: the MIDI device being played (its input port is where we send).
    private MidiDevice midiDevice = null;
    private MidiInputPort midiPort = null;
    private volatile String midiState = "closed";

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // Keep the screen on while the app is open.
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        // Dark system bars (seen briefly when swiped in) to match the app.
        getWindow().setStatusBarColor(Color.parseColor("#0B0B0D"));
        getWindow().setNavigationBarColor(Color.parseColor("#0B0B0D"));
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            WindowManager.LayoutParams lp = getWindow().getAttributes();
            lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(lp);
        }
        enterImmersive();

        // Ask for steady CPU speed instead of bursts that throttle when the phone warms up.
        PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
        if (pm != null && pm.isSustainedPerformanceModeSupported()) {
            getWindow().setSustainedPerformanceMode(true);
        }

        // Treat the app's web engine as top priority.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && getBridge() != null) {
            WebView webView = getBridge().getWebView();
            if (webView != null) {
                webView.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false);
                // Let the drone start again from a head gesture, not only from a screen tap.
                webView.getSettings().setMediaPlaybackRequiresUserGesture(false);
            }
        }

        // If the phone's web engine stops (it can, on some phones and updates), start the app's
        // screen again instead of leaving it blank.
        if (getBridge() != null) {
            getBridge().addWebViewListener(new WebViewListener() {
                @Override
                public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                    runOnUiThread(() -> {
                        Toast.makeText(MainActivity.this, "Drone Tilt is restarting its screen…", Toast.LENGTH_SHORT).show();
                        recreate();
                    });
                    return true;
                }
            });
            WebView wv = getBridge().getWebView();
            if (wv != null) wv.setBackgroundColor(Color.parseColor("#0B0B0D"));
        }

        // Let the web app collect shared iReal Pro songs.
        if (getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().addJavascriptInterface(new ImportBridge(), "DroneTiltNative");
        }
        handleIncoming(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleIncoming(intent);
        notifyWeb();
    }

    // Accept: an irealb:// link, shared text containing one, or a shared/opened HTML file (e.g. a backup).
    private void handleIncoming(Intent intent) {
        if (intent == null) return;
        String action = intent.getAction();
        String text = null;
        try {
            if (Intent.ACTION_VIEW.equals(action) && intent.getData() != null) {
                Uri data = intent.getData();
                String scheme = data.getScheme();
                if ("irealb".equals(scheme) || "irealbook".equals(scheme)) text = data.toString();
                else text = readUri(data);
            } else if (Intent.ACTION_SEND.equals(action)) {
                text = intent.getStringExtra(Intent.EXTRA_TEXT);
                Uri stream = intent.getParcelableExtra(Intent.EXTRA_STREAM);
                if ((text == null || !text.contains("ireal")) && stream != null) text = readUri(stream);
            }
        } catch (Exception e) {
            text = null;
        }
        if (text != null && text.contains("ireal")) pendingImport = text;
    }

    private String readUri(Uri uri) throws Exception {
        InputStream in = getContentResolver().openInputStream(uri);
        if (in == null) return null;
        BufferedReader r = new BufferedReader(new InputStreamReader(in, "UTF-8"));
        StringBuilder sb = new StringBuilder();
        char[] buf = new char[8192];
        int n;
        while ((n = r.read(buf)) > 0) sb.append(buf, 0, n);
        r.close();
        return sb.toString();
    }

    private void notifyWeb() {
        if (getBridge() == null) return;
        final WebView wv = getBridge().getWebView();
        if (wv == null) return;
        wv.post(() -> wv.evaluateJavascript("window.__droneTiltCheckImport && window.__droneTiltCheckImport()", null));
    }

    public class ImportBridge {
        // ---- miditilt ----
        // Devices that can receive MIDI: USB keyboards, synths and interfaces, the phone itself
        // as a USB MIDI device (USB mode "MIDI"), virtual synth apps, Bluetooth MIDI once connected.
        @JavascriptInterface
        public String midiList() {
            MidiManager m = midiManager();
            if (m == null) return "[]";
            StringBuilder b = new StringBuilder("[");
            for (MidiDeviceInfo info : m.getDevices()) {
                if (info.getInputPortCount() == 0) continue;
                Bundle p = info.getProperties();
                String name = p.getString(MidiDeviceInfo.PROPERTY_NAME);
                if (name == null || name.isEmpty()) name = p.getString(MidiDeviceInfo.PROPERTY_PRODUCT);
                if (name == null || name.isEmpty()) name = "MIDI device";
                String type = info.getType() == MidiDeviceInfo.TYPE_USB ? "usb" : info.getType() == MidiDeviceInfo.TYPE_BLUETOOTH ? "bluetooth" : "virtual";
                if (b.length() > 1) b.append(',');
                b.append("{\"id\":").append(info.getId())
                 .append(",\"name\":").append(jsonStr(name))
                 .append(",\"type\":").append(jsonStr(type))
                 .append(",\"ports\":").append(info.getInputPortCount()).append('}');
            }
            return b.append(']').toString();
        }

        @JavascriptInterface
        public String midiOpen(int id, int port) {
            closeMidi();
            MidiManager m = midiManager();
            if (m == null) { midiState = "error: MIDI needs Android 6 or later"; return midiState; }
            MidiDeviceInfo found = null;
            for (MidiDeviceInfo info : m.getDevices()) if (info.getId() == id) found = info;
            if (found == null) { midiState = "error: that MIDI device isn't connected any more"; return midiState; }
            final MidiDeviceInfo info = found;
            final String name = info.getProperties().getString(MidiDeviceInfo.PROPERTY_NAME);
            midiState = "opening";
            m.openDevice(info, device -> {
                synchronized (MainActivity.this) {
                    if (device == null) { midiState = "error: couldn't open the MIDI device"; return; }
                    midiDevice = device;
                    int idx = Math.max(0, Math.min(port, info.getInputPortCount() - 1));
                    midiPort = device.openInputPort(idx);
                    midiState = midiPort == null ? "error: the MIDI port is busy (another app may be using it)" : "open:" + (name == null ? "MIDI device" : name);
                }
            }, new Handler(Looper.getMainLooper()));
            return midiState;
        }

        @JavascriptInterface
        public String midiStatus() { return midiState; }

        // Messages come as hex ("903c5a" = note on, middle C, velocity 90).
        @JavascriptInterface
        public boolean midiSend(String hex) {
            MidiInputPort p = midiPort;
            if (p == null || hex == null) return false;
            int n = hex.length() / 2;
            byte[] data = new byte[n];
            for (int i = 0; i < n; i++) data[i] = (byte) Integer.parseInt(hex.substring(i * 2, i * 2 + 2), 16);
            try { p.send(data, 0, n); return true; } catch (Exception e) { midiState = "error: " + e.getMessage(); return false; }
        }

        @JavascriptInterface
        public void midiClose() { closeMidi(); }

        @JavascriptInterface
        public String takePending() {
            String t = pendingImport;
            pendingImport = null;
            return t;
        }

        // "Save chords": keep the PDF in Downloads/Drone Tilt and open it in the phone's PDF viewer.
        @JavascriptInterface
        public String savePdf(String base64, String name) {
            try {
                byte[] data = Base64.decode(base64, Base64.DEFAULT);
                String safe = name.replaceAll("[^A-Za-z0-9._ -]", "_");
                // A copy in the app's cache, handed to the PDF viewer.
                File dir = new File(getCacheDir(), "chords");
                dir.mkdirs();
                File f = new File(dir, safe);
                FileOutputStream out = new FileOutputStream(f);
                out.write(data);
                out.close();
                // And one in Downloads (Android 10 and later need no permission for this).
                boolean inDownloads = false;
                if (Build.VERSION.SDK_INT >= 29) {
                    try {
                        ContentValues v = new ContentValues();
                        v.put(MediaStore.Downloads.DISPLAY_NAME, safe);
                        v.put(MediaStore.Downloads.MIME_TYPE, "application/pdf");
                        v.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/Drone Tilt");
                        Uri saved = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                        if (saved != null) {
                            OutputStream o = getContentResolver().openOutputStream(saved);
                            if (o != null) { o.write(data); o.close(); inDownloads = true; }
                        }
                    } catch (Exception ignored) { }
                }
                final Uri uri = FileProvider.getUriForFile(MainActivity.this, getPackageName() + ".fileprovider", f);
                runOnUiThread(() -> {
                    try {
                        Intent view = new Intent(Intent.ACTION_VIEW);
                        view.setDataAndType(uri, "application/pdf");
                        view.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                        startActivity(Intent.createChooser(view, "Open chords"));
                    } catch (Exception ignored) { }
                });
                return inDownloads ? "ok:downloads" : "ok:opened";
            } catch (Exception e) {
                return "error: " + e.getMessage();
            }
        }
    }

    private static String jsonStr(String s) {
        if (s == null) s = "";
        StringBuilder b = new StringBuilder("\"");
        for (char c : s.toCharArray()) {
            if (c == '"' || c == '\\') b.append('\\').append(c);
            else if (c < 0x20) b.append(' ');
            else b.append(c);
        }
        return b.append('"').toString();
    }

    private MidiManager midiManager() {
        if (Build.VERSION.SDK_INT < 23) return null;
        return (MidiManager) getSystemService(MIDI_SERVICE);
    }

    private synchronized void closeMidi() {
        try { if (midiPort != null) midiPort.close(); } catch (Exception ignored) { }
        try { if (midiDevice != null) midiDevice.close(); } catch (Exception ignored) { }
        midiPort = null;
        midiDevice = null;
        midiState = "closed";
    }

    @Override
    public void onDestroy() {
        closeMidi();
        super.onDestroy();
    }

    // Full screen: hide the status and navigation bars (swipe from an edge to see them).
    private void enterImmersive() {
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        WindowInsetsControllerCompat c = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        c.hide(WindowInsetsCompat.Type.systemBars());
        c.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) enterImmersive();
    }
}
