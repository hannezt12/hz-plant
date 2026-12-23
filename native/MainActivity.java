package com.hz.plant;

import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.webkit.ValueCallback;
import android.webkit.WebView;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;

import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(PlantPlugin.class);
        super.onCreate(savedInstanceState);
        lockTextZoom();
        bars();
        takeIntent(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        if (takeIntent(intent)) {
            try {
                getBridge().getWebView().post(new Runnable() {
                    @Override
                    public void run() {
                        try {
                            getBridge().getWebView().evaluateJavascript("(function(){if(window.hzIncoming)window.hzIncoming();})()", null);
                        } catch (Throwable ignored) {
                        }
                    }
                });
            } catch (Throwable ignored) {
            }
        }
    }

    /** Berkas .hanz yang dibuka / dibagikan dari aplikasi lain (WhatsApp dll) disalin ke cache; halaman membacanya lewat Filesystem. */
    @SuppressWarnings("deprecation")
    private boolean takeIntent(Intent it) {
        try {
            if (it == null) return false;
            String a = it.getAction();
            Uri u = null;
            if (Intent.ACTION_VIEW.equals(a)) u = it.getData();
            else if (Intent.ACTION_SEND.equals(a)) u = (Uri) it.getParcelableExtra(Intent.EXTRA_STREAM);
            if (u == null) return false;
            InputStream in = getContentResolver().openInputStream(u);
            if (in == null) return false;
            File f = new File(getCacheDir(), "incoming.hanz");
            FileOutputStream o = new FileOutputStream(f);
            byte[] b = new byte[16384];
            int n;
            long tot = 0;
            while ((n = in.read(b)) > 0) {
                tot += n;
                if (tot > 40L * 1024 * 1024) break;
                o.write(b, 0, n);
            }
            o.close();
            in.close();
            it.setData(null);
            return true;
        } catch (Throwable e) {
            return false;
        }
    }

    /** Ukuran teks tidak ikut pengaturan font sistem, supaya tombol sama besar di semua ponsel. */
    private void lockTextZoom() {
        try {
            getBridge().getWebView().getSettings().setTextZoom(100);
        } catch (Throwable ignored) {
        }
    }

    /** Status bar dan tombol sistem hitam; isi aplikasi berhenti tepat di bawah status bar dan di atas tombol sistem. */
    @SuppressWarnings("deprecation")
    private void bars() {
        try {
            Window w = getWindow();
            w.setStatusBarColor(Color.BLACK);
            w.setNavigationBarColor(Color.BLACK);
            if (android.os.Build.VERSION.SDK_INT >= 30) {
                w.setSoftInputMode(android.view.WindowManager.LayoutParams.SOFT_INPUT_ADJUST_NOTHING);
                // Android 11-14: tanpa ini data tinggi keyboard tidak sampai ke app (Android 15+ sudah otomatis)
                WindowCompat.setDecorFitsSystemWindows(w, false);
            }
            View root = findViewById(android.R.id.content);
            ViewCompat.setOnApplyWindowInsetsListener(root, (v, insets) -> {
                Insets b = insets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
                // keyboard: batas bawah isi app naik setinggi keyboard, sehingga panel duduk tepat di atas keyboard
                int kb = insets.getInsets(WindowInsetsCompat.Type.ime()).bottom;
                v.setPadding(b.left, b.top, b.right, Math.max(b.bottom, kb));
                return WindowInsetsCompat.CONSUMED;
            });
        } catch (Throwable ignored) {
        }
    }

    /** Tombol back: tanya halaman dulu (tutup drawer / lembar); bila tidak ada, keluar. */
    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        WebView wv = null;
        try {
            wv = getBridge().getWebView();
        } catch (Exception ignored) {
        }
        if (wv == null) {
            super.onBackPressed();
            return;
        }
        wv.evaluateJavascript("(function(){return window.hzBack ? window.hzBack() : false;})()", new ValueCallback<String>() {
            @Override
            public void onReceiveValue(String value) {
                if (!"true".equals(value)) {
                    MainActivity.super.onBackPressed();
                }
            }
        });
    }
}
