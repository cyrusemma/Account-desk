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

**If Windows says "Windows protected your PC":** this is a free hobby project without a paid signing certificate, so Windows does not know who made it. Click **More info**, then **Run anyway**. Only do this with a file you downloaded from this project's own releases page. Windows normally asks once, not again when the app updates itself.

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
| `dash.js`, `dash.css` | The dashboard: the core, the accounts around it and the question box |
| `fan.html`, `fan.css`, `fan.js` | The bubbles that spring out when the sidebar is tucked away |
| `fx.html`, `fx.js` | The ripple, dust, pixels and fade when you switch accounts |
| `note.html`, `note.css`, `note.js` | The pop-up after you copy something |
| `ui.css`, `themes.css`, `motion.css` | The shared layout, one block per theme, and everything that moves |
| `mark.js`, `face.js` | The app's icon, drawn from code, and the living taskbar icon |
| `talk.js`, `talkpage.js`, `talk.css` | Talk: the rules, the page and its look |
| `test/` | Opens the real app against a fake website and checks it |
| `build/` | The app icon, and the look of the installer |
| `.github/workflows/release.yml` | Tests the app and builds the Windows installer on GitHub |

One idea holds it together: every account gets its own Electron *session partition*, a separate set of cookies on your computer. That is why four logins can live side by side. The app never sees your passwords, and your account list stays on your computer.

**Who is busy.** The account you are in has a soft glow. An account that is writing an answer beats, even in the background, and gets a green dot when its answer is ready. The line under each name shows the last message. To do this the app looks at the chats you have open every two seconds. The last message is only shown, never saved.

The **Dashboard** button (Ctrl+0) puts every account around a core on one screen, with the newest activity on the left and the chosen account on the right: your note, recent chats, Claude Code sessions and projects. Click an account to look at it, double-click to open it. Type in the box to find a chat, or to ask an account something: the app opens a new chat there and types your question in, and you press Enter to send it.

Press **Brain** at the top of the dashboard to see everything as a hologram: a 3D brain of light that you can see through, floating and slowly turning. Drag to turn it, hold Shift (or the right button) and drag to move it, and scroll to zoom. The shape is a real human brain with its real parts, and each part has a job:

| Part | Job | For |
|---|---|---|
| Frontal lobe | Planner | plans, decisions, next steps |
| Motor strip | Builder | code, fixes, making things work |
| Parietal lobe | Analyst | numbers, budgets, comparing |
| Language areas | Writer | messages, posts, translations |
| Temporal lobe | Researcher | finding out, explaining, studying |
| Occipital lobe | Designer | pictures, colours, how things look |
| Cerebellum | Checker | finding mistakes, testing |

One of your accounts does each job, and the part takes that account's colour. Click a part to read about it or to choose another account for it. Type a question with **Ask the brain** chosen, and the part that fits lights up, with the word that decided it. The question is typed into that account and you press Enter, as always. The choice is made on your computer from the words alone.

Inside are your accounts, folders and chats. Chats about the same thing are joined, even across Claude, ChatGPT and Gemini. Click a chat to open it, or a white circle to see everything about that topic. Light runs softly along the channels all the time, and brighter in the part whose account is writing. The big white lights are real messages: an account is writing, Talk is carrying an answer across, or your question is on its way. Only the titles of your chats are used. Nothing is drawn while you are not looking, and with animations off it stays still. A computer without 3D graphics shows the same brain as dots.

**Agents.** The **Agents** tab lists the helpers planned for the app: a main agent that hands out the work, the seven jobs above, and a photo editor, a video editor, an influencer, a social media manager and a desktop helper. Click one to fly into its part of the brain. Its job sheet opens as folders: what it can do, what it asks you first, what it must not do, which of your chats belong to it, and the pages the sheet was written from. You can add your own lines. The **Researcher** is the first one that works; the others are job sheets for now.

**The Researcher at work.** Open it under **Agents** and press **Give it a job**. It searches the web, reads pages, and can save notes in a folder. You see every step, and it asks you before it opens a new website or saves a file.

- It runs on [Claude Code](https://code.claude.com/docs/en/setup), a program from Anthropic that you install and sign in to yourself. It needs a paid Claude plan or an API key, and jobs count towards that. Account Desk never sees the login.
- It can only use one folder (**Documents, Account Desk, Researcher**, unless you choose another). It cannot run programs, and it cannot read or change anything outside that folder.
- Your question, the files it reads in that folder and the pages it opens go to Anthropic. Account Desk does not save the conversation.
- It works only when you start it, one job at a time. It stops when you press **Stop**, when you close the app, or when your account reaches its limit.

**Talk to it.** Press the microphone beside the question box, or Ctrl+Shift+M from anywhere in the app, and speak. When you pause, your words appear, the brain shows which part gets them, and they are typed into that account. You press Enter to send. When the answer is complete, the app reads the start of it to you (you can turn that off in Settings). You can also say "What's going on?", "Open Work", "Ask Work to write a poem" or "Stop".

The first time, it asks to download 124 MB, once. After that it understands you without internet. Your voice never leaves your computer and is never saved. It understands English, and like all such programs it mishears sometimes, so read the words before you press Enter.

**Settings, Accounts** is where you rename, reorder, recolour, give an icon or picture to, and remove accounts. A right-click on an account in the sidebar goes straight there.

The dashboard reads the titles already listed in the side menu of pages you open, and keeps them only on your computer.

**Talk** (Ctrl+Shift+L) lets your accounts pass answers to each other. Choose two to five Claude, ChatGPT or Gemini accounts in the order they should speak, type a topic, and choose how many messages before it stops (4 unless you change it, never more than 10). You see each message before it goes anywhere and can change it. The app opens that account's chat and types it in, and you press Enter. When the answer is finished, it is prepared for the next account, marked as a quote from another AI. Stop is in the title bar the whole time.

What to know about Talk: what one AI says goes to the next AI's company, so be careful with work accounts. Nothing that is said is saved by the app. It never types over something you have half typed, and it stops and tells you if an account is signed out, at its limit, showing a security check or too slow. The app never presses send, but it does read answers from the page, and the services have rules about automated use, so use it with accounts you would not mind losing access to.

**The taskbar icon** takes the colour of the account you are in, with the service's logo on a small badge. It blinks when you switch, looks around while an answer is being written, and shows how many answers are ready. You can switch this off in Settings, Look, Movement. The pictures are drawn once and then only swapped, so this is light work.

**When an answer is ready** and you are in another program, Windows shows a notification. Click it to go to that account. It names the account and never shows what the answer says.

**Find on page** (Ctrl+F) searches the open chat. Enter goes to the next match, Shift+Enter to the one before. It finds what the page has loaded, so in a very long chat scroll up first to load the older messages.

**Back up your setup** in Settings, General. It saves your account names, colours, notes, pictures, order and settings to a file, and loads them on another computer. Logins are never in the file, so you sign in again there. Loading adds to what you have and removes nothing.

**Kind to small computers.** Each open account is a whole web page in memory, so an account you have not used for 30 minutes goes to sleep and wakes where you left it. It stays awake while it writes, has an answer you have not seen, plays sound, or holds something you typed. When memory runs low this happens after 10 minutes. You can change it in Settings, General. In the background the app looks at your chats less often, and on a computer without working graphics hardware the animations stay off by themselves. It needs Windows 10 or 11, 64-bit.

**Clips** (Ctrl+Shift+K) holds text you want to carry from one account to another. Copy something in a chat and press **Keep**. Then open another account, choose one or more clips and paste them, or drag one in. The app only looks at the clipboard right after you copy inside an account, keeps nothing unless you ask, and never presses send. Kept clips are encrypted by Windows and stay on this computer.

**Settings** (Ctrl+,) has the themes, colours, sidebar size, movement, clips and updates.

**Clear glass** is a theme that lets your desktop show through the sidebar and edges of the window. A slider sets how clear it is, and the glass can be light or dark. Your chats stay solid, because they are the real websites. It needs Windows 11 (22H2 or newer). On other computers the glass lies over the account's colour or picture.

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
- Automatic names and dashboard lists read parts of claude.ai, chatgpt.com and gemini.google.com that are not official APIs. If they change, name accounts yourself in Settings, Accounts. The busy and ready marks may also stop until the app is updated.
- The installer is not code-signed, so Windows may warn when you open it.
