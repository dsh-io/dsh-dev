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

export function loadToolTemplate(): Record<string, string> {
  const dir = path.resolve(here, '../../templates/tool')
  const out: Record<string, string> = {}
  for (const file of fs.readdirSync(dir)) {
    if (!file.endsWith('.tpl')) continue
    const rel = file.replace(/\.tpl$/, '')
    out[rel] = fs.readFileSync(path.join(dir, file), 'utf8')
  }
  return out
}