import fs from 'node:fs'
import path from 'node:path'
import { renderTemplate, loadToolTemplate } from './templates.js'

export interface ScaffoldOptions {
  targetDir: string
  pluginId: string
  packageName: string
  toolName: string
}

export function resolveScaffoldDefaults(name: string): Omit<ScaffoldOptions, 'targetDir'> {
  if (!/^[a-z0-9-]+$/.test(name)) {
    throw new Error(
      `Invalid plugin name: ${name}. Use lowercase letters, digits and hyphens.`,
    )
  }
  return {
    pluginId: name,
    packageName: `dsh-${name}`,
    toolName: name.replace(/-/g, '_'),
  }
}

export async function scaffoldPlugin(opts: ScaffoldOptions): Promise<void> {
  if (fs.existsSync(opts.targetDir)) {
    const entries = fs.readdirSync(opts.targetDir)
    if (entries.length > 0) {
      throw new Error(`Target directory is not empty: ${opts.targetDir}`)
    }
  } else {
    fs.mkdirSync(opts.targetDir, { recursive: true })
  }

  const files = renderTemplate(loadToolTemplate(), {
    pluginId: opts.pluginId,
    packageName: opts.packageName,
    toolName: opts.toolName,
  })

  for (const [rel, content] of Object.entries(files)) {
    const dest = path.join(opts.targetDir, rel)
    fs.mkdirSync(path.dirname(dest), { recursive: true })
    fs.writeFileSync(dest, content)
  }
}

export async function askForType(): Promise<'tool'> {
  const { createInterface } = await import('node:readline/promises')
  const rl = createInterface({ input: process.stdin, output: process.stdout })
  for (;;) {
    const answer = (await rl.question('Plugin type (tool): ')).trim().toLowerCase()
    if (answer === '' || answer === 'tool') {
      rl.close()
      return 'tool'
    }
    console.log(`Unknown type "${answer}". Only "tool" is available in this version.`)
  }
}
