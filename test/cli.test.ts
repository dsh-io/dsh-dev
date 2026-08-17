import { describe, it, expect } from 'vitest'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const repoRoot = path.resolve(fileURLToPath(new URL('..', import.meta.url)))

describe('cli', () => {
  it('prints version', () => {
    const out = execFileSync('node', ['dist/cli.js', '--version'], {
      cwd: repoRoot,
    }).toString().trim()
    expect(out).toBe('0.1.0')
  })

  it('shows all subcommands in help', () => {
    const out = execFileSync('node', ['dist/cli.js', '--help'], {
      cwd: repoRoot,
    }).toString()
    for (const cmd of ['scaffold', 'dev', 'check', 'publish']) {
      expect(out).toContain(cmd)
    }
  })

  it('exits 2 on unknown command', () => {
    try {
      execFileSync('node', ['dist/cli.js', 'nope'], { cwd: repoRoot })
      expect.unreachable('should have thrown')
    } catch (err) {
      expect((err as { status: number }).status).toBe(2)
    }
  })
})
