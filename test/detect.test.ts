import { describe, it, expect } from 'vitest'
import { resolveDsh } from '../src/dsh/detect.js'

describe('resolveDsh', () => {
  it('returns a resolution object', async () => {
    const r = await resolveDsh()
    expect(typeof r.cmd).toBe('string')
    expect(Array.isArray(r.args)).toBe(true)
    expect(r.cmd === 'dsh' || r.cmd === 'npx').toBe(true)
  })

  it('falls back to npx when dsh is absent', async () => {
    const r = await resolveDsh({ lookup: () => false })
    expect(r.cmd).toBe('npx')
    expect(r.args).toEqual(['--yes', '@deepseek-ai/dsh'])
  })
})