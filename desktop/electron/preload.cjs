/* Sandboxed preload bridge for the optional Electron shell.
   Only exposes a tiny read-only desktop marker and a project-file open callback. */
'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('__desktopShell', {
  isDesktop: true,
  platform: process.platform,
  onOpenProject: (callback) => {
    if (typeof callback !== 'function') return;
    ipcRenderer.on('shell:open-project', (_event, payload) => {
      if (payload && typeof payload.text === 'string') callback({ name: String(payload.name || 'project.flipbook.json'), text: payload.text });
    });
  }
});
