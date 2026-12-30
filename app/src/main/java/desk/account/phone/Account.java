package desk.account.phone;

import org.json.JSONObject;

/** One account: a name, a colour, a service, and a login of its own. */
class Account {
  // Name, first page, and the sites that belong to the service. Other links open in the normal browser.
  static final String[][] SERVICES = {
    {"claude", "Claude", "https://claude.ai/", "claude.ai", "claude.com", "anthropic.com"},
    {"chatgpt", "ChatGPT", "https://chatgpt.com/", "chatgpt.com", "openai.com"},
    {"gemini", "Gemini", "https://gemini.google.com/app", "google.com"}};
  // Pages the services send you to while you sign in.
  static final String[] SIGN_IN = {"accounts.google.com", "accounts.youtube.com", "appleid.apple.com", "login.live.com", "login.microsoftonline.com", "challenges.cloudflare.com"};
  static final int[] COLORS = {0xffff8a6e, 0xff8fe0c0, 0xff7cc6ff, 0xffffd23f, 0xffc9a7ff, 0xffff9fcb};
  static String fake; // the tests put their own small website here

  String id, name, service, url;
  int color;

  Account(String id, String name, String service, int color, String url) { this.id = id; this.name = name; this.service = service; this.color = color; this.url = url; }
  static Account from(JSONObject o) { return new Account(o.optString("id"), o.optString("name"), o.optString("service"), o.optInt("color"), o.optString("url")); }
  JSONObject json() throws org.json.JSONException { return new JSONObject().put("id", id).put("name", name).put("service", service).put("color", color).put("url", url); }

  String[] about() { for (String[] s : SERVICES) if (s[0].equals(service)) return s; return SERVICES[0]; }
  String home() { return fake != null ? fake : about()[2]; }

  /** Does this address belong inside this account? */
  boolean mine(String address) {
    if (fake != null && address.startsWith(fake)) return true;
    android.net.Uri u = android.net.Uri.parse(address);
    String h = u.getHost();
    if (h == null || !"https".equals(u.getScheme())) return false;
    h = h.toLowerCase(java.util.Locale.ROOT);
    for (String s : SIGN_IN) if (h.equals(s)) return true;
    String[] a = about();
    for (int i = 3; i < a.length; i++) if (h.equals(a[i]) || h.endsWith("." + a[i])) return true;
    return false;
  }
}
