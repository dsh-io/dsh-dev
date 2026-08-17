#!/usr/bin/env node
import { Command } from 'commander'

const program = new Command()
program
  .name('dsh-dev')
  .description('dsh plugin development toolchain')
  .version('0.1.0')

program.parse(process.argv)
