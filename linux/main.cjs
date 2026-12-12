const { app, BrowserWindow, Menu, shell } = require('electron');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

app.setName('Jogo de Ludo');

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
}

let mainWindow = null;
let httpServer = null;
let closeDatabaseFn = null;

function resolveDataDir() {
  const dataHome = process.env.XDG_DATA_HOME || path.join(os.homedir(), '.local', 'share');
  const dir = path.join(dataHome, 'jogo-ludo');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

async function startEmbeddedServer() {
  const dataDir = resolveDataDir();
  if (!process.env.LUDO_DB_PATH) {
    process.env.LUDO_DB_PATH = path.join(dataDir, 'ludo.sqlite');
  }
  process.env.LUDO_WEB_DIST = path.join(__dirname, 'build', 'web');
  process.env.NODE_ENV = 'production';
  process.env.LUDO_HOST = '127.0.0.1';

  const serverModuleUrl = pathToFileURL(
    path.join(__dirname, 'build', 'server', 'api', 'server.js')
  ).href;
  const dbModuleUrl = pathToFileURL(
    path.join(__dirname, 'build', 'server', 'database', 'db.js')
  ).href;

  const serverMod = await import(serverModuleUrl);
  const dbMod = await import(dbModuleUrl);
  closeDatabaseFn = dbMod.closeDatabase;

  return new Promise((resolve, reject) => {
    const server = serverMod.startServer(0, '127.0.0.1');
    server.once('listening', () => {
      httpServer = server;
      const addr = server.address();
      if (!addr || typeof addr === 'string') {
        reject(new Error('Porta HTTP inválida do servidor embarcado.'));
        return;
      }
      resolve(addr.port);
    });
    server.once('error', reject);
  });
}

function buildMenu() {
  const template = [
    {
      label: 'Jogo',
      submenu: [
        {
          label: 'Alternar tela cheia',
          accelerator: 'F11',
          click: () => {
            if (mainWindow) {
              mainWindow.setFullScreen(!mainWindow.isFullScreen());
            }
          },
        },
        {
          label: 'Recarregar',
          accelerator: 'CmdOrCtrl+R',
          click: () => {
            if (mainWindow) {
              mainWindow.reload();
            }
          },
        },
        { type: 'separator' },
        {
          label: 'Sair',
          accelerator: 'CmdOrCtrl+Q',
          click: () => app.quit(),
        },
      ],
    },
    {
      label: 'Ajuda',
      submenu: [
        {
          label: 'Repositório no GitHub',
          click: () => {
            void shell.openExternal('https://github.com/rafaelmendoncadev/jogo-ludo');
          },
        },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function createWindow(port) {
  const iconPath = path.join(__dirname, 'jogo-ludo.png');
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 900,
    minHeight: 680,
    title: 'Jogo de Ludo',
    backgroundColor: '#0C1A1E',
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  void mainWindow.loadURL(`http://127.0.0.1:${port}/`);
  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

app.whenReady().then(async () => {
  try {
    const port = await startEmbeddedServer();

    if (process.env.LUDO_SMOKE_TEST === '1') {
      const res = await fetch(`http://127.0.0.1:${port}/api/health`);
      const health = await res.json();
      const playersRes = await fetch(`http://127.0.0.1:${port}/api/players`);
      const players = await playersRes.json();
      console.log(
        JSON.stringify({
          smokeTest: 'ok',
          port,
          health,
          playersCount: Array.isArray(players) ? players.length : 0,
        })
      );
      app.quit();
      return;
    }

    buildMenu();
    createWindow(port);
  } catch (err) {
    console.error('[electron] Falha ao iniciar Jogo de Ludo:', err);
    app.exit(1);
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => {
  try {
    if (closeDatabaseFn) closeDatabaseFn();
  } catch {
    // Ignore shutdown errors
  }
  try {
    if (httpServer) httpServer.close();
  } catch {
    // Ignore shutdown errors
  }
});
