import {
  app,
  BrowserWindow,
  dialog,
  globalShortcut,
  ipcMain,
  protocol,
  session,
  shell,
} from 'electron'
import fs from 'node:fs'
import fsp from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { Readable } from 'node:stream'
import { parseFile } from 'music-metadata'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const AUDIO_EXTENSIONS = new Set([
  '.mp3',
  '.flac',
  '.wav',
  '.ogg',
  '.m4a',
  '.aac',
  '.opus',
  '.webm',
  '.wma',
])

const MIME_BY_EXT: Record<string, string> = {
  '.mp3': 'audio/mpeg',
  '.flac': 'audio/flac',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
  '.opus': 'audio/opus',
  '.webm': 'audio/webm',
  '.wma': 'audio/x-ms-wma',
}

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'soundwave-local',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      stream: true,
      corsEnabled: true,
    },
  },
])

let mainWindow: BrowserWindow | null = null

interface ScannedLocalTrack {
  id: string
  title: string
  artist: string
  album: string
  duration: number
  filePath: string
  streamUrl: string
  artwork?: string
  lrcText?: string
  format?: string
  bitrate?: number
}

function encodeLocalPathToUrl(filePath: string): string {
  const b64 = Buffer.from(filePath, 'utf8').toString('base64url')
  return `soundwave-local://media/${b64}`
}

function decodeLocalUrlToPath(requestUrl: string): string | null {
  try {
    const u = new URL(requestUrl)
    const token = u.pathname.replace(/^\/+/, '')
    if (!token) return null
    return Buffer.from(token, 'base64url').toString('utf8')
  } catch {
    return null
  }
}

async function readTextWithEncodingFallback(filePath: string): Promise<string | undefined> {
  try {
    const buf = await fsp.readFile(filePath)
    const utf8 = new TextDecoder('utf-8', { fatal: true })
    try {
      return utf8.decode(buf)
    } catch {
      try {
        const gbk = new TextDecoder('gb18030')
        return gbk.decode(buf)
      } catch {
        return buf.toString('utf8')
      }
    }
  } catch {
    return undefined
  }
}

async function parseLocalAudioFile(filePath: string): Promise<ScannedLocalTrack | null> {
  try {
    const ext = path.extname(filePath).toLowerCase()
    if (!AUDIO_EXTENSIONS.has(ext)) return null

    const baseName = path.basename(filePath, ext)
    let title = baseName
    let artist = '未知艺术家'
    let album = '本地音乐'
    let duration = 0
    let artwork: string | undefined
    let bitrate: number | undefined

    if (baseName.includes(' - ')) {
      const [maybeArtist, ...rest] = baseName.split(' - ')
      if (maybeArtist.trim() && rest.join(' - ').trim()) {
        artist = maybeArtist.trim()
        title = rest.join(' - ').trim()
      }
    }

    try {
      const metadata = await parseFile(filePath, { duration: true })
      if (metadata.common.title) title = metadata.common.title
      if (metadata.common.artist) artist = metadata.common.artist
      if (metadata.common.album) album = metadata.common.album
      if (metadata.format.duration) duration = Math.round(metadata.format.duration)
      if (metadata.format.bitrate) bitrate = Math.round(metadata.format.bitrate / 1000)

      const picture = metadata.common.picture?.[0]
      if (picture && picture.data.length > 0 && picture.data.length < 2_500_000) {
        const mime = picture.format || 'image/jpeg'
        artwork = `data:${mime};base64,${Buffer.from(picture.data).toString('base64')}`
      }
    } catch {
      // Fallback to filename metadata when audio headers are non-standard
    }

    const lrcCandidate = path.join(path.dirname(filePath), `${baseName}.lrc`)
    let lrcText: string | undefined
    if (fs.existsSync(lrcCandidate)) {
      lrcText = await readTextWithEncodingFallback(lrcCandidate)
    }

    return {
      id: `local:${Buffer.from(filePath).toString('base64url').slice(0, 48)}`,
      title,
      artist,
      album,
      duration,
      filePath,
      streamUrl: encodeLocalPathToUrl(filePath),
      artwork,
      lrcText,
      format: ext.replace('.', '').toUpperCase(),
      bitrate,
    }
  } catch {
    return null
  }
}

async function collectAudioFilesRecursively(dirPath: string, maxFiles = 500): Promise<string[]> {
  const results: string[] = []

  async function walk(current: string): Promise<void> {
    if (results.length >= maxFiles) return
    let entries: fs.Dirent[]
    try {
      entries = await fsp.readdir(current, { withFileTypes: true })
    } catch {
      return
    }

    for (const entry of entries) {
      if (results.length >= maxFiles) break
      const fullPath = path.join(current, entry.name)
      if (entry.isDirectory()) {
        if (!entry.name.startsWith('.')) {
          await walk(fullPath)
        }
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase()
        if (AUDIO_EXTENSIONS.has(ext)) {
          results.push(fullPath)
        }
      }
    }
  }

  await walk(dirPath)
  return results
}

function getStorePath(): string {
  return path.join(app.getPath('userData'), 'soundwave-store.json')
}

function registerLocalAudioProtocol(): void {
  protocol.handle('soundwave-local', async (request) => {
    const filePath = decodeLocalUrlToPath(request.url)
    if (!filePath || !fs.existsSync(filePath)) {
      return new Response('Not Found', { status: 404 })
    }

    const stat = await fsp.stat(filePath)
    const fileSize = stat.size
    const ext = path.extname(filePath).toLowerCase()
    const contentType = MIME_BY_EXT[ext] || 'application/octet-stream'
    const rangeHeader = request.headers.get('range')

    const commonHeaders: Record<string, string> = {
      'Content-Type': contentType,
      'Accept-Ranges': 'bytes',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'no-cache',
    }

    if (rangeHeader) {
      const match = /bytes=(\d*)-(\d*)/.exec(rangeHeader)
      if (match) {
        const start = match[1] ? Number.parseInt(match[1], 10) : 0
        const end = match[2] ? Math.min(Number.parseInt(match[2], 10), fileSize - 1) : fileSize - 1
        if (start >= fileSize || start > end) {
          return new Response(null, {
            status: 416,
            headers: { 'Content-Range': `bytes */${fileSize}` },
          })
        }
        const chunkSize = end - start + 1
        const nodeStream = fs.createReadStream(filePath, { start, end })
        const webStream = Readable.toWeb(nodeStream) as ReadableStream
        return new Response(webStream, {
          status: 206,
          headers: {
            ...commonHeaders,
            'Content-Range': `bytes ${start}-${end}/${fileSize}`,
            'Content-Length': String(chunkSize),
          },
        })
      }
    }

    const nodeStream = fs.createReadStream(filePath)
    const webStream = Readable.toWeb(nodeStream) as ReadableStream
    return new Response(webStream, {
      status: 200,
      headers: {
        ...commonHeaders,
        'Content-Length': String(fileSize),
      },
    })
  })
}

function setupAudioCorsPassthrough(): void {
  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    const responseHeaders = { ...(details.responseHeaders || {}) }
    const contentTypeKey = Object.keys(responseHeaders).find(
      (k) => k.toLowerCase() === 'content-type'
    )
    const contentType = contentTypeKey ? String(responseHeaders[contentTypeKey]?.[0] || '') : ''

    const isAudioOrStream =
      contentType.includes('audio/') ||
      contentType.includes('application/ogg') ||
      contentType.includes('application/octet-stream') ||
      details.resourceType === 'media'

    if (isAudioOrStream) {
      delete responseHeaders['access-control-allow-origin']
      delete responseHeaders['Access-Control-Allow-Origin']
      responseHeaders['Access-Control-Allow-Origin'] = ['*']
      responseHeaders['Access-Control-Expose-Headers'] = ['Content-Length, Content-Range']
    }

    callback({ responseHeaders })
  })
}

function createWindow(): void {
  const isMac = process.platform === 'darwin'
  const iconPath = path.join(__dirname, '..', 'build', 'icon.png')

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 960,
    minHeight: 640,
    title: '声浪音乐 SoundWave',
    backgroundColor: '#111113',
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    frame: isMac,
    titleBarStyle: isMac ? 'hiddenInset' : 'hidden',
    trafficLightPosition: isMac ? { x: 16, y: 18 } : undefined,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  })

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://') || url.startsWith('http://')) {
      void shell.openExternal(url)
    }
    return { action: 'deny' }
  })

  mainWindow.on('maximize', () => {
    mainWindow?.webContents.send('window:maximized-change', true)
  })
  mainWindow.on('unmaximize', () => {
    mainWindow?.webContents.send('window:maximized-change', false)
  })

  const devServerUrl = process.env.VITE_DEV_SERVER_URL
  if (devServerUrl) {
    void mainWindow.loadURL(devServerUrl)
  } else {
    void mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))
  }
}

function registerIpcHandlers(): void {
  ipcMain.handle('window:minimize', () => {
    mainWindow?.minimize()
  })

  ipcMain.handle('window:toggle-maximize', () => {
    if (!mainWindow) return false
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize()
      return false
    }
    mainWindow.maximize()
    return true
  })

  ipcMain.handle('window:close', () => {
    mainWindow?.close()
  })

  ipcMain.handle('window:is-maximized', () => {
    return mainWindow?.isMaximized() ?? false
  })

  ipcMain.handle('dialog:pick-audio-files', async () => {
    if (!mainWindow) return []
    const res = await dialog.showOpenDialog(mainWindow, {
      title: '导入本地音乐文件',
      properties: ['openFile', 'multiSelections'],
      filters: [
        {
          name: '音频文件',
          extensions: ['mp3', 'flac', 'wav', 'ogg', 'm4a', 'aac', 'opus', 'wma'],
        },
      ],
    })
    if (res.canceled || res.filePaths.length === 0) return []
    const parsed = await Promise.all(res.filePaths.map(parseLocalAudioFile))
    return parsed.filter((item): item is ScannedLocalTrack => item !== null)
  })

  ipcMain.handle('dialog:pick-music-folder', async () => {
    if (!mainWindow) return { folder: null, tracks: [] }
    const res = await dialog.showOpenDialog(mainWindow, {
      title: '选择本地音乐文件夹',
      properties: ['openDirectory'],
    })
    if (res.canceled || res.filePaths.length === 0) {
      return { folder: null, tracks: [] }
    }
    const folder = res.filePaths[0]
    const audioFiles = await collectAudioFilesRecursively(folder)
    const tracks: ScannedLocalTrack[] = []
    for (const file of audioFiles) {
      const parsed = await parseLocalAudioFile(file)
      if (parsed) tracks.push(parsed)
    }
    return { folder, tracks }
  })

  ipcMain.handle('local:rescan-folder', async (_event, folderPath: string) => {
    if (!folderPath || !fs.existsSync(folderPath)) return []
    const audioFiles = await collectAudioFilesRecursively(folderPath)
    const tracks: ScannedLocalTrack[] = []
    for (const file of audioFiles) {
      const parsed = await parseLocalAudioFile(file)
      if (parsed) tracks.push(parsed)
    }
    return tracks
  })

  ipcMain.handle('dialog:pick-lrc-file', async () => {
    if (!mainWindow) return null
    const res = await dialog.showOpenDialog(mainWindow, {
      title: '导入歌词文件 (.lrc)',
      properties: ['openFile'],
      filters: [{ name: 'LRC 歌词文件', extensions: ['lrc', 'txt'] }],
    })
    if (res.canceled || res.filePaths.length === 0) return null
    return readTextWithEncodingFallback(res.filePaths[0])
  })

  ipcMain.handle('store:load', async () => {
    try {
      const storeFile = getStorePath()
      if (!fs.existsSync(storeFile)) return null
      const raw = await fsp.readFile(storeFile, 'utf8')
      return JSON.parse(raw)
    } catch {
      return null
    }
  })

  ipcMain.handle('store:save', async (_event, data: unknown) => {
    try {
      const storeFile = getStorePath()
      await fsp.mkdir(path.dirname(storeFile), { recursive: true })
      await fsp.writeFile(storeFile, JSON.stringify(data, null, 2), 'utf8')
      return true
    } catch {
      return false
    }
  })
}

function registerMediaShortcuts(): void {
  const shortcuts: Array<[string, string]> = [
    ['MediaPlayPause', 'toggle-play'],
    ['MediaNextTrack', 'next-track'],
    ['MediaPreviousTrack', 'prev-track'],
  ]
  for (const [accelerator, action] of shortcuts) {
    try {
      globalShortcut.register(accelerator, () => {
        mainWindow?.webContents.send('media:command', action)
      })
    } catch {
      // Ignore shortcut conflicts on desktop environments that reserve media keys
    }
  }
}

app.whenReady().then(() => {
  registerLocalAudioProtocol()
  setupAudioCorsPassthrough()
  registerIpcHandlers()
  createWindow()
  registerMediaShortcuts()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('will-quit', () => {
  globalShortcut.unregisterAll()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
