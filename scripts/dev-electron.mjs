import { spawn } from 'node:child_process'
import http from 'node:http'

const DEV_URL = 'http://localhost:5173'
const isWin = process.platform === 'win32'

function waitForServer(url, timeoutMs = 30000) {
  const start = Date.now()
  return new Promise((resolve, reject) => {
    const check = () => {
      http
        .get(url, (res) => {
          res.resume()
          resolve()
        })
        .on('error', () => {
          if (Date.now() - start > timeoutMs) {
            reject(new Error('Timed out waiting for Vite dev server'))
            return
          }
          setTimeout(check, 300)
        })
    }
    check()
  })
}

const vite = spawn(isWin ? 'npx.cmd' : 'npx', ['vite', '--port', '5173'], {
  stdio: 'inherit',
  shell: isWin,
})

await waitForServer(DEV_URL)

const electron = spawn(isWin ? 'npx.cmd' : 'npx', ['electron', '.'], {
  stdio: 'inherit',
  shell: isWin,
  env: {
    ...process.env,
    VITE_DEV_SERVER_URL: DEV_URL,
  },
})

electron.on('exit', (code) => {
  vite.kill()
  process.exit(code ?? 0)
})

process.on('SIGINT', () => {
  electron.kill()
  vite.kill()
  process.exit(0)
})
