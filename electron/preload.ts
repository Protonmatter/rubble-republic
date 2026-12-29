import { contextBridge, ipcRenderer } from 'electron';
contextBridge.exposeInMainWorld('rr', { platform: process.platform, host: (p: number) => ipcRenderer.invoke('host', p), stop: () => ipcRenderer.invoke('stop'), quit: () => ipcRenderer.send('quit'), fullscreen: () => undefined });
