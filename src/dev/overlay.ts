import fs from 'node:fs'
import path from 'node:path'

function yamlSingleQuote(value: string): string {
  return `'${value.replace(/'/g, "''")}'`
}

export function buildOverlay(pluginId: string, entryPath: string): string {
  if (!path.isAbsolute(entryPath)) {
    throw new Error(`Entry path must be absolute: ${entryPath}`)
  }
  return [
    '- insert:',
    `    - id: ${pluginId}`,
    `      name: ${yamlSingleQuote(entryPath)}`,
    '',
  ].join('\n')
}

export async function buildOverlayFile(
  pluginId: string,
  entryPath: string,
  overlayDir: string,
): Promise<string> {
  fs.mkdirSync(overlayDir, { recursive: true })
  const file = path.join(overlayDir, 'overlay.yml')
  await fs.promises.writeFile(file, buildOverlay(pluginId, entryPath))
  return file
}