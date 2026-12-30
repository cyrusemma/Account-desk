package desk.account.phone;

import static org.junit.Assert.*;
import android.content.Context;
import android.webkit.WebView;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import androidx.test.uiautomator.UiDevice;
import java.io.*;
import java.net.*;
import java.util.concurrent.*;
import java.util.function.Function;
import org.junit.*;
import org.junit.runner.RunWith;

/** Real app, fake website. No real account is ever used. */
@RunWith(AndroidJUnit4.class)
public class PhoneTest {
  static ServerSocket site;
  final Context app = InstrumentationRegistry.getInstrumentation().getTargetContext();
  ActivityScenario<Main> s;

  @BeforeClass public static void serve() throws Exception {
    site = new ServerSocket(0, 50, InetAddress.getByName("localhost"));
    Thread t = new Thread(() -> { while (true) try (Socket c = site.accept()) {
      BufferedReader r = new BufferedReader(new InputStreamReader(c.getInputStream())); String l; while ((l = r.readLine()) != null && !l.isEmpty()) { }
      byte[] b = "<title>Fake</title><meta name=viewport content='width=device-width'><h1>Fake chat</h1>".getBytes();
      c.getOutputStream().write(("HTTP/1.1 200 OK\r\nContent-Type: text/html\r\nContent-Length: " + b.length + "\r\nConnection: close\r\n\r\n").getBytes()); c.getOutputStream().write(b);
    } catch (IOException e) { if (site.isClosed()) return; } }); t.setDaemon(true); t.start();
  }
  @Before public void fresh() { app.getSharedPreferences("accounts", 0).edit().clear().commit(); Account.fake = null; }
  @After public void shut() { if (s != null) s.close(); Account.fake = null; }

  <T> T on(Function<Main, T> f) { Object[] o = new Object[1]; s.onActivity(m -> o[0] = f.apply(m)); @SuppressWarnings("unchecked") T t = (T) o[0]; return t; }
  String js(String code) throws Exception { CompletableFuture<String> r = new CompletableFuture<>(); on(m -> { m.open.get(m.active).evaluateJavascript(code, r::complete); return 0; }); return r.get(10, TimeUnit.SECONDS); }
  void ready() throws Exception { for (int i = 0; i < 80; i++) { if (js("document.title+document.readyState").equals("\"Fakecomplete\"")) return; Thread.sleep(250); } fail("The page did not load"); }
  void shot(String n) { UiDevice.getInstance(InstrumentationRegistry.getInstrumentation()).takeScreenshot(new File(app.getExternalFilesDir(null), n + ".png")); }

  @Test public void loginsStayApart() throws Exception {
    Account.fake = "http://localhost:" + site.getLocalPort() + "/";
    s = ActivityScenario.launch(Main.class);
    String one = on(m -> m.add("Work", "claude").id); ready(); js("document.cookie='who=one; max-age=9999';localStorage.who='one'");
    String two = on(m -> m.add("Home", "claude").id); ready();
    assertEquals("The second account must not see the first login", "\"/undefined\"", js("document.cookie+'/'+localStorage.who"));
    js("document.cookie='who=two; max-age=9999';localStorage.who='two'");
    on(m -> { m.go(one); return 0; }); ready(); assertEquals("\"who=one/one\"", js("document.cookie+'/'+localStorage.who"));
    // A third account puts the longest unused one to sleep. It comes back signed in.
    on(m -> m.add("Ideas", "chatgpt").id); ready(); assertEquals(2, (int) on(m -> m.open.size())); assertNull(on(m -> m.open.get(two)));
    on(m -> { m.go(two); return 0; }); ready(); assertEquals("\"who=two/two\"", js("document.cookie+'/'+localStorage.who"));
    // Closing and opening the app keeps accounts and logins.
    s.close(); s = ActivityScenario.launch(Main.class); ready(); assertEquals(3, (int) on(m -> m.list.size())); assertEquals(two, on(m -> m.active)); assertEquals("\"who=two/two\"", js("document.cookie+'/'+localStorage.who"));
    // Removing one leaves the others alone.
    on(m -> { m.remove(m.find(two)); return 0; }); ready(); assertEquals(one, on(m -> m.active)); assertEquals("\"who=one/one\"", js("document.cookie+'/'+localStorage.who"));
  }
  @Test public void onlyItsOwnSites() {
    Account a = new Account("x", "x", "claude", 0, "");
    for (String u : new String[]{"https://claude.ai/new", "https://accounts.google.com/x", "https://api.anthropic.com/"}) assertTrue(u, a.mine(u));
    for (String u : new String[]{"http://claude.ai/", "https://claude.ai.evil.com/", "https://notclaude.ai/", "https://evil.com/?claude.ai", "intent://claude.ai/", "javascript:alert(1)", "https://claude.ai@evil.com/"}) assertFalse(u, a.mine(u));
  }
  /** Pictures of the real start pages, not signed in, to see how the services treat an app like this. */
  @Test public void picturesOfTheRealSites() throws Exception {
    s = ActivityScenario.launch(Main.class); Thread.sleep(1500); shot("0-start");
    String[][] list = {{"Work", "claude"}, {"Ideas", "chatgpt"}, {"Home", "gemini"}};
    for (int i = 0; i < 3; i++) { String[] x = list[i]; on(m -> m.add(x[0], x[1])); Thread.sleep(14000); shot((i + 1) + "-" + x[1]); System.out.println("PAGE " + x[1] + " " + js("location.host+' | '+document.title+' | '+document.body.innerText.slice(0,200)")); }
    on(m -> { m.go(m.list.get(0).id); return 0; }); Thread.sleep(170); shot("4-flow");
  }
}
