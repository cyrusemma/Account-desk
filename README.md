# Account Desk

All your Claude accounts in one window, each with its own login.

To run it, install Node.js, then:

```bash
npm install
```

```bash
npm start
```

## Make the Windows app

```bash
npm run pack
```

The finished app lands in `dist/`. Open `Account Desk.exe` inside it.

## How it works

| File | Its job |
| --- | --- |
| `main.js` | Runs the app: the window, one browser view per account, saving, safety rules |
| `lib.js` | Small helpers with no window, such as checking that a link is really claude.ai |
| `preload.js` | The bridge: the only actions the sidebar may ask `main.js` to do |
| `ui.html`, `ui.js` | The sidebar you see and click |
| `test/` | Opens the real app against a fake website and checks it |
| `pack.mjs` | Turns the code into a Windows app |

One idea holds it together: every account gets its own Electron *session partition*, a separate set of cookies on your computer. That is why four logins can live side by side. The app never sees your passwords, and your account list stays on your computer.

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

- Google may refuse sign-in inside apps like this. Use Claude's email sign-in, then **Paste link** for the link in the email.
- Automatic names read claude.ai addresses that are not an official API. If they change, name accounts with **Edit**.
- The Windows app is not code-signed, so Windows may warn the first time it opens.
