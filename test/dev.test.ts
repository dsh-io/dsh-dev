import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { readPluginId } from '../src/dev/index.js'

let tmp: string

beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-dev-'))
})

afterEach(() => {
  fs.rmSync(tmp, { recursive: true, force: true })
})

describe('readPluginId', () => {
  it('reads id from dsh.bundle when present', () => {
    const dir = path.join(tmp, 'p')
    fs.mkdirSync(dir)
    fs.writeFileSync(
      path.join(dir, 'package.json'),
      JSON.stringify({ dsh: { bundle: { id: 'explicit-id' } } }),
    )
    expect(readPluginId(dir)).toBe('explicit-id')
  })

  it('derives id from package name', () => {
    const dir = path.join(tmp, 'p')
    fs.mkdirSync(dir)
    fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'dsh-my-tool' }))
    expect(readPluginId(dir)).toBe('my-tool')
  })

  it('throws when not a plugin project', () => {
    const dir = path.join(tmp, 'p')
    fs.mkdirSync(dir)
    fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'plain-lib' }))
    expect(() => readPluginId(dir)).toThrow(/Not a dsh plugin project/)
  })
})