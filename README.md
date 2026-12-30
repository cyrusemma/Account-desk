# Account Desk for Android: a small test

This finds out one thing: can several AI accounts stay signed in side by side in one Android app? It is unofficial and separate from the Windows app on the `main` branch.

- Tap **+** to add a Claude, ChatGPT or Gemini account. Tap an account to switch. Hold it to rename, reload, paste a sign-in link or remove it.
- Every account has its own *WebView profile*, a separate set of cookies on your phone. The app never sees your passwords.
- Two chats stay open at once. The others sleep and reload, to save memory.
- The app tells websites honestly that it is an app. Some services, Google above all, may refuse to sign you in here. The app does not try to get round that.

It needs Android 8 or newer with an up-to-date Android System WebView.
