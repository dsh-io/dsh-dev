import { spawnSync } from 'node:child_process'

export interface DshResolution {
  cmd: string
  args: string[]
  shell: boolean
}

const shellMode = process.platform === 'win32'

export async function resolveDsh(opts?: {
  lookup?: (cmd: string) => boolean
}): Promise<DshResolution> {
  const lookup = opts?.lookup ?? ((cmd: string) => {
    const r = spawnSync(shellMode ? 'where' : 'which', [cmd], { stdio: 'ignore' })
    return r.status === 0
  })
  if (lookup('dsh')) {
    return { cmd: 'dsh', args: [], shell: false }
  }
  return { cmd: 'npx', args: ['--yes', '@deepseek-ai/dsh'], shell: shellMode }
}