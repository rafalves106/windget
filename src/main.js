const { app, BrowserWindow, Tray, Menu, ipcMain, nativeImage, screen, powerMonitor } = require('electron');
const path = require('path');
const { autoUpdater } = require('electron-updater');

app.setAppUserModelId('com.windget.app');
if (!app.requestSingleInstanceLock()) app.quit();

let win, tray;
let alwaysOnTop = true;

// ---------- Posição no topo (arrastável, em qualquer monitor) ----------
// dock = { displayId, frac }: monitor onde o widget está e onde fica o centro dele (0 = borda esquerda, 1 = direita).
const fs = require('fs');
const dockFile = () => path.join(app.getPath('userData'), 'dock.json');
let dock = { displayId: null, frac: 0.5 };
function loadDock() {
  try {
    const d = JSON.parse(fs.readFileSync(dockFile(), 'utf8'));
    if (Number.isFinite(d.frac)) dock = { displayId: d.displayId ?? null, frac: Math.min(1, Math.max(0, d.frac)) };
  } catch {}
}
function saveDock() { try { fs.writeFileSync(dockFile(), JSON.stringify(dock)); } catch {} }
function dockDisplay() {
  const all = screen.getAllDisplays();
  return all.find(d => d.id === dock.displayId) || screen.getPrimaryDisplay();
}
// Limite: a janela inteira sempre cabe dentro de UM monitor, nunca fica entre dois.
function clampX(d, cx, w) {
  const b = d.bounds;
  return Math.min(b.x + b.width - w / 2, Math.max(b.x + w / 2, cx));
}
function dockBounds(w, h) {
  const d = dockDisplay(), b = d.bounds;
  const cx = clampX(d, b.x + dock.frac * b.width, w);
  return { x: Math.round(cx - w / 2), y: b.y, width: w, height: h };
}
function applyDock(w, h) {
  const bounds = dockBounds(w, h);
  win.setBounds(bounds);
  if (win.getBounds().width !== w) win.setBounds(bounds);   // monitores com escalas diferentes: reaplica
}

// Arrasto: o renderer avisa início/fim; o main segue o cursor e encaixa no topo do monitor sob ele.
let dragTimer, dragOffset = 0;
function startDrag() {
  if (!win || win.isDestroyed()) return;
  clearInterval(animTimer);
  const wb = win.getBounds();
  dragOffset = screen.getCursorScreenPoint().x - (wb.x + wb.width / 2);
  clearInterval(dragTimer);
  dragTimer = setInterval(() => {
    if (!win || win.isDestroyed()) return clearInterval(dragTimer);
    const p = screen.getCursorScreenPoint();
    const d = screen.getDisplayNearestPoint(p);
    const w = win.getBounds().width, h = win.getBounds().height;
    const cx = clampX(d, p.x - dragOffset, w);
    dock = { displayId: d.id, frac: (cx - d.bounds.x) / d.bounds.width };
    applyDock(w, h);
  }, 8);
}
function endDrag() {
  if (!dragTimer) return;
  clearInterval(dragTimer); dragTimer = null;
  saveDock();
}
function resetDock() {
  dock = { displayId: null, frac: 0.5 };
  saveDock();
  if (win) { const b = win.getBounds(); applyDock(b.width, b.height); }
}

// ---------- Dias de funcionamento ----------
// days = dias da semana em que o widget abre sozinho (0 = domingo). override = { date, active }: ligar/desligar só no dia de hoje.
const schedFile = () => path.join(app.getPath('userData'), 'schedule.json');
let sched = { days: [1, 2, 3, 4, 5], override: null };
const dayKey = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
function loadSched() {
  try {
    const d = JSON.parse(fs.readFileSync(schedFile(), 'utf8'));
    if (Array.isArray(d.days)) sched.days = [...new Set(d.days.map(Number))].filter(x => x >= 0 && x <= 6).sort();
    if (d.override && typeof d.override.date === 'string') sched.override = { date: d.override.date, active: !!d.override.active };
  } catch {}
}
function saveSched() { try { fs.writeFileSync(schedFile(), JSON.stringify(sched)); } catch {} }
function scheduledToday() { return sched.days.includes(new Date().getDay()); }
function isActive() {
  return sched.override && sched.override.date === dayKey() ? sched.override.active : scheduledToday();
}
function schedInfo() {
  const manual = !!sched.override && sched.override.date === dayKey();
  return { days: sched.days, active: isActive(), scheduled: scheduledToday(), manual };
}
let lastActive;
// Aplica o estado atual: liga/desliga o widget só quando o estado muda (esconder à mão continua valendo).
function applySched(force) {
  const a = isActive();
  if (win && !win.isDestroyed() && (force || a !== lastActive)) { if (a) win.showInactive(); else win.hide(); }
  lastActive = a;
  if (tray) tray.setContextMenu(buildMenu());
  if (win && !win.isDestroyed()) win.webContents.send('schedule', schedInfo());
}
// Liga/desliga só hoje; se coincidir com o dia agendado, volta ao automático.
function setToday(active) {
  sched.override = active === scheduledToday() ? null : { date: dayKey(), active };
  saveSched(); applySched();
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
    show: false, frame: false, transparent: true, resizable: false, maximizable: false,
    // Sem botão na barra de tarefas: o app vive só na bandeja do sistema (ícone perto do relógio).
    fullscreenable: false, hasShadow: false, alwaysOnTop: true, skipTaskbar: true,
    backgroundColor: '#00000000',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, backgroundThrottling: false }
  });
  win.setAlwaysOnTop(true, 'floating');
  const speed = process.env.WINDGET_SPEED || '1';
  win.loadFile(path.join(__dirname, 'index.html'), { query: { speed } });
  win.once('ready-to-show', () => applySched(true));
}

function toggleWindow() {
  if (!isActive()) return tray.popUpContextMenu();   // dia desligado: abre o menu, onde dá para ligar hoje
  if (win.isVisible()) win.hide(); else { win.show(); win.focus(); }
}

// ---------- Atualização automática (Releases do GitHub) ----------
// Baixa sozinho em segundo plano e instala quando o app é fechado; o timer é salvo em disco e retoma depois.
let updateState = 'idle';   // idle | checking | downloading | ready | none | error
let updateVersion = '';
function setUpdate(state, version) {
  updateState = state; if (version) updateVersion = version;
  if (tray) tray.setContextMenu(buildMenu());
}
function checkForUpdates() {
  if (!app.isPackaged || updateState === 'checking' || updateState === 'downloading' || updateState === 'ready') return;
  setUpdate('checking');
  autoUpdater.checkForUpdates().catch(() => setUpdate('error'));
}
function initUpdater() {
  if (!app.isPackaged) return;
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on('update-available', info => setUpdate('downloading', info.version));
  autoUpdater.on('update-not-available', () => setUpdate('none'));
  autoUpdater.on('update-downloaded', info => setUpdate('ready', info.version));
  autoUpdater.on('error', () => setUpdate('error'));
  setTimeout(checkForUpdates, 15000);
  setInterval(checkForUpdates, 4 * 60 * 60 * 1000);
}
function updateMenuItem() {
  if (updateState === 'ready') return { label: `Reiniciar para atualizar (v${updateVersion})`, click: () => autoUpdater.quitAndInstall() };
  if (updateState === 'downloading') return { label: `Baixando v${updateVersion}…`, enabled: false };
  if (updateState === 'checking') return { label: 'Verificando atualizações…', enabled: false };
  return { label: updateState === 'none' ? 'Windget está atualizado' : updateState === 'error' ? 'Falha ao verificar — tentar de novo' : 'Verificar atualizações', enabled: app.isPackaged, click: checkForUpdates };
}

function buildMenu() {
  return Menu.buildFromTemplate([
    { label: 'Mostrar / ocultar', click: toggleWindow, enabled: isActive() },
    { label: isActive() ? 'Ativo hoje' : scheduledToday() ? 'Ativo hoje (desligado manualmente)' : 'Ligar hoje (fora dos dias agendados)', type: 'checkbox', checked: isActive(), click: i => setToday(i.checked) },
    { label: 'Sempre no topo', type: 'checkbox', checked: alwaysOnTop, click: i => { alwaysOnTop = i.checked; win.setAlwaysOnTop(alwaysOnTop, 'floating'); win.webContents.send('ontop', alwaysOnTop); } },
    { label: 'Centralizar no monitor principal', click: resetDock },
    { type: 'separator' },
    updateMenuItem(),
    { label: `Versão ${app.getVersion()}`, enabled: false },
    { type: 'separator' },
    { label: 'Sair', click: () => app.quit() }
  ]);
}

app.whenReady().then(() => {
  loadDock();
  loadSched();
  createWindow();
  // Monitor desligado/reposicionado ou resolução alterada: reencaixa no topo.
  const redock = () => { if (win && !win.isDestroyed() && !dragTimer) { const b = win.getBounds(); applyDock(b.width, b.height); } };
  screen.on('display-removed', redock);
  screen.on('display-added', redock);
  screen.on('display-metrics-changed', redock);
  tray = new Tray(nativeImage.createEmpty());
  tray.setToolTip('Windget');
  tray.setContextMenu(buildMenu());
  tray.on('click', toggleWindow);
  initUpdater();
  setInterval(() => applySched(), 30 * 1000);   // vira o dia → liga/desliga sozinho
  powerMonitor.on('resume', () => applySched());

  ipcMain.handle('schedule:get', schedInfo);
  ipcMain.on('schedule:days', (_e, days) => {
    if (!Array.isArray(days)) return;
    sched.days = [...new Set(days.map(Number))].filter(x => x >= 0 && x <= 6).sort();
    sched.override = null;   // mudou o agendamento: vale o novo padrão
    saveSched(); applySched();
  });
  ipcMain.on('schedule:today', (_e, v) => setToday(!!v));
  ipcMain.on('resize', (_e, w, h, animate) => animateTo(Math.round(w), Math.round(h), animate !== false));
  ipcMain.on('opacity', (_e, v) => { if (win) win.setOpacity(Math.min(1, Math.max(0.3, Number(v) || 1))); });
  ipcMain.on('ontop', (_e, v) => { alwaysOnTop = !!v; win.setAlwaysOnTop(alwaysOnTop, 'floating'); tray.setContextMenu(buildMenu()); });
  ipcMain.on('drag-start', startDrag);
  ipcMain.on('drag-end', endDrag);
  ipcMain.on('hide', () => win.hide());
  ipcMain.on('quit', () => app.quit());
  ipcMain.on('attention', () => {
    if (!isActive()) return;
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

app.on('second-instance', () => { if (win) { if (!isActive()) setToday(true); win.show(); win.focus(); } });
app.on('window-all-closed', () => app.quit());
