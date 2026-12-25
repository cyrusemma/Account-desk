# Account Desk

All your Claude, ChatGPT and Gemini accounts in one window, each with its own login. You can add any other website too.

This is an unofficial personal project. It is not made or endorsed by Anthropic, OpenAI or Google. Their names and logos belong to them; the app shows each site's own icon, as a browser tab does.

To run it, install Node.js, then:

```bash
npm install
```

```bash
npm start
```

## Install it on Windows

Download `Account-Desk-Setup.exe` from the [latest release](https://github.com/cyrusemma/Account-desk/releases/latest) and open it. It installs for your Windows user only, adds a desktop shortcut and starts the app.

Your accounts are kept in `%APPDATA%\Account Desk`, apart from the app itself, so installing a new version does not sign you out.

After that, the app updates itself: it downloads a new release in the background and shows **Restart to update**. This works because the releases are public: the app holds no GitHub password.

## Release a new version

Raise `version` in `package.json`, then commit and push to `main`.

GitHub then tests the app on a Windows computer, builds the installer, tries it, and publishes the release. The recipe is `.github/workflows/release.yml`.

## How it works

| File | Its job |
| --- | --- |
| `main.js` | Runs the app: the window, one browser view per account, saving, safety rules |
| `lib.js` | Small helpers with no window, such as what each service looks like and whether a link really belongs to it |
| `preload.js` | The bridge: the only actions the sidebar may ask `main.js` to do |
| `ui.html`, `ui.js` | The title bar, sidebar, dashboard, settings and clips you see and click |
| `fan.html`, `fan.css`, `fan.js` | The bubbles that spring out when the sidebar is tucked away |
| `fx.html`, `fx.js` | The dust, pixels and fade when you switch accounts |
| `note.html`, `note.css`, `note.js` | The pop-up after you copy something |
| `ui.css`, `themes.css`, `motion.css` | The shared layout, one block per theme, and everything that moves |
| `test/` | Opens the real app against a fake website and checks it |
| `build/` | The app icon, and the look of the installer |
| `.github/workflows/release.yml` | Tests the app and builds the Windows installer on GitHub |

One idea holds it together: every account gets its own Electron *session partition*, a separate set of cookies on your computer. That is why four logins can live side by side. The app never sees your passwords, and your account list stays on your computer.

The **Dashboard** button (Ctrl+0) shows a card per account with your note, recent chats, Claude Code sessions and projects. It reads the titles already listed in the side menu of pages you open, and keeps them only on your computer.

**Clips** (Ctrl+Shift+K) holds text you want to carry from one account to another. Copy something in a chat and press **Keep**. Then open another account, choose one or more clips and paste them, or drag one in. The app only looks at the clipboard right after you copy inside an account, keeps nothing unless you ask, and never presses send. Kept clips are encrypted by Windows and stay on this computer.

**Settings** (Ctrl+,) has the themes, colours, sidebar size, movement, clips and updates.

## Learn from the history

Read the commits from oldest to newest. Each one is a version that runs, with a message saying what was added and why. They were arranged into steps for learning, after the first version was working.

To try an old step, copy its commit id and run:

```bash
git checkout COMMIT_ID
```

Then `npm install` and `npm start`. To come back to the latest version:

```bash
git checkout main
```

## Known limits

- Google may refuse sign-in inside apps like this. Use Claude's email sign-in, then **Link** for the link in the email. Gemini needs a Google sign-in, so it may not work for everyone.
- Automatic names and dashboard cards read parts of claude.ai, chatgpt.com and gemini.google.com that are not official APIs. If they change, name accounts with **Edit**.
- The installer is not code-signed, so Windows may warn when you open it.
