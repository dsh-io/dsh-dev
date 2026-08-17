import type { Context } from '@deepseek-ai/cordis'

export const name = '{{pluginId}}'

export function apply(ctx: Context) {
  ctx.tools.register('{{toolName}}', {
    description: 'A tool scaffolded by dsh-dev.',
    parameters: { type: 'object', properties: {}, required: [] },
    async run() {
      return { ok: true, message: 'Hello from {{pluginId}}!' }
    },
  })
}