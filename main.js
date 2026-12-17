const { app, BrowserWindow, ipcMain, dialog, screen, globalShortcut } = require('electron');
const path = require('path');
const fs = require('fs');

let overlayWin = null;
let panelWin = null;
let spaceRegistered = false;
const CONFIG_PATH = path.join(__dirname, 'config.json');

/* ============ 特效层：全屏透明置顶 + 鼠标穿透 ============ */
function createOverlay() {
  const { width, height } = screen.getPrimaryDisplay().bounds;
  overlayWin = new BrowserWindow({
    width, height,
    x: 0, y: 0,
    frame: false,
    transparent: true,
    resizable: false,
    movable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    hasShadow: false,
    show: false,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  overlayWin.setAlwaysOnTop(true, 'screen-saver');
  overlayWin.setFullScreen(true);
  overlayWin.loadFile('overlay.html');
  overlayWin.once('ready-to-show', () => overlayWin.show());
  overlayWin.setIgnoreMouseEvents(true, { forward: true });
}

/* ============ 控制台：常规窗口 16:9 可拉伸可拖动 亮色 ============ */
function createPanel() {
  panelWin = new BrowserWindow({
    width: 1280,
    height: 720,
    minWidth: 860,
    minHeight: 540,
    frame: true,
    resizable: true,
    title: '抖音直播互动特效台',
    backgroundColor: '#f5f7fb',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  panelWin.loadFile('panel.html');
  panelWin.once('ready-to-show', () => panelWin.show());
  panelWin.on('close', () => app.quit());
}

/* ============ X锁链：空格全局拦截 + 全屏锁鼠标 ============ */
function registerSpaceHook() {
  if (spaceRegistered) return;
  spaceRegistered = true;
  globalShortcut.register('Space', () => {
    if (overlayWin) overlayWin.webContents.send('lock-press');
  });
  globalShortcut.register('Escape', () => {
    if (overlayWin) overlayWin.webContents.send('lock-esc');
  });
  if (overlayWin) overlayWin.setIgnoreMouseEvents(false);
}
function unregisterSpaceHook() {
  if (!spaceRegistered) return;
  spaceRegistered = false;
  globalShortcut.unregister('Space');
  globalShortcut.unregister('Escape');
  if (overlayWin) overlayWin.setIgnoreMouseEvents(true, { forward: true });
}

/* ============ IPC ============ */
ipcMain.handle('select-material', async () => {
  const r = await dialog.showOpenDialog(panelWin, {
    title: '选择触发素材（可按住Ctrl多选，触发时随机播放一个）',
    properties: ['openFile', 'multiSelections'],
    filters: [
      { name: '素材文件', extensions: ['mp4', 'webm', 'gif', 'png', 'jpg', 'jpeg', 'webp'] },
      { name: '视频', extensions: ['mp4', 'webm'] },
      { name: '动图/图片', extensions: ['gif', 'png', 'jpg', 'jpeg', 'webp'] }
    ]
  });
  return r.canceled ? [] : r.filePaths;
});

// 控制台 → 特效层：事件转发
ipcMain.on('fx-event', (_e, payload) => {
  if (overlayWin) overlayWin.webContents.send('fx-event', payload);
});
// 控制台 → 特效层：配置推送
ipcMain.on('fx-config', (_e, cfg) => {
  if (overlayWin) overlayWin.webContents.send('fx-config', cfg);
});

ipcMain.on('lock-start', registerSpaceHook);
ipcMain.on('lock-end', unregisterSpaceHook);
ipcMain.on('quit-app', () => app.quit());

ipcMain.handle('load-config', () => {
  try { return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8')); }
  catch { return null; }
});
ipcMain.handle('save-config', (_e, cfg) => {
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(cfg, null, 2), 'utf-8');
  return true;
});

app.whenReady().then(() => {
  createOverlay();
  createPanel();
  globalShortcut.register('Control+Alt+Q', () => app.quit());
});
app.on('will-quit', () => globalShortcut.unregisterAll());
app.on('window-all-closed', () => app.quit());
