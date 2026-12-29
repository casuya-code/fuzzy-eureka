/* Optional Electron desktop shell for Flipbook Studio (Queue item 56).
   Loads the same offline web app from ./web (staged by scripts/stage_desktop.js), keeps
   nodeIntegration off, forwards native .flipbook.json opens to the page, and supports
   multiple project windows (File > New Window). Run `npm start` inside desktop/electron. */
'use strict';
const { app, BrowserWindow, Menu, dialog, shell } = require('electron');
const fs = require('fs');
const path = require('path');

const WEB_INDEX = path.join(__dirname, 'web', 'index.html');
let pendingOpenPath = null;

function isProjectPath(p) {
  return typeof p === 'string' && /\.flipbook\.json$/i.test(p);
}

function projectFromArgv(argv) {
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a || a.startsWith('-')) continue;
    if (isProjectPath(a) && fs.existsSync(a)) return path.resolve(a);
  }
  return null;
}

function sendProjectFile(win, filePath) {
  if (!win || win.isDestroyed() || !filePath) return;
  fs.readFile(filePath, 'utf8', (err, text) => {
    if (err) {
      dialog.showErrorBox('Could not open project', err.message || String(err));
      return;
    }
    win.webContents.send('shell:open-project', { name: path.basename(filePath), text });
    if (win.isMinimized()) win.restore();
    win.focus();
  });
}

function queueProjectFile(win, filePath) {
  if (!win || !filePath) return;
  if (win.webContents.isLoading()) {
    win.webContents.once('did-finish-load', () => sendProjectFile(win, filePath));
  } else {
    sendProjectFile(win, filePath);
  }
}

function createWindow(filePath) {
  const win = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 960,
    minHeight: 640,
    backgroundColor: '#16202b',
    title: 'Flipbook Studio',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false
    }
  });
  win.once('ready-to-show', () => win.show());
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith('file://')) {
      event.preventDefault();
      if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    }
  });
  win.loadFile(WEB_INDEX);
  if (filePath) queueProjectFile(win, filePath);
  return win;
}

function focusedOrNewWindow() {
  const win = BrowserWindow.getFocusedWindow() || BrowserWindow.getAllWindows()[0];
  return win && !win.isDestroyed() ? win : createWindow(null);
}

function openProjectDialog() {
  const win = focusedOrNewWindow();
  const picked = dialog.showOpenDialogSync(win, {
    title: 'Open Flipbook project',
    properties: ['openFile'],
    filters: [
      { name: 'Flipbook projects', extensions: ['flipbook.json', 'json'] },
      { name: 'All files', extensions: ['*'] }
    ]
  });
  if (picked && picked[0]) queueProjectFile(win, picked[0]);
}

function buildMenu() {
  const isMac = process.platform === 'darwin';
  const template = [
    ...(isMac ? [{ role: 'appMenu' }] : []),
    {
      label: 'File',
      submenu: [
        { label: 'New Window', accelerator: 'CmdOrCtrl+Shift+N', click: () => createWindow(null) },
        { label: 'Open Project…', accelerator: 'CmdOrCtrl+O', click: openProjectDialog },
        { type: 'separator' },
        ...(isMac ? [{ role: 'close' }] : [{ role: 'quit' }])
      ]
    },
    { role: 'editMenu' },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'forceReload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' }
      ]
    },
    { role: 'windowMenu' },
    {
      role: 'help',
      submenu: [
        { label: 'Flipbook Studio on GitHub', click: () => shell.openExternal('https://github.com/') }
      ]
    }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', (_event, argv) => {
    const file = projectFromArgv(argv) || pendingOpenPath;
    pendingOpenPath = null;
    const win = BrowserWindow.getFocusedWindow() || BrowserWindow.getAllWindows()[0];
    if (win) {
      if (file) queueProjectFile(win, file);
      if (win.isMinimized()) win.restore();
      win.focus();
    } else {
      createWindow(file);
    }
  });

  app.on('open-file', (event, filePath) => {
    event.preventDefault();
    if (app.isReady()) {
      const win = BrowserWindow.getFocusedWindow() || BrowserWindow.getAllWindows()[0];
      if (win) queueProjectFile(win, filePath);
      else createWindow(filePath);
    } else {
      pendingOpenPath = filePath;
    }
  });

  app.whenReady().then(() => {
    if (!fs.existsSync(WEB_INDEX)) {
      dialog.showErrorBox('Flipbook Studio desktop', 'Web assets are not staged. Run "npm run stage" first.');
      app.quit();
      return;
    }
    buildMenu();
    const initial = pendingOpenPath || projectFromArgv(process.argv);
    pendingOpenPath = null;
    createWindow(initial);
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow(null);
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
