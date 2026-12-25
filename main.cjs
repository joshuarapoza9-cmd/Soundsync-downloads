
const { app, BrowserWindow, shell, ipcMain } = require("electron");
const { Worker } = require("node:worker_threads");
const path = require("node:path");

app.setAppUserModelId("com.soundsync.desktop");

let mediaWorker;
let latestSessions = [];

function startMediaWorker() {
  if (process.platform !== "win32") return;

  mediaWorker = new Worker(path.join(__dirname, "media-worker.cjs"));

  mediaWorker.on("message", (message) => {
    if (message.type === "sessions") {
      latestSessions = message.sessions || [];

      for (const win of BrowserWindow.getAllWindows()) {
        win.webContents.send("windows-media-sessions", latestSessions);
      }
    }

    if (message.type === "error") {
      console.error("SoundSync media monitor:", message.message);
    }
  });

  mediaWorker.on("error", (error) => {
    console.error("Media worker error:", error);
  });
}

ipcMain.handle("windows-media:get-sessions", () => latestSessions);

function createWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 960,
    minHeight: 640,
    autoHideMenuBar: true,
    backgroundColor: "#090b14",
    icon: path.join(__dirname, "icons", "soundsync.ico"),
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true
    }
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("http://") || url.startsWith("https://")) {
      shell.openExternal(url);
    }
    return { action: "deny" };
  });

  win.loadFile(path.join(__dirname, "index.html"));
}

app.whenReady().then(() => {
  startMediaWorker();
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("before-quit", () => {
  if (mediaWorker) mediaWorker.terminate();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
