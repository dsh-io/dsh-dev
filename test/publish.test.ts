import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { runPublishChecks } from '../src/publish/index.js'

let tmp: string

beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-dev-'))
})

afterEach(() => {
  fs.rmSync(tmp, { recursive: true, force: true })
})

function writeProject(files: Record<string, string>) {
  for (const [rel, content] of Object.entries(files)) {
    const dest = path.join(tmp, rel)
    fs.mkdirSync(path.dirname(dest), { recursive: true })
    fs.writeFileSync(dest, content)
  }
}

describe('runPublishChecks', () => {
  it('passes a publishable project', async () => {
    writeProject({
      'package.json': JSON.stringify({
        name: 'dsh-my-tool',
        main: 'lib/index.js',
        files: ['lib', 'cordis.patch.yml'],
        scripts: { prepare: 'tsc' },
        dsh: { bundle: { patch: './cordis.patch.yml' } },
      }),
      'cordis.patch.yml': '- insert:\n',
      'README.md': '# my-tool\n',
    })
    expect(await runPublishChecks(tmp)).toEqual([])
  })

  it('flags missing prepare and README', async () => {
    writeProject({
      'package.json': JSON.stringify({
        name: 'dsh-my-tool',
        main: 'lib/index.js',
        files: ['lib', 'cordis.patch.yml'],
        dsh: { bundle: { patch: './cordis.patch.yml' } },
      }),
      'cordis.patch.yml': '- insert:\n',
    })
    const problems = await runPublishChecks(tmp)
    expect(problems).toContain('README.md missing')
    expect(problems.some((p) => p.includes('prepare'))).toBe(true)
  })
})