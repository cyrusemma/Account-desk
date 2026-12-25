const { app, BaseWindow, WebContentsView } = require('electron');

// Tests can point this at a fake website instead.
const HOME = process.env.DESK_HOME || 'https://claude.ai/';

app.whenReady().then(() => {
  const win = new BaseWindow({ width: 1280, height: 820, title: 'Account Desk' });

  // A WebContentsView is a browser tab without the browser around it.
  const view = new WebContentsView();
  win.contentView.addChildView(view);
  view.webContents.loadURL(HOME);

  // The view does not resize by itself, so match it to the window.
  const layout = () => {
    const [width, height] = win.getContentSize();
    view.setBounds({ x: 0, y: 0, width, height });
  };
  win.on('resize', layout);
  layout();
});

app.on('window-all-closed', () => app.quit());
