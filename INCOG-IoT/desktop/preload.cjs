const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('incogNative', {
  request: args => ipcRenderer.invoke('incog:request', args)
});
