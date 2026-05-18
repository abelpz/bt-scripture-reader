const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('producerDesktop', {
  isDesktop: true,
  pickFile: (options) => ipcRenderer.invoke('producer:pick-file', options),
  pickDirectory: (options) => ipcRenderer.invoke('producer:pick-directory', options),
  saveApk: (sourcePath) => ipcRenderer.invoke('producer:save-apk', sourcePath),
  showItemInFolder: (filePath) => ipcRenderer.invoke('producer:show-item-in-folder', filePath),
});
