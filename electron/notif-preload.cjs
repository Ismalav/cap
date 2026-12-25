const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("notif", { recevoir: (f) => ipcRenderer.on("notif:donnees", (_e, d) => f(d)), action: (a) => ipcRenderer.send("notif:action", a) });
