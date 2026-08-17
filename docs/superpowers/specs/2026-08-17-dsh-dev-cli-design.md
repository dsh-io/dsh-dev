# dsh-dev — dsh 插件开发工具链 CLI 设计

日期:2026-08-17
状态:已获用户批准(分节评审通过)
后续:转入 writing-plans 生成实施计划

## 1. 背景与定位

DeepSeek AI 于 2026-08-13 开源了 DeepSeek Harness(`dsh`):一个"everything is a plugin"的 agent 运行时,
插件是官方明确指出的唯一扩展路径。官方已提供:

- `dsh` CLI(web / headless / plugin 管理 / profile 组合)
- Python 驱动 SDK(`deepseek_harness`)、TS 驱动 SDK(`@deepseek-ai/dsh-sdk-client`)
- 插件框架 SDK(`@deepseek-ai/cordis`)

**真空地带**:官方有插件教程和安装命令(`dsh plugin add`),但没有插件**创造端**的工具链——
脚手架、开发服务器、打包验证、发布检查全部缺失。

**产品**: `dsh-dev` — dsh 插件开发工具链 CLI。

**战略**: 商业/生态布局,面向个人开发者,纯开源(MIT)占位 dsh 生态,后续通过名气与周边产品变现。

## 2. 目标用户与成功标准

- 目标用户: dsh 插件作者(个人开发者,以 TypeScript 开发者为主)
- 成功标准(MVP 阶段):
  - `npx dsh-dev scaffold` 生成的插件能在 dsh web UI 中加载运行
  - `dsh-dev dev` 编辑插件源码后能在 dsh web 中看到效果(热重载或明确重启提示)
  - `dsh-dev check` 能在发布前拦截 manifest / 构建 / 加载三类错误
  - `dsh-dev publish` 输出完整发布检查清单并引导 npm/git 两种安装方式

## 3. 技术选型

- 语言/运行时: TypeScript / Node.js(与 dsh 生态同构,插件作者就是 TS 开发者)
- CLI 框架: commander(与官方 dsh 内部一致)
- 包管理: pnpm
- 测试: vitest;templates/ 下的 TS 文件参与类型检查

## 4. 架构原则

**只做"贴纸",不做"发动机"**:

- 不重新实现任何 harness 逻辑,全部复用官方能力:
  - 挂载本地插件 → 复用官方 `dsh web --patch <overlay>` 机制
  - 开发时类型 → 依赖 `@deepseek-ai/cordis`(仅 devDependency,模板中作为 dependency)
  - 运行/验证 → spawn 官方 `dsh`(headless 模式)
- 工具自身是薄的一层:模板生成 + 文件监听/重载触发 + 配置校验 + 检查清单
- 不向后兼容旧版本,随官方 API 演进直接更新(官方 developer preview,破坏性变更频繁)

## 5. 组件结构

单 npm 包 `dsh-dev`,内部模块分离:

```
dsh-dev/
├── src/
│   ├── cli.ts            # commander 入口,子命令分发
│   ├── scaffold/         # 模板生成 + 交互式提问
│   ├── dev/              # 监听 + 生成 patch overlay + 驱动 dsh web
│   ├── check/            # manifest/构建/加载验证
│   ├── publish/          # 发布前检查清单
│   └── dsh/              # 官方 dsh 检测与 spawn 封装
├── templates/            # 插件模板文件(函数式/tool 类型起步)
└── package.json
```

### 子命令

| 命令 | 作用 |
|---|---|
| `dsh-dev scaffold <name>` | 生成插件项目(模板 + cordis.yml + dsh.bundle manifest);`--init` 在已有空目录初始化 |
| `dsh-dev dev` | 作用于当前插件项目:监听变更 → 重新挂载到 dsh web,自动打开浏览器 |
| `dsh-dev check` | 校验 manifest、tsc 构建、dry-run 加载 |
| `dsh-dev publish` | 发布前检查清单(含 git 安装的 prepare 脚本提醒) |

## 6. 数据流

### scaffold

```
dsh-dev scaffold my-tool-plugin
→ 交互式提问:插件类型(tool / service / 空白)
→ 复制 templates/ + 替换占位符(包名、插件名)
→ 生成 package.json(dsh.bundle manifest)、cordis.yml、
   src/index.ts、tsconfig.json、README
→ 输出下一步指引:如何用 dsh-dev dev / dsh plugin 加载
```

### dev

dev 作用于当前目录:要求当前目录是已初始化的插件项目(含 dsh.bundle manifest 的 package.json),
未初始化时提示先运行 `dsh-dev scaffold` 或 `dsh-dev scaffold --init`(在已有目录初始化)。

```
dsh-dev dev
→ 检测 dsh 可用性(npx @deepseek-ai/dsh 或本地安装)
→ 生成临时 --patch overlay,把本地插件挂进 dsh
→ spawn dsh web → 自动打开 http://127.0.0.1:3080
→ chokidar 监听 src/ 变更 → 触发官方 Cordis 热重载
→ 插件不支持 HMR 时提示重启;Ctrl+C 清理临时文件与子进程
```

### check

```
dsh-dev check
→ 读取 package.json,校验 dsh.bundle manifest 字段
→ tsc --noEmit 构建检查
→ 校验 cordis.patch.yml 语法
→ (可选 --smoke)生成临时 profile,用 dsh headless 实际加载插件做冒烟验证
→ 输出检查报告 + 退出码(0 通过 / 1 失败)
```

### publish

```
dsh-dev publish
→ 检查清单:files 字段 / version 递增 / README 存在 /
   main 指向构建产物 / prepare 脚本(git 安装场景必需)
→ 提醒 GitHub topic:dsh-plugin
→ npm publish --dry-run 预览(不真正发布)
```

## 7. 错误处理

- 退出码:0 成功 / 1 失败 / 2 用法错误
- dsh 未安装/不可用时给出明确指引(npx 拉取或源码安装)
- dsh 子进程输出转发到终端,退出码透传
- CLI 输出用英文(面向全球生态)

## 8. 测试策略

- vitest 单测:模板生成快照对比、manifest 校验、占位符替换
- templates/ 的 TS 参与类型检查(保证模板开箱可编译)
- 集成测试:真实 spawn dsh headless 冒烟跑一个最小插件

## 9. 实施顺序(分层生长)

1. scaffold 端到端跑通(生成 → dsh web 可加载)
2. dev(监听 + overlay + 重载)
3. check
4. publish

每一层都建立在上一层可工作的产品之上,不引入投机性抽象。

## 10. 风险

- 官方 developer preview,API 快速变动 → 保持薄封装,跟随官方直接更新
- dsh 生态早期,用户量未知 → 纯开源低成本占位,不做商业化功能
- 官方暂不接受外部 PR → 以独立工具形态存在,插件话题标签(dsh-plugin)建立联系
