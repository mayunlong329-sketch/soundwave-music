import { contextBridge, ipcRenderer } from 'electron'

const electronApi = {
  platform: process.platform,
  isElectron: true,
  window: {
    minimize: () => ipcRenderer.invoke('window:minimize'),
    toggleMaximize: () => ipcRenderer.invoke('window:toggle-maximize'),
    close: () => ipcRenderer.invoke('window:close'),
    isMaximized: () => ipcRenderer.invoke('window:is-maximized'),
    onMaximizedChange: (cb: (maximized: boolean) => void) => {
      const listener = (_event: Electron.IpcRendererEvent, maximized: boolean) => cb(maximized)
      ipcRenderer.on('window:maximized-change', listener)
      return () => ipcRenderer.removeListener('window:maximized-change', listener)
    },
  },
  local: {
    pickAudioFiles: () => ipcRenderer.invoke('dialog:pick-audio-files'),
    pickMusicFolder: () => ipcRenderer.invoke('dialog:pick-music-folder'),
    rescanFolder: (folderPath: string) => ipcRenderer.invoke('local:rescan-folder', folderPath),
    pickLrcFile: () => ipcRenderer.invoke('dialog:pick-lrc-file'),
  },
  store: {
    load: () => ipcRenderer.invoke('store:load'),
    save: (data: unknown) => ipcRenderer.invoke('store:save', data),
  },
  media: {
    onCommand: (cb: (command: 'toggle-play' | 'next-track' | 'prev-track') => void) => {
      const listener = (
        _event: Electron.IpcRendererEvent,
        command: 'toggle-play' | 'next-track' | 'prev-track'
      ) => cb(command)
      ipcRenderer.on('media:command', listener)
      return () => ipcRenderer.removeListener('media:command', listener)
    },
  },
}

contextBridge.exposeInMainWorld('soundwaveDesktop', electronApi)
