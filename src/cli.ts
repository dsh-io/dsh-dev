#!/usr/bin/env node
import fs from 'node:fs'
import path from 'node:path'
import { Command, CommanderError } from 'commander'
import { scaffoldPlugin, resolveScaffoldDefaults, askForType } from './scaffold/index.js'
import { runDev } from './dev/index.js'
import { runCheck, validateManifest } from './check/index.js'
import { runPublishChecks, dryRunPublish } from './publish/index.js'

async function main() {
  const program = new Command()
  program.exitOverride()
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
        console.log('  npx @dsh-io/dsh-dev dev')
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

  program
    .command('check')
    .description('validate a dsh plugin project')
    .option('--smoke', 'additionally boot dsh with the plugin mounted')
    .action(async (opts: { smoke?: boolean }) => {
      try {
        const problems = await runCheck(process.cwd(), { smoke: opts.smoke })
        if (problems.length === 0) {
          console.log('All checks passed.')
          return
        }
        for (const p of problems) console.error(`- ${p}`)
        process.exitCode = 1
      } catch (err) {
        console.error(`Error: ${(err as Error).message}`)
        process.exitCode = 1
      }
    })

  program
    .command('publish')
    .description('run the publish checklist and preview the npm pack')
    .option('--no-dry-run', 'skip npm publish --dry-run')
    .action(async (opts: { dryRun: boolean }) => {
      try {
        const projectDir = process.cwd()
        const pkg = JSON.parse(fs.readFileSync(path.join(projectDir, 'package.json'), 'utf8'))
        const problems = [
          ...validateManifest(pkg, projectDir),
          ...(await runPublishChecks(projectDir)),
        ]
        if (opts.dryRun) {
          await dryRunPublish(projectDir)
        }
        if (problems.length === 0) {
          console.log('Ready to publish. Reminder: add the GitHub topic "dsh-plugin" to your repository.')
          return
        }
        for (const p of problems) console.error(`- ${p}`)
        process.exitCode = 1
      } catch (err) {
        console.error(`Error: ${(err as Error).message}`)
        process.exitCode = 1
      }
    })

  try {
    program.parse(process.argv)
  } catch (err) {
    if (err instanceof CommanderError) {
      if (err.exitCode !== 0) process.exitCode = 2
      return
    }
    throw err
  }
}

main()
