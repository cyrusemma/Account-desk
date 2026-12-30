package desk.account.phone;

import android.animation.ValueAnimator;
import android.content.Context;
import android.graphics.*;
import android.view.*;
import android.widget.*;
import java.util.List;

/** The row of accounts at the bottom. The highlight flows from one to the next like a drop of water. */
class Bar extends HorizontalScrollView {
  interface Tap { void on(Account a); }
  private final LinearLayout row;
  private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
  private float left = -1, right = -1;
  private ValueAnimator flow;
  private View picked;

  Bar(Context c) {
    super(c);
    setHorizontalScrollBarEnabled(false);
    row = new LinearLayout(c) {
      @Override protected void dispatchDraw(Canvas g) {
        if (left >= 0) {
          float wide = picked == null ? right - left : Math.max(1, (right - left) / picked.getWidth()), h = getHeight(), pad = dp(7) + Math.min(dp(5), dp(4) * (wide - 1));
          g.drawRoundRect(left, pad, right, h - pad, h / 2, h / 2, paint);
        }
        super.dispatchDraw(g);
      }
    };
    row.setWillNotDraw(false); row.setGravity(Gravity.CENTER_VERTICAL); row.setPadding(dp(8), 0, dp(8), 0);
    addView(row, new LayoutParams(LayoutParams.WRAP_CONTENT, LayoutParams.MATCH_PARENT));
  }
  int dp(float n) { return Math.round(n * getResources().getDisplayMetrics().density); }

  void show(List<Account> list, String active, Tap open, Tap edit, Runnable add) {
    boolean same = row.getChildCount() == list.size() + 1;
    for (int i = 0; same && i < list.size(); i++) same = (list.get(i).id + list.get(i).name).equals(row.getChildAt(i).getTag());
    if (!same) {
      row.removeAllViews();
      for (Account a : list) {
        LinearLayout b = new LinearLayout(getContext());
        b.setTag(a.id + a.name); b.setGravity(Gravity.CENTER_VERTICAL); b.setPadding(dp(8), 0, dp(16), 0); b.setContentDescription(a.name + ", " + a.about()[1]);
        TextView k = text(a.name.isEmpty() ? "?" : a.name.substring(0, a.name.offsetByCodePoints(0, 1)).toUpperCase(), 16, true);
        android.graphics.drawable.GradientDrawable d = new android.graphics.drawable.GradientDrawable(); d.setColor(a.color); d.setCornerRadius(dp(11)); k.setBackground(d); k.setGravity(Gravity.CENTER);
        LinearLayout words = new LinearLayout(getContext()); words.setOrientation(LinearLayout.VERTICAL); words.setPadding(dp(9), 0, 0, 0);
        words.addView(text(a.name, 14, true)); words.addView(text(a.about()[1], 12, false));
        b.addView(k, new LinearLayout.LayoutParams(dp(36), dp(36))); b.addView(words);
        b.setOnClickListener(v -> open.on(a)); b.setOnLongClickListener(v -> { edit.on(a); return true; });
        row.addView(b, new LinearLayout.LayoutParams(-2, -1));
      }
      TextView plus = text("+", 26, false); plus.setGravity(Gravity.CENTER); plus.setContentDescription("Add account"); plus.setOnClickListener(v -> add.run());
      row.addView(plus, new LinearLayout.LayoutParams(dp(52), -1));
    }
    int at = -1; for (int i = 0; i < list.size(); i++) if (list.get(i).id.equals(active)) at = i;
    if (at < 0) { left = -1; picked = null; row.invalidate(); return; }
    View to = row.getChildAt(at); int color = list.get(at).color;
    post(() -> move(to, color));
  }

  private void move(View to, int color) {
    if (to.getParent() == null) return;
    boolean first = left < 0;
    if (picked == to && !first && flow != null) return;
    picked = to; paint.setColor(soft(color));
    if (flow != null) flow.cancel();
    float a = left, b = right, x = to.getLeft(), y = to.getRight();
    smoothScrollTo(Math.max(0, (int) (x + y) / 2 - getWidth() / 2), 0);
    if (first) { left = x; right = y; row.invalidate(); return; }
    // The front edge hurries ahead and the back edge catches up, which stretches the drop on its way.
    flow = ValueAnimator.ofFloat(0, 1); flow.setDuration(460); flow.setInterpolator(null);
    flow.addUpdateListener(f -> { float t = (float) f.getAnimatedValue(), fast = ease(Math.min(1, t * 1.7f)), slow = ease(Math.max(0, t * 1.45f - .45f)); boolean on = x > a; left = a + (x - a) * (on ? slow : fast); right = b + (y - b) * (on ? fast : slow); row.invalidate(); });
    flow.start(); // Android itself skips this when animations are turned off in its settings
  }
  private static float ease(float t) { return 1 - (float) Math.pow(1 - t, 3); }
  private static int soft(int c) { return Color.rgb(mix(Color.red(c)), mix(Color.green(c)), mix(Color.blue(c))); }
  private static int mix(int v) { return Math.round(v * .5f + 255 * .5f); }
  private TextView text(String s, int size, boolean bold) { TextView t = new TextView(getContext()); t.setText(s); t.setTextSize(size); t.setTextColor(0xff141210); t.setSingleLine(); t.setMaxWidth(dp(130)); t.setEllipsize(android.text.TextUtils.TruncateAt.END); if (bold) t.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL)); return t; }
}
