package com.hz.plant;

import android.content.Intent;
import android.graphics.Color;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.webkit.ValueCallback;
import android.webkit.WebView;

import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(PlantPlugin.class);
        super.onCreate(savedInstanceState);
        lockTextZoom();
        bars();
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
            View root = findViewById(android.R.id.content);
            ViewCompat.setOnApplyWindowInsetsListener(root, (v, insets) -> {
                Insets b = insets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
                v.setPadding(b.left, b.top, b.right, b.bottom);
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
