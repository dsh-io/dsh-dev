import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { buildOverlay, buildOverlayFile } from '../src/dev/overlay.js'

describe('buildOverlay', () => {
  it('emits insert row with absolute path', () => {
    const out = buildOverlay('my-tool', '/abs/path/src/index.ts')
    expect(out).toContain('- insert:')
    expect(out).toContain('id: my-tool')
    expect(out).toContain("name: '/abs/path/src/index.ts'")
  })

  it('escapes single quotes in path', () => {
    const out = buildOverlay('t', "/abs/we'ird/src.ts")
    expect(out).toContain("name: '/abs/we''ird/src.ts'")
  })
})

describe('buildOverlayFile', () => {
  it('writes overlay.yml and returns path', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-ovl-'))
    const p = await buildOverlayFile('my-tool', '/abs/src/index.ts', dir)
    expect(p).toBe(path.join(dir, 'overlay.yml'))
    expect(fs.readFileSync(p, 'utf8')).toContain('id: my-tool')
    fs.rmSync(dir, { recursive: true, force: true })
  })
})