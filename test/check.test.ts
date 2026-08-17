import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { validateManifest, checkYamlSyntax } from '../src/check/index.js'

let tmp: string

beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-dev-'))
})

afterEach(() => {
  fs.rmSync(tmp, { recursive: true, force: true })
})

describe('validateManifest', () => {
  it('accepts a valid manifest', () => {
    const dir = path.join(tmp, 'p')
    fs.mkdirSync(dir)
    fs.writeFileSync(path.join(dir, 'cordis.patch.yml'), '')
    const pkg = {
      name: 'dsh-my-tool',
      main: 'lib/index.js',
      dsh: { bundle: { patch: './cordis.patch.yml' } },
    }
    expect(validateManifest(pkg, dir)).toEqual([])
  })

  it('reports missing bundle patch', () => {
    expect(validateManifest({ name: 'dsh-x' }, tmp).length).toBeGreaterThan(0)
  })
})

describe('checkYamlSyntax', () => {
  it('accepts valid yaml', () => {
    const f = path.join(tmp, 'ok.yml')
    fs.writeFileSync(f, '- insert:\n    - id: x\n')
    expect(checkYamlSyntax(f)).toEqual([])
  })

  it('reports invalid yaml', () => {
    const f = path.join(tmp, 'bad.yml')
    fs.writeFileSync(f, '- insert: [unclosed\n')
    expect(checkYamlSyntax(f).length).toBeGreaterThan(0)
  })
})