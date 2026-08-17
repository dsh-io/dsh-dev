import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawn, type ChildProcess } from 'node:child_process'
import chokidar from 'chokidar'
import { resolveDsh } from '../dsh/detect.js'
import { buildOverlayFile } from './overlay.js'

export function readPluginId(projectDir: string): string {
  const pkgPath = path.join(projectDir, 'package.json')
  if (!fs.existsSync(pkgPath)) {
    throw new Error('Not a dsh plugin project. Run dsh-dev scaffold first.')
  }
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8')) as {
    name?: string
    dsh?: { bundle?: { id?: string; patch?: string } }
  }
  if (pkg.dsh?.bundle?.id) return pkg.dsh.bundle.id
  if (pkg.name?.startsWith('dsh-')) return pkg.name.slice(4)
  throw new Error('Not a dsh plugin project. Run dsh-dev scaffold first.')
}

export function openBrowser(url: string): void {
  const cmd: [string, string[]] =
    process.platform === 'darwin'
      ? ['open', [url]]
      : process.platform === 'win32'
        ? ['start', [url]]
        : ['xdg-open', [url]]
  try {
    const child = spawn(cmd[0], cmd[1], { stdio: 'ignore', detached: true })
    child.unref()
  } catch {
    // Browser opening is best-effort; the URL is always printed.
  }
}

export interface DevSession {
  stop: () => Promise<void>
}

export async function runDev(projectDir: string): Promise<DevSession> {
  readPluginId(projectDir)
  const entry = path.join(projectDir, 'src/index.ts')
  if (!fs.existsSync(entry)) {
    throw new Error(`Plugin entry not found: ${entry}. Build it first (pnpm build).`)
  }
  const resolution = await resolveDsh()
  const overlayDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-dev-overlay-'))
  const overlayFile = await buildOverlayFile(
    readPluginId(projectDir),
    entry,
    overlayDir,
  )

  const child: ChildProcess = spawn(resolution.cmd, [...resolution.args, 'web', '--patch', overlayFile], {
    stdio: 'inherit',
    shell: resolution.shell,
  })

  console.log('dsh web UI: http://127.0.0.1:3080')
  console.log('Watching src/ for changes...')

  const watcher = chokidar.watch(path.join(projectDir, 'src'), { ignoreInitial: true })
  watcher.on('all', (_event, file) => {
    console.log(`Changed ${path.relative(projectDir, file)}. Reloading plugin...`)
    const stamp = new Date().toISOString()
    fs.appendFileSync(overlayFile, `# touched ${stamp}\n`)
  })

  let stopped = false
  const cleanup = () => {
    if (stopped) return
    stopped = true
    void watcher.close()
    if (child.exitCode === null && child.signalCode === null) child.kill()
  }
  child.on('exit', cleanup)
  process.once('exit', cleanup)

  return {
    stop: async () => {
      cleanup()
      await fs.promises.rm(overlayDir, { recursive: true, force: true })
    },
  }
}