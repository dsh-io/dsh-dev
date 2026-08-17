import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))

export function renderTemplate(
  files: Record<string, string>,
  vars: Record<string, string>,
): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [rel, content] of Object.entries(files)) {
    out[rel] = content.replace(/\{\{(\w+)\}\}/g, (match, key: string) => {
      if (!(key in vars)) throw new Error(`Unknown placeholder: {{${key}}}`)
      return vars[key]
    })
  }
  return out
}

function collect(dir: string, prefix: string, out: Record<string, string>): void {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      collect(full, `${prefix}${entry.name}/`, out)
    } else if (entry.isFile() && entry.name.endsWith('.tpl')) {
      out[`${prefix}${entry.name.replace(/\.tpl$/, '')}`] = fs.readFileSync(full, 'utf8')
    }
  }
}

export function loadToolTemplate(): Record<string, string> {
  const dir = path.resolve(here, '../../templates/tool')
  const out: Record<string, string> = {}
  collect(dir, '', out)
  return out
}