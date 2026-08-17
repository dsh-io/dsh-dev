import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { scaffoldPlugin, resolveScaffoldDefaults } from '../src/scaffold/index.js'

let tmp: string

beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-dev-'))
})

afterEach(() => {
  fs.rmSync(tmp, { recursive: true, force: true })
})

describe('resolveScaffoldDefaults', () => {
  it('derives defaults from name', () => {
    expect(resolveScaffoldDefaults('my-tool')).toEqual({
      pluginId: 'my-tool',
      packageName: 'dsh-my-tool',
      toolName: 'my_tool',
    })
  })

  it('rejects invalid names', () => {
    expect(() => resolveScaffoldDefaults('My Tool!')).toThrow(/Invalid plugin name/)
  })
})

describe('scaffoldPlugin', () => {
  it('writes a renderable project', async () => {
    const target = path.join(tmp, 'my-tool')
    await scaffoldPlugin({
      targetDir: target,
      ...resolveScaffoldDefaults('my-tool'),
    })
    const pkg = JSON.parse(fs.readFileSync(path.join(target, 'package.json'), 'utf8'))
    expect(pkg.name).toBe('dsh-my-tool')
    expect(pkg.dsh.bundle.patch).toBe('./cordis.patch.yml')
    expect(fs.readFileSync(path.join(target, 'src/index.ts'), 'utf8')).toContain(
      "name = 'my-tool'",
    )
    expect(fs.existsSync(path.join(target, 'README.md'))).toBe(true)
  })

  it('refuses a non-empty target', async () => {
    const target = path.join(tmp, 'occupied')
    fs.mkdirSync(target)
    fs.writeFileSync(path.join(target, 'x'), 'y')
    await expect(
      scaffoldPlugin({ targetDir: target, ...resolveScaffoldDefaults('my-tool') }),
    ).rejects.toThrow(/not empty/)
  })
})
