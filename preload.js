const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  selectMaterial: () => ipcRenderer.invoke('select-material'),
  loadConfig: () => ipcRenderer.invoke('load-config'),
  saveConfig: (cfg) => ipcRenderer.invoke('save-config', cfg),
  // 控制台用：向特效层发事件 / 推配置
  emitEvent: (payload) => ipcRenderer.send('fx-event', payload),
  pushConfig: (cfg) => ipcRenderer.send('fx-config', cfg),
  // 特效层用：锁链空格钩子
  lockStart: () => ipcRenderer.send('lock-start'),
  lockEnd: () => ipcRenderer.send('lock-end'),
  // 特效层用：接收主进程转发的事件
  listen: (channel, cb) => {
    const allowed = ['fx-event', 'fx-config', 'lock-press', 'lock-esc'];
    if (allowed.includes(channel)) ipcRenderer.on(channel, (_e, ...args) => cb(_e, ...args));
  },
  quit: () => ipcRenderer.send('quit-app')
});
