package desk.account.phone;

import android.app.*;
import android.content.*;
import android.net.Uri;
import android.os.*;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import androidx.webkit.*;
import java.util.*;
import org.json.*;

/**
 * Every account gets its own WebView profile: a separate set of cookies and saved data on this phone.
 * That is what keeps the logins apart. The app never sees your passwords.
 */
public class Main extends Activity {
  static final int AWAKE = 2; // chats kept open at once; the others sleep and reload, to save memory
  final List<Account> list = new ArrayList<>();
  final LinkedHashMap<String, WebView> open = new LinkedHashMap<>(4, .75f, true); // longest unused first
  String active = "";
  FrameLayout stage; Bar bar; TextView note; ProgressBar busy;
  private ValueCallback<Uri[]> files;
  private Dialog popup;
  private WebView popped;

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    LinearLayout all = new LinearLayout(this); all.setOrientation(LinearLayout.VERTICAL);
    stage = new FrameLayout(this); bar = new Bar(this); note = new TextView(this); busy = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
    note.setGravity(Gravity.CENTER); note.setTextSize(17); note.setTextColor(0xff141210); note.setPadding(bar.dp(32), 0, bar.dp(32), 0);
    stage.addView(note, new FrameLayout.LayoutParams(-1, -1));
    all.addView(stage, new LinearLayout.LayoutParams(-1, 0, 1)); all.addView(busy, new LinearLayout.LayoutParams(-1, bar.dp(3))); all.addView(bar, new LinearLayout.LayoutParams(-1, bar.dp(62)));
    setContentView(all);
    if (!WebViewFeature.isFeatureSupported(WebViewFeature.MULTI_PROFILE)) { note.setText("This phone cannot keep separate logins yet.\n\nUpdate \"Android System WebView\" and Chrome in the Play Store, then open this app again."); bar.setVisibility(View.GONE); return; }
    load(); sweep();
    if (list.isEmpty()) { note.setText("Welcome to Account Desk.\n\nPress + to add your first account."); bar(); }
    else go(active.isEmpty() ? list.get(0).id : active);
  }

  Account find(String id) { for (Account a : list) if (a.id.equals(id)) return a; return null; }
  private SharedPreferences saved() { return getSharedPreferences("accounts", MODE_PRIVATE); }
  private void load() {
    list.clear();
    try { JSONArray j = new JSONArray(saved().getString("list", "[]")); for (int i = 0; i < j.length(); i++) list.add(Account.from(j.getJSONObject(i))); } catch (JSONException e) { list.clear(); }
    active = saved().getString("active", ""); if (find(active) == null) active = "";
  }
  void save() {
    try { JSONArray j = new JSONArray(); for (Account a : list) j.put(a.json()); saved().edit().putString("list", j.toString()).putString("active", active).apply(); } catch (JSONException e) { throw new IllegalStateException(e); }
  }
  /** A removed account's login is wiped at once. Its empty folder can only go when nothing uses it, so that happens at the next start. */
  private void sweep() {
    for (String p : ProfileStore.getInstance().getAllProfileNames())
      if (p.startsWith("acc-") && find(p.substring(4)) == null) try { ProfileStore.getInstance().deleteProfile(p); } catch (IllegalStateException e) { /* still in use: next time */ }
  }

  Account add(String name, String service) {
    Account a = new Account(UUID.randomUUID().toString().substring(0, 8), name, service, Account.COLORS[list.size() % Account.COLORS.length], "");
    list.add(a); go(a.id); return a;
  }

  void go(String id) {
    Account a = find(id); if (a == null) return;
    WebView old = open.get(active), w = open.get(id);
    boolean moved = !id.equals(active);
    active = id;
    if (w == null) { w = page(a); open.put(id, w); stage.addView(w, new FrameLayout.LayoutParams(-1, -1)); w.loadUrl(!a.url.isEmpty() && a.mine(a.url) ? a.url : a.home()); }
    w.onResume(); w.setVisibility(View.VISIBLE); w.bringToFront(); w.requestFocus();
    for (Map.Entry<String, WebView> e : open.entrySet()) if (e.getValue() != w && e.getValue() != old) { e.getValue().setVisibility(View.GONE); e.getValue().onPause(); }
    if (old != null && moved) reveal(w, old); 
    while (open.size() > AWAKE) { String first = open.keySet().iterator().next(); if (first.equals(id)) break; sleep(first); }
    bar(); save();
  }
  /** The new page opens in a growing circle, starting from the accounts at the bottom. */
  private void reveal(WebView w, WebView old) {
    Runnable end = () -> { if (open.get(active) != old) { old.setVisibility(View.GONE); old.onPause(); } };
    if (!w.isAttachedToWindow() || stage.getWidth() == 0) { end.run(); return; }
    int x = stage.getWidth() / 2, y = stage.getHeight();
    android.animation.Animator a = ViewAnimationUtils.createCircularReveal(w, x, y, 0, (float) Math.hypot(x, y));
    a.setDuration(380); a.addListener(new android.animation.AnimatorListenerAdapter() { @Override public void onAnimationEnd(android.animation.Animator z) { end.run(); } }); a.start();
  }
  private void sleep(String id) { WebView w = open.remove(id); if (w != null) { stage.removeView(w); w.destroy(); } }
  private void bar() { bar.show(list, active, a -> go(a.id), this::edit, this::choose); }

  private WebView page(Account a) {
    WebView w = new WebView(this);
    WebViewCompat.setProfile(w, "acc-" + a.id); // must come first, before the page is used for anything
    WebSettings s = w.getSettings();
    s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setSupportMultipleWindows(true); s.setAllowFileAccess(false); s.setAllowContentAccess(false); s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
    WebViewCompat.getProfile(w).getCookieManager().setAcceptThirdPartyCookies(w, true); // sign-in windows need this
    w.setWebViewClient(new WebViewClient() {
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return r.isForMainFrame() && leave(a, r.getUrl()); }
      @Override public void doUpdateVisitedHistory(WebView v, String url, boolean again) { if (v == open.get(a.id) && a.mine(url)) { a.url = url; save(); } }
      @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
        // Android stopped this page, usually to free memory. Load it again if you were looking at it.
        if (v == popped) shut(); else { sleep(a.id); if (a.id.equals(active)) go(a.id); }
        return true;
      }
    });
    w.setWebChromeClient(new WebChromeClient() {
      @Override public void onProgressChanged(WebView v, int p) { if (v == open.get(active)) busy.setProgress(p == 100 ? 0 : p); }
      @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> done, FileChooserParams p) {
        if (files != null) files.onReceiveValue(null); files = done;
        try { startActivityForResult(p.createIntent(), 1); return true; } catch (ActivityNotFoundException e) { files = null; return false; }
      }
      @Override public boolean onCreateWindow(WebView v, boolean dialog, boolean byYou, Message m) { if (!byYou) return false; pop(a, m); return true; }
      @Override public void onCloseWindow(WebView v) { if (v == popped) shut(); }
    });
    return w;
  }
  /** True when the link does not belong to this account. Ordinary links open in your browser; anything odd is dropped. */
  private boolean leave(Account a, Uri u) {
    if (a.mine(u.toString())) return false;
    if ("https".equals(u.getScheme())) try { startActivity(new Intent(Intent.ACTION_VIEW, u).addCategory(Intent.CATEGORY_BROWSABLE)); } catch (ActivityNotFoundException e) { say("No browser found"); }
    return true;
  }
  /** Sign-in windows use the same login as the account that opened them. */
  private void pop(Account a, Message m) {
    shut();
    popped = page(a); popup = new Dialog(this, android.R.style.Theme_Material_Light_NoActionBar); popup.setContentView(popped);
    popup.setOnDismissListener(d -> { if (popped != null) { popped.destroy(); popped = null; } popup = null; });
    popup.show(); ((WebView.WebViewTransport) m.obj).setWebView(popped); m.sendToTarget();
  }
  private void shut() { if (popup != null) popup.dismiss(); }

  private void choose() {
    String[] names = new String[Account.SERVICES.length]; for (int i = 0; i < names.length; i++) names[i] = Account.SERVICES[i][1];
    new AlertDialog.Builder(this).setTitle("Add an account").setItems(names, (d, i) -> ask("Name this account", names[i], n -> add(n, Account.SERVICES[i][0]))).show();
  }
  private void edit(Account a) {
    new AlertDialog.Builder(this).setTitle(a.name).setItems(new String[]{"Go to start page", "Reload", "Paste a sign-in link", "Rename", "Remove account"}, (d, i) -> {
      if (i == 0) { go(a.id); open.get(a.id).loadUrl(a.home()); }
      if (i == 1) { go(a.id); open.get(a.id).reload(); }
      if (i == 2) ask("Paste the link from your email", "", u -> { if (a.mine(u)) { go(a.id); open.get(a.id).loadUrl(u); } else say("That is not a " + a.about()[1] + " link"); });
      if (i == 3) ask("Rename", a.name, n -> { a.name = n; bar(); save(); });
      if (i == 4) new AlertDialog.Builder(this).setTitle("Remove " + a.name + "?").setMessage("This signs it out on this phone.").setPositiveButton("Remove", (x, y) -> remove(a)).setNegativeButton("Cancel", null).show();
    }).show();
  }
  void remove(Account a) {
    Profile p = ProfileStore.getInstance().getProfile("acc-" + a.id);
    sleep(a.id); list.remove(a);
    if (p != null) { p.getCookieManager().removeAllCookies(null); p.getCookieManager().flush(); p.getWebStorage().deleteAllData(); }
    active = ""; if (list.isEmpty()) { note.setText("Press + to add an account."); bar(); save(); } else go(list.get(0).id);
  }
  private interface Said { void on(String s); }
  private void ask(String title, String was, Said ok) {
    EditText e = new EditText(this); e.setText(was); e.setSingleLine(); e.selectAll();
    FrameLayout f = new FrameLayout(this); f.setPadding(bar.dp(20), bar.dp(8), bar.dp(20), 0); f.addView(e);
    new AlertDialog.Builder(this).setTitle(title).setView(f).setPositiveButton("OK", (d, i) -> { String s = e.getText().toString().trim(); if (!s.isEmpty()) ok.on(s); }).setNegativeButton("Cancel", null).show(); e.requestFocus();
  }
  private void say(String s) { Toast.makeText(this, s, Toast.LENGTH_LONG).show(); }

  @Override protected void onActivityResult(int code, int result, Intent data) { if (code == 1 && files != null) { files.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result, data)); files = null; } }
  @SuppressWarnings("deprecation") @Override public void onBackPressed() { WebView w = open.get(active); if (w != null && w.canGoBack()) w.goBack(); else super.onBackPressed(); }
  @Override protected void onPause() { super.onPause(); for (WebView w : open.values()) w.onPause(); if (WebViewFeature.isFeatureSupported(WebViewFeature.MULTI_PROFILE)) for (Account a : list) { Profile p = ProfileStore.getInstance().getProfile("acc-" + a.id); if (p != null) p.getCookieManager().flush(); } }
  @Override protected void onResume() { super.onResume(); WebView w = open.get(active); if (w != null) w.onResume(); }
  @Override protected void onDestroy() { shut(); for (WebView w : open.values()) w.destroy(); open.clear(); super.onDestroy(); }
}
