# Keep JavascriptInterface bridge methods intact if minification is ever enabled
-keepclassmembers class br.com.techzone.jogoludo.LudoSqliteBridge {
    @android.webkit.JavascriptInterface <methods>;
}
