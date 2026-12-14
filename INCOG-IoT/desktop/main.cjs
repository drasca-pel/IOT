const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const http = require('http');
const https = require('https');

function requestDevice({url, method='GET', headers={}, body}) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const lib = parsed.protocol === 'https:' ? https : http;
    const req = lib.request(parsed, {method, headers, timeout: 5000}, res => {
      let data=''; res.setEncoding('utf8'); res.on('data', c => data += c);
      res.on('end', () => {
        let parsedData; try { parsedData = JSON.parse(data); } catch { parsedData = {raw:data}; }
        if (res.statusCode < 200 || res.statusCode >= 300) return reject(new Error(`HTTP ${res.statusCode}`));
        resolve(parsedData);
      });
    });
    req.on('timeout', () => req.destroy(new Error('Device request timed out')));
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}
ipcMain.handle('incog:request', (_event, args) => requestDevice(args));
function createWindow() {
  const win = new BrowserWindow({width:1280,height:850,minWidth:360,minHeight:600,backgroundColor:'#080d18',
    webPreferences:{preload:path.join(__dirname,'preload.cjs'),contextIsolation:true,nodeIntegration:false}});
  win.loadFile(path.join(__dirname,'../app/index.html'));
}
app.whenReady().then(() => { createWindow(); app.on('activate',()=>{if(BrowserWindow.getAllWindows().length===0)createWindow();}); });
app.on('window-all-closed',()=>{if(process.platform!=='darwin')app.quit();});
