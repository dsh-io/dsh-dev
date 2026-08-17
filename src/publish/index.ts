import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'

export async function runPublishChecks(projectDir: string): Promise<string[]> {
  const problems: string[] = []
  const pkgPath = path.join(projectDir, 'package.json')
  if (!fs.existsSync(pkgPath)) {
    return ['Not a dsh plugin project (package.json missing)']
  }
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8')) as {
    main?: string
    files?: string[]
    scripts?: Record<string, string>
  }

  if (!fs.existsSync(path.join(projectDir, 'README.md'))) {
    problems.push('README.md missing')
  }
  if (!pkg.scripts?.prepare) {
    problems.push(
      'prepare script missing (required for git installs: pnpm runs it after git install)',
    )
  }
  const mainDir = pkg.main ? pkg.main.split('/')[0] : ''
  if (!pkg.files?.some((f) => f === mainDir || f === pkg.main)) {
    problems.push('files list does not include the build output')
  }

  return problems
}

export async function dryRunPublish(projectDir: string): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const child = spawn('npm', ['publish', '--dry-run'], {
      cwd: projectDir,
      stdio: 'inherit',
    })
    child.on('exit', (code) =>
      code === 0 ? resolve() : reject(new Error(`npm publish --dry-run failed (exit ${code})`)),
    )
  })
}