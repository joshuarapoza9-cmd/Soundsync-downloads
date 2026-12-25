
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("soundSyncWindows", {
  getMediaSessions: () =>
    ipcRenderer.invoke("windows-media:get-sessions"),

  onMediaSessionsChanged: (callback) => {
    if (typeof callback !== "function") return;

    const listener = (_event, sessions) => callback(sessions);

    ipcRenderer.on("windows-media-sessions", listener);

    return () => {
      ipcRenderer.removeListener("windows-media-sessions", listener);
    };
  }
});
