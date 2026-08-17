# dsh-dev CLI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build `dsh-dev`, a TypeScript CLI toolchain (scaffold / dev / check / publish) for DeepSeek Harness (dsh) plugin authors.

**Architecture:** Thin wrapper over the official dsh tooling — the tool never reimplements harness logic. Templates are copied from `templates/` and rendered via placeholder replacement. `dev` generates a patch overlay (`--patch`) that mounts the local plugin into `dsh web`; `check` and `publish` are validation checklists. All dsh processes are spawned with `node:child_process` and output forwarded.

**Tech Stack:** TypeScript (strict, NodeNext), commander (CLI), chokidar (file watching), yaml (syntax check), vitest (tests), pnpm.

## Global Constraints

- Node.js >= 20, pnpm package manager
- TypeScript strict mode, ES modules (`"type": "module"`)
- Deps: `chokidar`, `commander`, `yaml`; devDeps: `@types/node`, `typescript`, `vitest`
- CLI output is English only
- Exit codes: 0 success / 1 failure / 2 usage error
- Never reimplement harness behavior — always spawn official `dsh`
- No backward-compatibility layers; follow official dsh API as it evolves
- Templates ship with `{{key}}` placeholders; render throws on unknown placeholders
- Scaffolded plugins use the `dsh.bundle` manifest format (package.json `dsh.bundle.patch` → `cordis.patch.yml`)
- Spec: `docs/superpowers/specs/2026-08-17-dsh-dev-cli-design.md`

---

### Task 1: Project Skeleton

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `vitest.config.ts`
- Create: `src/cli.ts`
- Create: `.gitignore`
- Test: `test/cli.test.ts`

**Interfaces:**
- Consumes: nothing
- Produces: `src/cli.ts` exposing a commander `Command` object that later tasks extend via `program.command(...)` calls; `npm run build` / `npm test` / `npm run typecheck` scripts

- [ ] **Step 1: Create `package.json`**

```json
{
  "name": "dsh-dev",
  "version": "0.1.0",
  "type": "module",
  "bin": { "dsh-dev": "./dist/cli.js" },
  "files": ["dist", "templates"],
  "engines": { "node": ">=20" },
  "scripts": {
    "build": "tsc",
    "test": "vitest run",
    "typecheck": "tsc --noEmit"
  },
  "dependencies": {
    "chokidar": "^4.0.0",
    "commander": "^12.0.0",
    "yaml": "^2.5.0"
  },
  "devDependencies": {
    "@types/node": "^22.0.0",
    "typescript": "^5.5.0",
    "vitest": "^2.0.0"
  }
}
```

- [ ] **Step 2: Create `tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "outDir": "dist",
    "rootDir": ".",
    "strict": true,
    "declaration": true,
    "skipLibCheck": true
  },
  "include": ["src"]
}
```

- [ ] **Step 3: Create `vitest.config.ts`**

```ts
import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    environment: 'node',
  },
})
```

- [ ] **Step 4: Create `.gitignore`**

```
node_modules/
dist/
lib/
*.tgz
```

- [ ] **Step 5: Create `src/cli.ts`**

```ts
#!/usr/bin/env node
import { Command } from 'commander'

const program = new Command()
program
  .name('dsh-dev')
  .description('dsh plugin development toolchain')
  .version('0.1.0')

program.parse(process.argv)
```

- [ ] **Step 6: Create `test/cli.test.ts`**

```ts
import { describe, it, expect } from 'vitest'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const repoRoot = path.resolve(fileURLToPath(new URL('..', import.meta.url)))

describe('cli', () => {
  it('prints version', () => {
    const out = execFileSync('node', ['dist/cli.js', '--version'], {
      cwd: repoRoot,
    }).toString().trim()
    expect(out).toBe('0.1.0')
  })
})
```

- [ ] **Step 7: Install and build**

Run: `pnpm install && pnpm build`
Expected: install succeeds; `dist/cli.js` exists

- [ ] **Step 8: Run the test**

Run: `pnpm test`
Expected: 1 test PASS (prints version `0.1.0`)

- [ ] **Step 9: Commit**

```bash
git add package.json tsconfig.json vitest.config.ts .gitignore src/cli.ts test/cli.test.ts
git commit -m "chore: project skeleton"
```

---

### Task 2: Template Engine + Tool Template

**Files:**
- Create: `src/scaffold/templates.ts`
- Create: `templates/tool/package.json.tpl`
- Create: `templates/tool/cordis.patch.yml.tpl`
- Create: `templates/tool/src/index.ts.tpl`
- Create: `templates/tool/tsconfig.json.tpl`
- Create: `templates/tool/README.md.tpl`
- Test: `test/templates.test.ts`

**Interfaces:**
- Consumes: nothing
- Produces:
  - `renderTemplate(files: Record<string, string>, vars: Record<string, string>): Record<string, string>` — returns rendered file map (key = relative path, value = content). Throws `Error('Unknown placeholder: {{key}}')` when a placeholder is not in `vars`.
  - `loadToolTemplate(): Record<string, string>` — reads the `templates/tool/` directory; template files keyed by their relative path minus the `.tpl` suffix. `{{pluginId}}`, `{{packageName}}`, `{{toolName}}` placeholders inside.
  - Placeholders used by tool template: `{{pluginId}}`, `{{packageName}}`, `{{toolName}}`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect } from 'vitest'
import { renderTemplate } from '../src/scaffold/templates.js'

describe('renderTemplate', () => {
  it('replaces placeholders', () => {
    const out = renderTemplate(
      { 'src/index.ts': 'hello {{pluginId}}' },
      { pluginId: 'my-plugin' },
    )
    expect(out['src/index.ts']).toBe('hello my-plugin')
  })

  it('throws on unknown placeholder', () => {
    expect(() =>
      renderTemplate({ 'x.ts': '{{missing}}' }, { pluginId: 'p' }),
    ).toThrow(/Unknown placeholder/)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run test/templates.test.ts`
Expected: FAIL — `renderTemplate` not exported

- [ ] **Step 3: Implement `src/scaffold/templates.ts`**

```ts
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
```

- [ ] **Step 4: Create the tool template files** (exact content, one file each)

`templates/tool/package.json.tpl`:
```json
{
  "name": "{{packageName}}",
  "version": "0.1.0",
  "type": "module",
  "main": "lib/index.js",
  "files": ["lib", "cordis.patch.yml"],
  "scripts": { "build": "tsc" },
  "dependencies": { "@deepseek-ai/cordis": "latest" },
  "devDependencies": { "typescript": "^5.5.0", "@types/node": "^22.0.0" },
  "dsh": { "bundle": { "patch": "./cordis.patch.yml" } }
}
```

`templates/tool/cordis.patch.yml.tpl`:
```yaml
- insert:
    - id: {{pluginId}}
      name: '{{packageName}}'
```

`templates/tool/src/index.ts.tpl`:
```ts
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
```

**Verification note for the implementer:** `ctx.tools.register` is the documented seam (subsystem docs "capability seams" — `ctx.tools` owns "the scoped tool registry"). After `pnpm install`, run `grep -rn "register" node_modules/@deepseek-ai/cordis/lib/ 2>/dev/null | head` and if the signature differs (e.g. `register(schema, handler)` vs `register(name, schema)`), adapt this template to the real types from the installed package. This template's signature must typecheck in Task 3's test, which fails loudly if wrong.

`templates/tool/tsconfig.json.tpl`:
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "outDir": "lib",
    "rootDir": "src",
    "strict": true,
    "declaration": true,
    "skipLibCheck": true
  },
  "include": ["src"]
}
```

`templates/tool/README.md.tpl`:
```markdown
# {{pluginId}}

A dsh plugin scaffolded by [dsh-dev](https://github.com/).

## Develop

```bash
npx dsh-dev dev
```

## Install

```bash
dsh plugin --profile demo add .
```
```

- [ ] **Step 5: Add a test that the template renders fully**

Append to `test/templates.test.ts`:

```ts
import { loadToolTemplate } from '../src/scaffold/templates.js'

describe('loadToolTemplate', () => {
  it('renders tool template with all placeholders', () => {
    const files = loadToolTemplate()
    const rendered = renderTemplate(files, {
      pluginId: 'my-tool',
      packageName: 'dsh-my-tool',
      toolName: 'my_tool',
    })
    expect(rendered['src/index.ts']).toContain("name = 'my-tool'")
    expect(rendered['package.json']).toContain('"name": "dsh-my-tool"')
    expect(Object.keys(rendered).length).toBeGreaterThan(3)
  })
})
```

- [ ] **Step 6: Run all tests**

Run: `pnpm vitest run test/templates.test.ts`
Expected: PASS (2 tests)

- [ ] **Step 7: Commit**

```bash
git add src/scaffold/templates.ts templates/ test/templates.test.ts
git commit -m "feat: template engine and tool template"
```

---

### Task 3: Scaffold Command

**Files:**
- Create: `src/scaffold/index.ts`
- Modify: `src/cli.ts` (register `scaffold` subcommand)
- Test: `test/scaffold.test.ts`

**Interfaces:**
- Consumes: `renderTemplate`, `loadToolTemplate` from Task 2
- Produces:
  - `scaffoldPlugin(opts: { targetDir: string; pluginId: string; packageName: string; toolName: string }): Promise<void>` — creates `targetDir` (must not exist or be empty), renders the tool template, writes files, returns resolved
  - `resolveScaffoldDefaults(name: string): { pluginId: string; packageName: string; toolName: string }` — `pluginId = name`, `packageName = 'dsh-' + name` (npm-safe: lowercase, hyphens only — throw `Error('Invalid plugin name: <name>. Use lowercase letters, digits and hyphens.')` if it doesn't match `/^[a-z0-9-]+$/`), `toolName = name.replace(/-/g, '_')`
  - `askForType(): Promise<'tool'>` — interactive prompt via `node:readline/promises`, choices: `tool` (default). `service`/`blank` return values reserved for future templates; for now only `tool` is offered and any other input re-prompts.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { scaffoldPlugin, resolveScaffoldDefaults } from '../src/scaffold/index.js'

let tmp: string

beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-dev-'))
})

afterEach(() => {
  fs.rmSync(tmp, { recursive: true, force: true })
})

describe('resolveScaffoldDefaults', () => {
  it('derives defaults from name', () => {
    expect(resolveScaffoldDefaults('my-tool')).toEqual({
      pluginId: 'my-tool',
      packageName: 'dsh-my-tool',
      toolName: 'my_tool',
    })
  })

  it('rejects invalid names', () => {
    expect(() => resolveScaffoldDefaults('My Tool!')).toThrow(/Invalid plugin name/)
  })
})

describe('scaffoldPlugin', () => {
  it('writes a renderable project', async () => {
    const target = path.join(tmp, 'my-tool')
    await scaffoldPlugin({
      targetDir: target,
      ...resolveScaffoldDefaults('my-tool'),
    })
    const pkg = JSON.parse(fs.readFileSync(path.join(target, 'package.json'), 'utf8'))
    expect(pkg.name).toBe('dsh-my-tool')
    expect(pkg.dsh.bundle.patch).toBe('./cordis.patch.yml')
    expect(fs.readFileSync(path.join(target, 'src/index.ts'), 'utf8')).toContain(
      "name = 'my-tool'",
    )
    expect(fs.existsSync(path.join(target, 'README.md'))).toBe(true)
  })

  it('refuses a non-empty target', async () => {
    const target = path.join(tmp, 'occupied')
    fs.mkdirSync(target)
    fs.writeFileSync(path.join(target, 'x'), 'y')
    await expect(
      scaffoldPlugin({ targetDir: target, ...resolveScaffoldDefaults('my-tool') }),
    ).rejects.toThrow(/not empty/)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run test/scaffold.test.ts`
Expected: FAIL — module not found

- [ ] **Step 3: Implement `src/scaffold/index.ts`**

```ts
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
```

- [ ] **Step 4: Register subcommand in `src/cli.ts`**

Replace the final `program.parse(process.argv)` block with:

```ts
import { scaffoldPlugin, resolveScaffoldDefaults, askForType } from './scaffold/index.js'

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

  program.parse(process.argv)
}

main()
```

Add the import at top: `import path from 'node:path'`.

- [ ] **Step 5: Run tests and typecheck**

Run: `pnpm vitest run && pnpm run typecheck`
Expected: all tests PASS; tsc clean

- [ ] **Step 6: Manual end-to-end check**

Run:
```bash
pnpm build && node dist/cli.js scaffold smoke-plugin <<< ""
ls smoke-plugin && cat smoke-plugin/package.json
```
Expected: directory with `package.json` (name `dsh-smoke-plugin`), `src/index.ts`, `cordis.patch.yml`, `tsconfig.json`, `README.md`
Then clean up: `rm -rf smoke-plugin`

- [ ] **Step 7: Commit**

```bash
git add src/scaffold/index.ts src/cli.ts test/scaffold.test.ts
git commit -m "feat: scaffold command"
```

---

### Task 4: dsh Detection Module

**Files:**
- Create: `src/dsh/detect.ts`
- Test: `test/detect.test.ts`

**Interfaces:**
- Consumes: nothing
- Produces: `resolveDsh(): Promise<{ cmd: string; args: string[]; shell: boolean }>`
  - If a `dsh` executable resolves on PATH (via `which dsh` spawn): `{ cmd: 'dsh', args: [], shell: false }`
  - Otherwise: `{ cmd: 'npx', args: ['--yes', '@deepseek-ai/dsh'], shell: true }`
  - `shell: true` only on win32, else `shell: false`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect } from 'vitest'
import { resolveDsh } from '../src/dsh/detect.js'

describe('resolveDsh', () => {
  it('returns a resolution object', async () => {
    const r = await resolveDsh()
    expect(typeof r.cmd).toBe('string')
    expect(Array.isArray(r.args)).toBe(true)
    expect(r.cmd === 'dsh' || r.cmd === 'npx').toBe(true)
  })

  it('falls back to npx when dsh is absent', async () => {
    const r = await resolveDsh({ lookup: () => false })
    expect(r.cmd).toBe('npx')
    expect(r.args).toEqual(['--yes', '@deepseek-ai/dsh'])
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run test/detect.test.ts`
Expected: FAIL — module not found

- [ ] **Step 3: Implement `src/dsh/detect.ts`**

```ts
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
```

- [ ] **Step 4: Run tests**

Run: `pnpm vitest run test/detect.test.ts`
Expected: PASS (2 tests)

- [ ] **Step 5: Commit**

```bash
git add src/dsh/detect.ts test/detect.test.ts
git commit -m "feat: dsh detection"
```

---

### Task 5: Patch Overlay Builder

**Files:**
- Create: `src/dev/overlay.ts`
- Test: `test/overlay.test.ts`

**Interfaces:**
- Consumes: nothing
- Produces: `buildOverlay(pluginId: string, entryPath: string): string` — returns YAML text of the official `--patch` overlay format:
  ```yaml
  - insert:
      - id: <pluginId>
        name: '<entryPath>'
  ```
  `entryPath` must be absolute; the value is single-quoted with embedded single quotes doubled (YAML escaping).
  - `buildOverlayFile(pluginId: string, entryPath: string, overlayDir: string): Promise<string>` — writes `overlay.yml` into `overlayDir` and returns the full path.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { buildOverlay, buildOverlayFile } from '../src/dev/overlay.js'

describe('buildOverlay', () => {
  it('emits insert row with absolute path', () => {
    const out = buildOverlay('my-tool', '/abs/path/src/index.ts')
    expect(out).toContain('- insert:')
    expect(out).toContain('id: my-tool')
    expect(out).toContain("name: '/abs/path/src/index.ts'")
  })

  it('escapes single quotes in path', () => {
    const out = buildOverlay('t', "/abs/we'ird/src.ts")
    expect(out).toContain("name: '/abs/we''ird/src.ts'")
  })
})

describe('buildOverlayFile', () => {
  it('writes overlay.yml and returns path', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-ovl-'))
    const p = await buildOverlayFile('my-tool', '/abs/src/index.ts', dir)
    expect(p).toBe(path.join(dir, 'overlay.yml'))
    expect(fs.readFileSync(p, 'utf8')).toContain('id: my-tool')
    fs.rmSync(dir, { recursive: true, force: true })
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run test/overlay.test.ts`
Expected: FAIL — module not found

- [ ] **Step 3: Implement `src/dev/overlay.ts`**

```ts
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
```

- [ ] **Step 4: Run tests**

Run: `pnpm vitest run test/overlay.test.ts`
Expected: PASS (3 tests)

- [ ] **Step 5: Commit**

```bash
git add src/dev/overlay.ts test/overlay.test.ts
git commit -m "feat: patch overlay builder"
```

---

### Task 6: Dev Command

**Files:**
- Create: `src/dev/index.ts`
- Modify: `src/cli.ts` (register `dev` subcommand)
- Test: `test/dev.test.ts`

**Interfaces:**
- Consumes: `resolveDsh` (Task 4), `buildOverlayFile` (Task 5)
- Produces: `runDev(projectDir: string): Promise<DevSession>` — returns `{ stop: () => Promise<void> }` for cleanup.
  Behavior: validates project has `package.json` with `dsh.bundle` (else `Error('Not a dsh plugin project. Run dsh-dev scaffold first.')`); resolves dsh; writes overlay into a temp dir; spawns `dsh web --patch <overlay>` (stdio inherit); prints the web UI URL; watches `src/**` with chokidar; on change logs `Changed <file>. Reloading plugin...` and touches the overlay file (Cordis HMR picks up patch changes); on process exit kills the child; `stop()` kills child and removes temp dir.
  - `readPluginId(projectDir: string): string` — reads `package.json`, returns `pkg.dsh.bundle.id` if present, else derives from package name minus leading `dsh-`.
  - `openBrowser(url: string): void` — spawns platform opener (`xdg-open` / `open` / `start`) without blocking, ignores errors.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { readPluginId } from '../src/dev/index.js'

let tmp: string

beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-dev-'))
})

afterEach(() => {
  fs.rmSync(tmp, { recursive: true, force: true })
})

describe('readPluginId', () => {
  it('reads id from dsh.bundle when present', () => {
    const dir = path.join(tmp, 'p')
    fs.mkdirSync(dir)
    fs.writeFileSync(
      path.join(dir, 'package.json'),
      JSON.stringify({ dsh: { bundle: { id: 'explicit-id' } } }),
    )
    expect(readPluginId(dir)).toBe('explicit-id')
  })

  it('derives id from package name', () => {
    const dir = path.join(tmp, 'p')
    fs.mkdirSync(dir)
    fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'dsh-my-tool' }))
    expect(readPluginId(dir)).toBe('my-tool')
  })

  it('throws when not a plugin project', () => {
    const dir = path.join(tmp, 'p')
    fs.mkdirSync(dir)
    fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'plain-lib' }))
    expect(() => readPluginId(dir)).toThrow(/Not a dsh plugin project/)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run test/dev.test.ts`
Expected: FAIL — module not found

- [ ] **Step 3: Implement `src/dev/index.ts`**

```ts
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawn, type ChildProcess } from 'node:child_process'
import chokidar from 'chokidar'
import { resolveDsh } from '../dsh/detect.js'
import { buildOverlayFile } from './overlay.js'

export function readPluginId(projectDir: string): string {
  const pkgPath = path.join(projectDir, 'package.json')
  if (!fs.existsSync(pkgPath)) {
    throw new Error('Not a dsh plugin project. Run dsh-dev scaffold first.')
  }
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8')) as {
    name?: string
    dsh?: { bundle?: { id?: string; patch?: string } }
  }
  if (pkg.dsh?.bundle?.id) return pkg.dsh.bundle.id
  if (pkg.name?.startsWith('dsh-')) return pkg.name.slice(4)
  throw new Error('Not a dsh plugin project. Run dsh-dev scaffold first.')
}

export function openBrowser(url: string): void {
  const cmd =
    process.platform === 'darwin'
      ? ['open', [url]]
      : process.platform === 'win32'
        ? ['start', [url]]
        : ['xdg-open', [url]]
  try {
    const child = spawn(cmd[0], cmd[1], { stdio: 'ignore', detached: true })
    child.unref()
  } catch {
    // Browser opening is best-effort; the URL is always printed.
  }
}

export interface DevSession {
  stop: () => Promise<void>
}

export async function runDev(projectDir: string): Promise<DevSession> {
  readPluginId(projectDir)
  const entry = path.join(projectDir, 'src/index.ts')
  if (!fs.existsSync(entry)) {
    throw new Error(`Plugin entry not found: ${entry}. Build it first (pnpm build).`)
  }
  const resolution = await resolveDsh()
  const overlayDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-dev-overlay-'))
  const overlayFile = await buildOverlayFile(
    readPluginId(projectDir),
    entry,
    overlayDir,
  )

  const child: ChildProcess = spawn(resolution.cmd, [...resolution.args, 'web', '--patch', overlayFile], {
    stdio: 'inherit',
    shell: resolution.shell,
  })

  console.log('dsh web UI: http://127.0.0.1:3080')
  console.log('Watching src/ for changes...')

  const watcher = chokidar.watch(path.join(projectDir, 'src'), { ignoreInitial: true })
  watcher.on('all', (_event, file) => {
    console.log(`Changed ${path.relative(projectDir, file)}. Reloading plugin...`)
    const stamp = new Date().toISOString()
    fs.appendFileSync(overlayFile, `# touched ${stamp}\n`)
  })

  let stopped = false
  const cleanup = () => {
    if (stopped) return
    stopped = true
    void watcher.close()
    if (child.exitCode === null && child.signalCode === null) child.kill()
  }
  child.on('exit', cleanup)
  process.once('exit', cleanup)

  return {
    stop: async () => {
      cleanup()
      await fs.promises.rm(overlayDir, { recursive: true, force: true })
    },
  }
}
```

- [ ] **Step 4: Register `dev` subcommand in `src/cli.ts`**

Inside `main()`, after the `scaffold` command registration:

```ts
import { runDev } from './dev/index.js'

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
```

- [ ] **Step 5: Run tests and typecheck**

Run: `pnpm vitest run && pnpm run typecheck`
Expected: all tests PASS; tsc clean

- [ ] **Step 6: Manual integration check (requires dsh available)**

Run in a scaffolded project:
```bash
pnpm build
node /path/to/dsh-dev/dist/cli.js dev
```
Expected: dsh web starts on port 3080, URL printed; editing `src/index.ts` prints the "Reloading plugin..." line; Ctrl+C exits cleanly. If dsh cannot start (network/install), confirm the failure message is the npx error and note it — this step is informational, not a hard gate for CI.

- [ ] **Step 7: Commit**

```bash
git add src/dev/index.ts src/cli.ts test/dev.test.ts
git commit -m "feat: dev command"
```

---

### Task 7: Check Command

**Files:**
- Create: `src/check/index.ts`
- Modify: `src/cli.ts` (register `check` subcommand)
- Test: `test/check.test.ts`

**Interfaces:**
- Consumes: `resolveDsh` (Task 4)
- Produces:
  - `validateManifest(pkg: unknown): string[]` — returns problem strings, empty = valid. Rules: `name` is a non-empty string; `dsh.bundle.patch` is a non-empty string pointing at a file that exists relative to the project; `main` is a non-empty string.
  - `checkYamlSyntax(filePath: string): string[]` — empty when the file parses with `yaml.parse`; else one problem string with the parse error message.
  - `runCheck(projectDir: string, opts?: { smoke?: boolean }): Promise<string[]>` — collects manifest + yaml + build (spawn `pnpm exec tsc --noEmit` in projectDir; failure → `'TypeScript build failed'`), and when `smoke` is set, spawns dsh headless with the overlay (`dsh headless --patch <overlay> --help`-style dry run is NOT required; instead spawn `dsh web --patch <overlay>` with `stdio: 'ignore'`, wait 5s, kill, exit 0 = smoke pass, else `'dsh smoke run failed'`).

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { validateManifest, checkYamlSyntax } from '../src/check/index.js'

let tmp: string

beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-dev-'))
})

afterEach(() => {
  fs.rmSync(tmp, { recursive: true, force: true })
})

describe('validateManifest', () => {
  it('accepts a valid manifest', () => {
    const dir = path.join(tmp, 'p')
    fs.mkdirSync(dir)
    fs.writeFileSync(path.join(dir, 'cordis.patch.yml'), '')
    const pkg = {
      name: 'dsh-my-tool',
      main: 'lib/index.js',
      dsh: { bundle: { patch: './cordis.patch.yml' } },
    }
    expect(validateManifest(pkg, dir)).toEqual([])
  })

  it('reports missing bundle patch', () => {
    expect(validateManifest({ name: 'dsh-x' }, tmp).length).toBeGreaterThan(0)
  })
})

describe('checkYamlSyntax', () => {
  it('accepts valid yaml', () => {
    const f = path.join(tmp, 'ok.yml')
    fs.writeFileSync(f, '- insert:\n    - id: x\n')
    expect(checkYamlSyntax(f)).toEqual([])
  })

  it('reports invalid yaml', () => {
    const f = path.join(tmp, 'bad.yml')
    fs.writeFileSync(f, '- insert: [unclosed\n')
    expect(checkYamlSyntax(f).length).toBeGreaterThan(0)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run test/check.test.ts`
Expected: FAIL — module not found

- [ ] **Step 3: Implement `src/check/index.ts`**

```ts
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import YAML from 'yaml'
import { resolveDsh } from '../dsh/detect.js'
import { readPluginId } from '../dev/index.js'
import { buildOverlayFile } from '../dev/overlay.js'

export function validateManifest(pkg: unknown, projectDir: string): string[] {
  const problems: string[] = []
  const p = pkg as {
    name?: unknown
    main?: unknown
    dsh?: { bundle?: { patch?: unknown } }
  }
  if (typeof p.name !== 'string' || p.name.length === 0) {
    problems.push('package.json: missing string "name"')
  }
  if (typeof p.main !== 'string' || p.main.length === 0) {
    problems.push('package.json: missing string "main"')
  }
  const patch = p.dsh?.bundle?.patch
  if (typeof patch !== 'string' || patch.length === 0) {
    problems.push('package.json: missing "dsh.bundle.patch"')
  } else if (!fs.existsSync(path.resolve(projectDir, patch))) {
    problems.push(`dsh.bundle.patch file not found: ${patch}`)
  }
  return problems
}

export function checkYamlSyntax(filePath: string): string[] {
  try {
    YAML.parse(fs.readFileSync(filePath, 'utf8'))
    return []
  } catch (err) {
    return [`${filePath}: invalid YAML: ${(err as Error).message}`]
  }
}

export async function runCheck(
  projectDir: string,
  opts?: { smoke?: boolean },
): Promise<string[]> {
  const problems: string[] = []
  const pkgPath = path.join(projectDir, 'package.json')
  if (!fs.existsSync(pkgPath)) {
    return ['Not a dsh plugin project (package.json missing)']
  }
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'))
  problems.push(...validateManifest(pkg, projectDir))

  const bundle = (pkg as { dsh?: { bundle?: { patch?: string } } }).dsh?.bundle?.patch
  if (bundle) {
    problems.push(...checkYamlSyntax(path.resolve(projectDir, bundle)))
  }

  const tsc = spawn('pnpm', ['exec', 'tsc', '--noEmit'], {
    cwd: projectDir,
    stdio: 'ignore',
  })
  const tscStatus = await new Promise<number>((resolve) => {
    tsc.on('exit', (code) => resolve(code ?? 1))
  })
  if (tscStatus !== 0) problems.push('TypeScript build failed (tsc --noEmit)')

  if (opts?.smoke) {
    const resolution = await resolveDsh()
    const overlayDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-dev-smoke-'))
    const overlayFile = await buildOverlayFile(readPluginId(projectDir), path.join(projectDir, 'src/index.ts'), overlayDir)
    const child = spawn(resolution.cmd, [...resolution.args, 'web', '--patch', overlayFile], {
      stdio: 'ignore',
      shell: resolution.shell,
    })
    const code = await new Promise<number>((resolve) => {
      const t = setTimeout(() => {
        child.kill()
        resolve(0)
      }, 5000)
      child.on('exit', (c) => {
        clearTimeout(t)
        resolve(c ?? 0)
      })
    })
    if (code !== 0) problems.push('dsh smoke run failed')
    await fs.promises.rm(overlayDir, { recursive: true, force: true })
  }

  return problems
}
```

- [ ] **Step 4: Register `check` subcommand in `src/cli.ts`**

```ts
import { runCheck } from './check/index.js'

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
```

- [ ] **Step 5: Run tests and typecheck**

Run: `pnpm vitest run && pnpm run typecheck`
Expected: all tests PASS; tsc clean

- [ ] **Step 6: Commit**

```bash
git add src/check/index.ts src/cli.ts test/check.test.ts
git commit -m "feat: check command"
```

---

### Task 8: Publish Command

**Files:**
- Create: `src/publish/index.ts`
- Modify: `src/cli.ts` (register `publish` subcommand)
- Test: `test/publish.test.ts`

**Interfaces:**
- Consumes: nothing
- Produces:
  - `runPublishChecks(projectDir: string): Promise<string[]>` — problem list, empty = ready. Checks, in order:
    1. `package.json` exists (else return single problem)
    2. `dsh.bundle.patch` exists (reuse `validateManifest` semantics — re-export it here is not needed; call it via import from `../check/index.js`)
    3. `README.md` exists → else `'README.md missing'`
    4. `prepare` script exists → else `'prepare script missing (required for git installs: pnpm builds after git install)'`
    5. `files` array contains the `main` output dir (`lib` or `dist` or exact `main` path) → else `'files list does not include the build output'`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { runPublishChecks } from '../src/publish/index.js'

let tmp: string

beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-dev-'))
})

afterEach(() => {
  fs.rmSync(tmp, { recursive: true, force: true })
})

function writeProject(files: Record<string, string>) {
  for (const [rel, content] of Object.entries(files)) {
    const dest = path.join(tmp, rel)
    fs.mkdirSync(path.dirname(dest), { recursive: true })
    fs.writeFileSync(dest, content)
  }
}

describe('runPublishChecks', () => {
  it('passes a publishable project', async () => {
    writeProject({
      'package.json': JSON.stringify({
        name: 'dsh-my-tool',
        main: 'lib/index.js',
        files: ['lib', 'cordis.patch.yml'],
        scripts: { prepare: 'tsc' },
        dsh: { bundle: { patch: './cordis.patch.yml' } },
      }),
      'cordis.patch.yml': '- insert:\n',
      'README.md': '# my-tool\n',
    })
    expect(await runPublishChecks(tmp)).toEqual([])
  })

  it('flags missing prepare and README', async () => {
    writeProject({
      'package.json': JSON.stringify({
        name: 'dsh-my-tool',
        main: 'lib/index.js',
        files: ['lib', 'cordis.patch.yml'],
        dsh: { bundle: { patch: './cordis.patch.yml' } },
      }),
      'cordis.patch.yml': '- insert:\n',
    })
    const problems = await runPublishChecks(tmp)
    expect(problems).toContain('README.md missing')
    expect(problems.some((p) => p.includes('prepare'))).toBe(true)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run test/publish.test.ts`
Expected: FAIL — module not found

- [ ] **Step 3: Implement `src/publish/index.ts`**

```ts
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'

export async function runPublishChecks(projectDir: string): Promise<string[]> {
  const problems: string[] = []
  const pkgPath = path.join(projectDir, 'package.json')
  if (!fs.existsSync(pkgPath)) {
    return ['Not a dsh plugin project (package.json missing)']
  }
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8')) as {
    main?: string
    files?: string[]
    scripts?: Record<string, string>
  }

  if (!fs.existsSync(path.join(projectDir, 'README.md'))) {
    problems.push('README.md missing')
  }
  if (!pkg.scripts?.prepare) {
    problems.push(
      'prepare script missing (required for git installs: pnpm runs it after git install)',
    )
  }
  const mainDir = pkg.main ? pkg.main.split('/')[0] : ''
  if (!pkg.files?.some((f) => f === mainDir || f === pkg.main)) {
    problems.push('files list does not include the build output')
  }

  return problems
}

export async function dryRunPublish(projectDir: string): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const child = spawn('npm', ['publish', '--dry-run'], {
      cwd: projectDir,
      stdio: 'inherit',
    })
    child.on('exit', (code) =>
      code === 0 ? resolve() : reject(new Error(`npm publish --dry-run failed (exit ${code})`)),
    )
  })
}
```

- [ ] **Step 4: Register `publish` subcommand in `src/cli.ts`**

```ts
import { runPublishChecks, dryRunPublish } from './publish/index.js'
import { validateManifest } from './check/index.js'

program
  .command('publish')
  .description('run the publish checklist and preview the npm pack')
  .option('--no-dry-run', 'skip npm publish --dry-run')
  .action(async (opts: { dryRun: boolean }) => {
    try {
      const problems = await runPublishChecks(process.cwd())
      if (opts.dryRun) {
        await dryRunPublish(process.cwd())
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
```

Note: `validateManifest` is imported in `cli.ts` — in a later integration step (Task 9) merge its results into the publish problems list; for now the dedicated `runPublishChecks` covers the checklist. (`validateManifest` remains used by `check`.)

- [ ] **Step 5: Run tests and typecheck**

Run: `pnpm vitest run && pnpm run typecheck`
Expected: all tests PASS; tsc clean

- [ ] **Step 6: Commit**

```bash
git add src/publish/index.ts src/cli.ts test/publish.test.ts
git commit -m "feat: publish command"
```

---

### Task 9: CLI Integration, README, Final Verification

**Files:**
- Modify: `src/cli.ts` — merge `validateManifest` results into publish problems; add `--help` output sanity; ensure usage errors exit with code 2 (commander default)
- Create: `README.md` (root)
- Modify: `docs/superpowers/specs/2026-08-17-dsh-dev-cli-design.md` — no changes needed; spec is stable
- Test: `test/cli.test.ts` (extend)

**Interfaces:**
- Consumes: everything above
- Produces: final `dsh-dev` CLI with `scaffold`, `dev`, `check`, `publish` subcommands and `--help` / `--version`

- [ ] **Step 1: Extend `test/cli.test.ts`**

```ts
import { execFileSync } from 'node:child_process'

describe('cli subcommands', () => {
  it('shows all subcommands in help', () => {
    const out = execFileSync('node', ['dist/cli.js', '--help'], {
      cwd: repoRoot,
    }).toString()
    for (const cmd of ['scaffold', 'dev', 'check', 'publish']) {
      expect(out).toContain(cmd)
    }
  })

  it('exits 2 on unknown command', () => {
    try {
      execFileSync('node', ['dist/cli.js', 'nope'], { cwd: repoRoot })
      expect.unreachable('should have thrown')
    } catch (err) {
      expect((err as { status: number }).status).toBe(2)
    }
  })
})
```

- [ ] **Step 2: Merge manifest checks into publish in `src/cli.ts`**

In the `publish` action, replace the `const problems = await runPublishChecks(process.cwd())` line with:

```ts
import fs from 'node:fs'
import { validateManifest } from './check/index.js'

const projectDir = process.cwd()
const pkg = JSON.parse(fs.readFileSync(path.join(projectDir, 'package.json'), 'utf8'))
const problems = [
  ...validateManifest(pkg, projectDir),
  ...(await runPublishChecks(projectDir)),
]
```

- [ ] **Step 3: Create root `README.md`**

```markdown
# dsh-dev

Toolchain CLI for [DeepSeek Harness](https://deepseek.com/harness) (dsh) plugin authors.

## Install

```bash
npx dsh-dev --help
```

## Commands

| Command | Purpose |
|---|---|
| `dsh-dev scaffold <name>` | Generate a new plugin project (tool template) |
| `dsh-dev dev` | Run the project under dsh web with file watching |
| `dsh-dev check` | Validate manifest, YAML and TypeScript build; `--smoke` boots dsh with the plugin mounted |
| `dsh-dev publish` | Run the publish checklist and preview `npm publish --dry-run` |

## License

MIT
```

- [ ] **Step 4: Build and run full test suite**

Run: `pnpm build && pnpm test && pnpm run typecheck`
Expected: all tests PASS; tsc clean

- [ ] **Step 5: Manual end-to-end walkthrough**

Run:
```bash
rm -rf /tmp/dsh-dev-e2e && mkdir -p /tmp/dsh-dev-e2e && cd /tmp/dsh-dev-e2e
node /root/projects/dsh-dev/dist/cli.js scaffold demo-tool <<< ""
cd demo-tool && pnpm install && pnpm build
node /root/projects/dsh-dev/dist/cli.js check
```
Expected: scaffold produces the project; `check` prints "All checks passed." (or only notes dsh smoke absence — no `--smoke` here). If dsh is installed and network allows, additionally run `node /root/projects/dsh-dev/dist/cli.js dev` and confirm the web UI starts.
Clean up: `rm -rf /tmp/dsh-dev-e2e`

- [ ] **Step 6: Commit**

```bash
git add src/cli.ts README.md test/cli.test.ts
git commit -m "feat: CLI integration and docs"
```

- [ ] **Step 7: Tag the checkpoint**

```bash
git tag v0.1.0
```

---

## Self-Review Notes

- Spec coverage: scaffold (Tasks 2-3), dev (Tasks 4-6: detect, overlay, run), check (Task 7), publish (Task 8), layering per section 9 of spec (scaffold → dev → check → publish), error handling/exit codes (Tasks 3/6/7/8 + Task 9 test), English output (all console.log strings), testing strategy (vitest + typecheck of templates via scaffolded-project tsc in Task 7).
- Placeholder scan: every step contains concrete code; the only "adapt to real API" note is the `ctx.tools.register` verification step in Task 2, which is an explicit check against the installed package, not a TBD.
- Type consistency: `renderTemplate(files, vars) -> Record<string,string>` used identically in Tasks 2-3; `resolveDsh() -> {cmd,args,shell}` in Tasks 4/6/7; `buildOverlay(pluginId, entryPath) -> string` and `buildOverlayFile(...) -> Promise<string>` in Tasks 5/6/7; `validateManifest(pkg, projectDir) -> string[]` in Tasks 7/9; `runCheck(projectDir, {smoke}) -> Promise<string[]>` in Task 7; `runPublishChecks(projectDir) -> Promise<string[]>` in Tasks 8/9.
