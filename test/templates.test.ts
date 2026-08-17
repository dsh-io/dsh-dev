import { describe, it, expect } from 'vitest'
import { renderTemplate, loadToolTemplate } from '../src/scaffold/templates.js'

describe('renderTemplate', () => {
  it('replaces placeholders', () => {
    const out = renderTemplate(
      { 'src/index.ts': 'hello {{pluginId}}' },
      { pluginId: 'my-plugin' },
    )
    expect(out['src/index.ts']).toBe('hello my-plugin')
  })

  it('throws on unknown placeholder', () => {
    expect(() =>
      renderTemplate({ 'x.ts': '{{missing}}' }, { pluginId: 'p' }),
    ).toThrow(/Unknown placeholder/)
  })
})

describe('loadToolTemplate', () => {
  it('renders tool template with all placeholders', () => {
    const files = loadToolTemplate()
    const rendered = renderTemplate(files, {
      pluginId: 'my-tool',
      packageName: 'dsh-my-tool',
      toolName: 'my_tool',
    })
    expect(rendered['src/index.ts']).toContain("name = 'my-tool'")
    expect(rendered['package.json']).toContain('"name": "dsh-my-tool"')
    expect(Object.keys(rendered).length).toBeGreaterThan(3)
  })
})
