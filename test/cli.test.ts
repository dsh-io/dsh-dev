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
})
