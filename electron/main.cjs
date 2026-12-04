const { app, BrowserWindow, session } = require('electron');
const express = require('express');
const fs = require('fs');
const path = require('path');
const { attachSqlApiRoutes } = require('../server/sqlApi.cjs');

let localServer = null;
let mainWindow = null;

function startLocalSqlServer(distDir, dbFilePath) {
  return new Promise((resolve, reject) => {
    const expressApp = express();
    expressApp.use(express.json({ limit: '5mb' }));

    attachSqlApiRoutes(expressApp, dbFilePath);

    expressApp.use(express.static(distDir));
    expressApp.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output tidak ditemukan.');
      }
    });

    const server = expressApp.listen(4173, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, port: addr.port });
    });

    server.on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        const fallback = expressApp.listen(0, '127.0.0.1', () => {
          const addr = fallback.address();
          resolve({ server: fallback, port: addr.port });
        });
        fallback.on('error', reject);
      } else {
        reject(err);
      }
    });
  });
}

async function createWindow() {
  const distDir = path.join(__dirname, '..', 'dist');
  const dbFilePath = path.join(app.getPath('userData'), 'timbangnusa.db');
  const { server, port } = await startLocalSqlServer(distDir, dbFilePath);
  localServer = server;

  // Enable Web Serial RS-232 permissions for weighbridge indicator hardware
  session.defaultSession.setPermissionCheckHandler((_webContents, permission) => {
    if (permission === 'serial') return true;
    return true;
  });

  session.defaultSession.setDevicePermissionHandler((details) => {
    if (details.deviceType === 'serial') return true;
    return false;
  });

  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    title: 'TimbangNusa — Sistem Jembatan Timbang SQL',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.webContents.session.on('select-serial-port', (event, portList, _webContents, callback) => {
    event.preventDefault();
    if (portList && portList.length > 0) {
      callback(portList[0].portId);
    } else {
      callback('');
    }
  });

  await mainWindow.loadURL(`http://127.0.0.1:${port}`);
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (localServer) {
    localServer.close();
    localServer = null;
  }
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
