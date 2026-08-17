#!/usr/bin/env node
import path from 'node:path'
import { Command } from 'commander'
import { scaffoldPlugin, resolveScaffoldDefaults, askForType } from './scaffold/index.js'
import { runDev } from './dev/index.js'

async function main() {
  const program = new Command()
  program.name('dsh-dev').description('dsh plugin development toolchain').version('0.1.0')

  program
    .command('scaffold')
    .description('generate a new dsh plugin project')
    .argument('<name>', 'plugin name (lowercase, digits, hyphens)')
    .action(async (name: string) => {
      try {
        const type = await askForType()
        const targetDir = path.resolve(process.cwd(), name)
        await scaffoldPlugin({ targetDir, ...resolveScaffoldDefaults(name) })
        console.log(`Scaffolded ${type} plugin at ${targetDir}`)
        console.log('Next steps:')
        console.log(`  cd ${name}`)
        console.log('  pnpm install && pnpm build')
        console.log('  npx dsh-dev dev')
      } catch (err) {
        console.error(`Error: ${(err as Error).message}`)
        process.exitCode = 1
      }
    })

  program
    .command('dev')
    .description('run the current plugin project under dsh web with file watching')
    .action(async () => {
      try {
        const session = await runDev(process.cwd())
        const shutdown = async () => {
          await session.stop()
          process.exit(0)
        }
        process.once('SIGINT', () => void shutdown())
        process.once('SIGTERM', () => void shutdown())
      } catch (err) {
        console.error(`Error: ${(err as Error).message}`)
        process.exitCode = 1
      }
    })

  program.parse(process.argv)
}

main()
