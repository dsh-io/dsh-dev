import type { Context } from '@deepseek-ai/cordis'
import { defineTool } from '@deepseek-ai/dsh-tools'

export const name = '{{pluginId}}'
export const inject = ['tools']

export function apply(ctx: Context) {
  ctx.tools.register(
    defineTool({
      name: '{{toolName}}',
      description: 'A tool scaffolded by dsh-dev.',
      parameters: {
        message: { type: 'string', description: 'Message to echo' },
      },
      output: {
        schema: {
          type: 'object',
          properties: {
            ok: { type: 'boolean', required: true },
            echoed: { type: 'string', required: true },
          },
          additionalProperties: false,
        },
        render: (_args, value) => [{ type: 'text', text: value.echoed }],
      },
      async execute(args) {
        return { ok: true, echoed: args.message ?? 'Hello from {{pluginId}}!' }
      },
    }),
  )
}