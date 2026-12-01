const { app, BrowserWindow, Tray, Menu, ipcMain, nativeImage, screen } = require('electron');
const path = require('path');

app.setAppUserModelId('com.windget.app');
if (!app.requestSingleInstanceLock()) app.quit();

let win, tray;
let alwaysOnTop = true;
function dockBounds(w, h) {
  const b = screen.getPrimaryDisplay().bounds;
  return { x: Math.round(b.x + (b.width - w) / 2), y: b.y, width: w, height: h };
}

// Anima largura/altura da janela com easing (a janela continua centralizada e colada no topo).
let animTimer;
function animateTo(w, h, animate = true) {
  if (!win || win.isDestroyed()) return;
  clearInterval(animTimer);
  const from = win.getBounds();
  if (!animate || (from.width === w && from.height === h)) { win.setBounds(dockBounds(w, h)); return; }
  const DURATION = 220, t0 = Date.now();
  const ease = t => 1 - Math.pow(1 - t, 3);   // easeOutCubic
  animTimer = setInterval(() => {
    if (!win || win.isDestroyed()) return clearInterval(animTimer);
    const t = Math.min(1, (Date.now() - t0) / DURATION), k = ease(t);
    win.setBounds(dockBounds(Math.round(from.width + (w - from.width) * k), Math.round(from.height + (h - from.height) * k)));
    if (t >= 1) clearInterval(animTimer);
  }, 8);
}

function createWindow() {
  win = new BrowserWindow({
    ...dockBounds(300, 40),
    frame: false, transparent: true, resizable: false, maximizable: false,
    // Sem botão na barra de tarefas: o app vive só na bandeja do sistema (ícone perto do relógio).
    fullscreenable: false, hasShadow: false, alwaysOnTop: true, skipTaskbar: true,
    backgroundColor: '#00000000',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, backgroundThrottling: false }
  });
  win.setAlwaysOnTop(true, 'floating');
  const speed = process.env.WINDGET_SPEED || '1';
  win.loadFile(path.join(__dirname, 'index.html'), { query: { speed } });
}

function toggleWindow() {
  if (win.isVisible()) win.hide(); else { win.show(); win.focus(); }
}

function buildMenu() {
  return Menu.buildFromTemplate([
    { label: 'Mostrar / ocultar', click: toggleWindow },
    { label: 'Sempre no topo', type: 'checkbox', checked: alwaysOnTop, click: i => { alwaysOnTop = i.checked; win.setAlwaysOnTop(alwaysOnTop, 'floating'); win.webContents.send('ontop', alwaysOnTop); } },
    { type: 'separator' },
    { label: 'Sair', click: () => app.quit() }
  ]);
}

app.whenReady().then(() => {
  createWindow();
  tray = new Tray(nativeImage.createEmpty());
  tray.setToolTip('Windget');
  tray.setContextMenu(buildMenu());
  tray.on('click', toggleWindow);

  ipcMain.on('resize', (_e, w, h, animate) => animateTo(Math.round(w), Math.round(h), animate !== false));
  ipcMain.on('opacity', (_e, v) => { if (win) win.setOpacity(Math.min(1, Math.max(0.3, Number(v) || 1))); });
  ipcMain.on('ontop', (_e, v) => { alwaysOnTop = !!v; win.setAlwaysOnTop(alwaysOnTop, 'floating'); tray.setContextMenu(buildMenu()); });
  ipcMain.on('hide', () => win.hide());
  ipcMain.on('quit', () => app.quit());
  ipcMain.on('attention', () => {
    if (!win.isVisible()) win.showInactive();
    win.setAlwaysOnTop(true, 'screen-saver');
    setTimeout(() => {
      if (win && !win.isDestroyed()) win.setAlwaysOnTop(alwaysOnTop, 'floating');
    }, 6000);
  });
  ipcMain.on('icon', (_e, dataUrl, tip) => {
    const img = nativeImage.createFromDataURL(dataUrl);
    tray.setImage(img.resize({ width: 16, height: 16 }));
    if (tip) tray.setToolTip(tip.slice(0, 120));
  });
});

app.on('second-instance', () => { if (win) { win.show(); win.focus(); } });
app.on('window-all-closed', () => app.quit());
