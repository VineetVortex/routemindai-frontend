import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'

const url = 'http://localhost:5173/'
async function alreadyRunning() {
  try {
    const response = await fetch(url + 'src/main.jsx', {
      signal: AbortSignal.timeout(2500), redirect: 'error',
    })
    if (!response.ok) return false
    const entry = await response.text()
    return ['/src/Access.jsx', '/src/industrial.css', '/src/App.jsx'].every(part => entry.includes(part))
  } catch {
    return false
  }
}

if (await alreadyRunning()) {
  console.log('RouteMindAI is already running at ' + url)
} else {
  const require = createRequire(import.meta.url)
  const cli = join(dirname(require.resolve('vite/package.json')), 'bin', 'vite.js')
  const vite = spawn(process.execPath, [cli, ...process.argv.slice(2), '--strictPort'], { stdio: 'inherit' })
  vite.on('exit', code => { process.exitCode = code ?? 1 })
}
