import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawn } from 'node:child_process'
import YAML from 'yaml'
import { resolveDsh } from '../dsh/detect.js'
import { readPluginId } from '../dev/index.js'
import { buildOverlayFile } from '../dev/overlay.js'

export function validateManifest(pkg: unknown, projectDir: string): string[] {
  const problems: string[] = []
  const p = pkg as {
    name?: unknown
    main?: unknown
    dsh?: { bundle?: { patch?: unknown } }
  }
  if (typeof p.name !== 'string' || p.name.length === 0) {
    problems.push('package.json: missing string "name"')
  }
  if (typeof p.main !== 'string' || p.main.length === 0) {
    problems.push('package.json: missing string "main"')
  }
  const patch = p.dsh?.bundle?.patch
  if (typeof patch !== 'string' || patch.length === 0) {
    problems.push('package.json: missing "dsh.bundle.patch"')
  } else if (!fs.existsSync(path.resolve(projectDir, patch))) {
    problems.push(`dsh.bundle.patch file not found: ${patch}`)
  }
  return problems
}

export function checkYamlSyntax(filePath: string): string[] {
  try {
    YAML.parse(fs.readFileSync(filePath, 'utf8'))
    return []
  } catch (err) {
    return [`${filePath}: invalid YAML: ${(err as Error).message}`]
  }
}

export async function runCheck(
  projectDir: string,
  opts?: { smoke?: boolean },
): Promise<string[]> {
  const problems: string[] = []
  const pkgPath = path.join(projectDir, 'package.json')
  if (!fs.existsSync(pkgPath)) {
    return ['Not a dsh plugin project (package.json missing)']
  }
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'))
  problems.push(...validateManifest(pkg, projectDir))

  const bundle = (pkg as { dsh?: { bundle?: { patch?: string } } }).dsh?.bundle?.patch
  if (bundle) {
    problems.push(...checkYamlSyntax(path.resolve(projectDir, bundle)))
  }

  const tsc = spawn('pnpm', ['exec', 'tsc', '--noEmit'], {
    cwd: projectDir,
    stdio: 'ignore',
  })
  const tscStatus = await new Promise<number>((resolve) => {
    tsc.on('exit', (code) => resolve(code ?? 1))
  })
  if (tscStatus !== 0) problems.push('TypeScript build failed (tsc --noEmit)')

  if (opts?.smoke) {
    const resolution = await resolveDsh()
    const overlayDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-dev-smoke-'))
    const overlayFile = await buildOverlayFile(readPluginId(projectDir), path.join(projectDir, 'src/index.ts'), overlayDir)
    const child = spawn(resolution.cmd, [...resolution.args, 'web', '--patch', overlayFile], {
      stdio: 'ignore',
      shell: resolution.shell,
    })
    const code = await new Promise<number>((resolve) => {
      const t = setTimeout(() => {
        child.kill()
        resolve(0)
      }, 5000)
      child.on('exit', (c) => {
        clearTimeout(t)
        resolve(c ?? 0)
      })
    })
    if (code !== 0) problems.push('dsh smoke run failed')
    await fs.promises.rm(overlayDir, { recursive: true, force: true })
  }

  return problems
}