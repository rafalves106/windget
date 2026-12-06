const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('windget', {
  resize: (w, h, animate) => ipcRenderer.send('resize', w, h, animate),
  setOpacity: v => ipcRenderer.send('opacity', v),
  setOnTop: v => ipcRenderer.send('ontop', v),
  onOnTop: cb => ipcRenderer.on('ontop', (_e, v) => cb(v)),
  setIcon: (url, tip) => ipcRenderer.send('icon', url, tip),
  attention: () => ipcRenderer.send('attention'),
  dragStart: () => ipcRenderer.send('drag-start'),
  dragEnd: () => ipcRenderer.send('drag-end'),
  getSchedule: () => ipcRenderer.invoke('schedule:get'),
  setScheduleDays: d => ipcRenderer.send('schedule:days', d),
  setActiveToday: v => ipcRenderer.send('schedule:today', v),
  onSchedule: cb => ipcRenderer.on('schedule', (_e, v) => cb(v)),
  hide: () => ipcRenderer.send('hide'),
  quit: () => ipcRenderer.send('quit')
});
