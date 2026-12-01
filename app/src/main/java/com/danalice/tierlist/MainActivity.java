package com.danalice.tierlist;

import android.app.Activity;
import android.content.ClipData;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.io.OutputStream;

public class MainActivity extends Activity {
    private WebView webView;
    private ValueCallback<Uri[]> fileCallback;
    private static final int FILE_CHOOSER = 41;

    private static final String PATCH_JS =
        "(function(){"
      + "if(window.__patched)return;window.__patched=true;"
      + "window.addImages=function(files){"
      + "Array.prototype.slice.call(files).filter(function(f){return f.type.indexOf('image/')===0;}).forEach(function(f){"
      + "var u=URL.createObjectURL(f),img=new Image();"
      + "img.onload=function(){"
      + "var m=Math.min(img.naturalWidth,img.naturalHeight),sx=(img.naturalWidth-m)/2,sy=(img.naturalHeight-m)/2;"
      + "var c=document.createElement('canvas');c.width=192;c.height=192;"
      + "c.getContext('2d').drawImage(img,sx,sy,m,m,0,0,192,192);"
      + "URL.revokeObjectURL(u);"
      + "pool.push({src:c.toDataURL('image/jpeg',0.85),mark:''});render();};"
      + "img.onerror=function(){URL.revokeObjectURL(u);};"
      + "img.src=u;});};"
      + "var KEY='dan_alice_auto';"
      + "function norm(x){return typeof x==='string'?{src:x,mark:''}:x;}"
      + "try{var d=localStorage.getItem(KEY);if(d){var v=JSON.parse(d);"
      + "if(v.title)title=v.title;"
      + "if(v.tiers)tiers=v.tiers.map(function(t){t.items=(t.items||[]).map(norm);return t;});"
      + "pool=(v.pool||[]).map(norm);}}catch(e){}"
      + "var origRender=window.render,timer=null;"
      + "function save(){try{localStorage.setItem(KEY,JSON.stringify({title:title,tiers:tiers,pool:pool}));}catch(e){}}"
      + "window.__save=save;"
      + "window.render=function(){origRender();clearTimeout(timer);timer=setTimeout(save,300);};"
      + "document.addEventListener('visibilitychange',function(){if(document.hidden)save();});"
      + "window.addEventListener('pagehide',save);"
      + "origRender();"
      + "var oc=HTMLAnchorElement.prototype.click;"
      + "HTMLAnchorElement.prototype.click=function(){"
      + "if(this.download&&this.href.indexOf('data:image/png')===0&&window.Android){"
      + "Android.savePng(this.href.split(',')[1],this.download);"
      + "}else{oc.call(this);}};"
      + "})();";

    public class Bridge {
        @JavascriptInterface
        public void savePng(String base64, String name) {
            try {
                if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
                    toast("Cần Android 10 trở lên để lưu ảnh");
                    return;
                }
                byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
                ContentValues v = new ContentValues();
                v.put(MediaStore.Images.Media.DISPLAY_NAME, name);
                v.put(MediaStore.Images.Media.MIME_TYPE, "image/png");
                v.put(MediaStore.Images.Media.RELATIVE_PATH,
                        Environment.DIRECTORY_PICTURES + "/TierListMaker");
                v.put(MediaStore.Images.Media.IS_PENDING, 1);
                Uri uri = getContentResolver().insert(
                        MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
                OutputStream os = getContentResolver().openOutputStream(uri);
                os.write(bytes);
                os.close();
                v.clear();
                v.put(MediaStore.Images.Media.IS_PENDING, 0);
                getContentResolver().update(uri, v, null, null);
                toast("Đã lưu vào Pictures/TierListMaker");
            } catch (Exception e) {
                toast("Lưu ảnh bị lỗi");
            }
        }
    }

    private void toast(final String msg) {
        runOnUiThread(new Runnable() {
            @Override public void run() {
                Toast.makeText(MainActivity.this, msg, Toast.LENGTH_LONG).show();
            }
        });
    }

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setStatusBarColor(0xFF101114);
        getWindow().setNavigationBarColor(0xFF050505);
        webView = new WebView(this);
        webView.setBackgroundColor(0xFF101114);
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(true);
        settings.setAllowContentAccess(true);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        webView.addJavascriptInterface(new Bridge(), "Android");
        webView.setWebViewClient(new WebViewClient() {
            @Override public void onPageFinished(WebView view, String url) {
                view.evaluateJavascript(PATCH_JS, null);
            }
        });
        webView.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view,
                    ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = callback;
                Intent intent = new Intent(Intent.ACTION_GET_CONTENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("image/*");
                intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                try {
                    startActivityForResult(Intent.createChooser(intent, "Chọn ảnh"), FILE_CHOOSER);
                } catch (Exception e) {
                    fileCallback = null;
                    return false;
                }
                return true;
            }
        });
        setContentView(webView);
        webView.loadUrl("file:///android_asset/index.html");
    }

    @Override protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == FILE_CHOOSER && fileCallback != null) {
            Uri[] result = null;
            if (resultCode == Activity.RESULT_OK && data != null) {
                ClipData clip = data.getClipData();
                if (clip != null) {
                    result = new Uri[clip.getItemCount()];
                    for (int i = 0; i < clip.getItemCount(); i++) {
                        result[i] = clip.getItemAt(i).getUri();
                    }
                } else if (data.getData() != null) {
                    result = new Uri[]{ data.getData() };
                }
            }
            fileCallback.onReceiveValue(result);
            fileCallback = null;
        }
    }

    @Override protected void onPause() {
        if (webView != null) webView.evaluateJavascript("window.__save&&window.__save()", null);
        super.onPause();
    }

    @Override public void onBackPressed() {
        if (webView != null && webView.canGoBack()) webView.goBack();
        else super.onBackPressed();
    }

    @Override protected void onDestroy() {
        if (fileCallback != null) fileCallback.onReceiveValue(null);
        if (webView != null) webView.destroy();
        super.onDestroy();
    }
}
