const { app, BrowserWindow, Menu, session, screen } = require('electron');
const http = require('http');
const fs = require('fs');
const path = require('path');

// Gaming & WebGL2 performance switches + full USB/Bluetooth HID controller support (PS4 DualShock 4, PS5 DualSense, Xbox)
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('enable-features', 'WebHID');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.fbx': 'application/octet-stream',
  '.bin': 'application/octet-stream',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.m4a': 'audio/mp4',
  '.wasm': 'application/wasm',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf'
};

function resolveGameRoot() {
  // Packaged app places game files in resources/game; dev mode runs from repo/desktop
  const packaged = path.join(process.resourcesPath || '', 'game');
  if (fs.existsSync(path.join(packaged, 'index.html'))) {
    return packaged;
  }
  const devRoot = path.resolve(__dirname, '..');
  if (fs.existsSync(path.join(devRoot, 'index.html'))) {
    return devRoot;
  }
  return __dirname;
}

function startLocalGameServer(gameRoot) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      try {
        const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
        const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
        const fullPath = path.resolve(gameRoot, rel);
        if (!fullPath.startsWith(gameRoot)) {
          res.writeHead(403);
          res.end('Forbidden');
          return;
        }
        fs.stat(fullPath, (err, stat) => {
          if (err || !stat.isFile()) {
            res.writeHead(404);
            res.end('Not found');
            return;
          }
          const ext = path.extname(fullPath).toLowerCase();
          const mime = MIME[ext] || 'application/octet-stream';
          const isCode = ext === '.html' || ext === '.js' || ext === '.css';
          res.writeHead(200, {
            'Content-Type': mime,
            'Content-Length': stat.size,
            'Cache-Control': isCode ? 'no-store' : 'public, max-age=3600',
            'Access-Control-Allow-Origin': '*'
          });
          fs.createReadStream(fullPath).pipe(res);
        });
      } catch (e) {
        res.writeHead(500);
        res.end('Server error');
      }
    });

    // Fixed localhost port preserves localStorage career saves across launches
    const FIXED_PORT = 47291;
    server.on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        server.listen(0, '127.0.0.1', () => {
          resolve({ server, port: server.address().port });
        });
      } else {
        reject(err);
      }
    });
    server.listen(FIXED_PORT, '127.0.0.1', () => {
      resolve({ server, port: FIXED_PORT });
    });
  });
}

let mainWindow = null;
let gameServer = null;

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(async () => {
    Menu.setApplicationMenu(null);

    // Allow pointer lock, fullscreen, audio, gamepad & HID permissions seamlessly
    session.defaultSession.setPermissionRequestHandler((_wc, _perm, cb) => cb(true));
    session.defaultSession.setPermissionCheckHandler(() => true);

    const gameRoot = resolveGameRoot();
    const started = await startLocalGameServer(gameRoot);
    gameServer = started.server;

    const wa = screen.getPrimaryDisplay().workAreaSize;
    const iconPath = path.join(__dirname, 'icon.ico');
    mainWindow = new BrowserWindow({
      title: 'Heli-Harvest',
      icon: fs.existsSync(iconPath) ? iconPath : undefined,
      width: wa.width || 1920,
      height: wa.height || 1080,
      minWidth: 1024,
      minHeight: 600,
      backgroundColor: '#0d141c',
      autoHideMenuBar: true,
      show: false,
      webPreferences: {
        contextIsolation: true,
        nodeIntegration: false,
        backgroundThrottling: false
      }
    });

    mainWindow.maximize();

    mainWindow.once('ready-to-show', () => {
      mainWindow.show();
    });

    const syncResize = () => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.executeJavaScript("window.dispatchEvent(new Event('resize'));").catch(() => {});
      }
    };
    mainWindow.webContents.on('did-finish-load', syncResize);
    mainWindow.on('maximize', syncResize);
    mainWindow.on('unmaximize', syncResize);
    mainWindow.on('enter-full-screen', syncResize);
    mainWindow.on('leave-full-screen', syncResize);

    // Allow clicking X / Alt+F4 to close immediately even if game.js has a beforeunload handler
    mainWindow.webContents.on('will-prevent-unload', (event) => {
      event.preventDefault();
    });

    mainWindow.webContents.on('before-input-event', (event, input) => {
      if (input.type !== 'keyDown') return;
      if (input.key === 'F11' || (input.alt && input.key === 'Enter')) {
        event.preventDefault();
        mainWindow.setFullScreen(!mainWindow.isFullScreen());
      } else if (input.key === 'F12') {
        event.preventDefault();
        mainWindow.webContents.toggleDevTools();
      } else if (input.key === 'F5') {
        event.preventDefault();
        mainWindow.webContents.reloadIgnoringCache();
      } else if (input.alt && input.key === 'F4') {
        event.preventDefault();
        if (mainWindow && !mainWindow.isDestroyed()) mainWindow.destroy();
      }
    });

    mainWindow.loadURL(`http://127.0.0.1:${started.port}/index.html`);

    mainWindow.on('closed', () => {
      mainWindow = null;
    });
  });

  app.on('window-all-closed', () => {
    if (gameServer) {
      try {
        if (typeof gameServer.closeAllConnections === 'function') gameServer.closeAllConnections();
        gameServer.close();
      } catch (_) {}
      gameServer = null;
    }
    app.exit(0);
  });
}
