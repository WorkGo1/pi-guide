# Pi 源码读本

**[打开在线读本](https://workgo1.github.io/pi-guide/)**　·　[搭建一个 Harness](https://workgo1.github.io/pi-guide/#/harness)　·　[原书对读](https://workgo1.github.io/pi-guide/#/book)　·　[运行实验](https://workgo1.github.io/pi-guide/#/practice)　·　[下载交互版](https://github.com/WorkGo1/pi-guide/releases/latest/download/pi-guide.html)

网站公开可读。登录有权限的 GitHub 账号后，也可以在[仓库中逐节阅读](reader/README.md)、查看[实践记录](reader/experiments.md)或下载单文件版。书签、笔记和阅读进度保存在各自浏览器的本地存储中。

从一次版本号更新读懂 Agent Harness。六章、24 节正文与李博杰[《深入理解 AI Agent：设计原理与工程实践》中文 3.0 版](https://github.com/bojieli/ai-agent-book/tree/2531d2b58129fb6d625ddcb6f924e068b8fcd076)对读。正文使用 [Pi 的 b807b284 提交](https://github.com/earendil-works/pi/tree/b807b284b354aaff3b7a8b618d44007cc74d7a50)。原书的十章都列有阅读入口，本读本侧重运行时工程，后训练、长期记忆和多 Agent 的材料用作边界对照。

## 阅读

- 双击本目录的 **Pi源码研读.html** 可以离线阅读。文章、插图、26 份 Pi 源码、练习与运行引擎都在这一个文件里。原书正文和 GitHub 外链需要网络。
- 在本目录运行 `npm.cmd run dev` 启动 [本地网站](http://127.0.0.1:5173/)。macOS 和 Linux 使用 `npm`。
- 从 [导读](http://127.0.0.1:5173/) 进入 [搭建一个 Harness](http://127.0.0.1:5173/#/harness)，可分四步运行最小实现，下载后执行 `node harness.mjs 4`。看过李博杰原书的读者可以从 [原书对读](http://127.0.0.1:5173/#/book) 进入对应的 Pi 章节。
- [动手实践](http://127.0.0.1:5173/#/practice) 的六个实验直接使用 Pi 的 runAgentLoop，注册内存工具，注入固定脚本生成的模型响应。实验分别检验工具结果、权限边界、任务验收、回归样本、多轮检索与独立上下文交接。它们可以在浏览器运行，也能下载对应设置的 .mjs 文件用 Node.js 22 在本地重放。六个[原理演示](http://127.0.0.1:5173/#/lab/0)则是简化的教学模拟。
- 按 Ctrl K 或 ⌘ K 搜索章节、实验、术语、文件与部分 TypeScript 声明。代码框支持换行、复制、上下文、文件内查找、跳行和打开对应提交的源码。
- Aa 设置可以切换正文字体、字号、行距和纸张。桌面版可隐藏侧栏专注阅读。按节保存的笔记、书签、自测与阅读进度沿用旧版的浏览器存储。网页和离线文件各自保存记录。点击侧栏底部「阅读进度」，展开「备份与迁移学习记录」导出或导入 JSON 文件。笔记含明文，请妥善保管。

## 复现示例与检查

开发时使用 Node.js 22.19 和 npm 11。已附带 package-lock.json。重新安装依赖可在本目录运行 `npm.cmd ci`。

```powershell
node public/examples/mini-agent.mjs
node public/examples/mini-agent.mjs missing
node public/examples/mini-agent.mjs repeat
npm.cmd test
npm.cmd run check
npm.cmd run build
```

- `test` 检查章节、术语、实验引用、源码区间、数据迁移和示例场景。
- `check` 将 26 个快照和许可证与相邻目录 `../pi` 的 Git 提交比对，再运行 TypeScript 检查。
- `build` 生成可托管的静态目录 `dist` 以及单文件版 `Pi源码研读.html`。静态目录通过 HTTP 提供，路由使用 URL 哈希。
- `npm.cmd run test:ui` 需要先完成构建并在 5173 端口启动开发预览。测试使用独立的 Chromium 浏览器上下文，自动查找本机 Chrome 或 Edge。可通过 CHROME_PATH 指定其他 Chromium 可执行文件。

## 维护课程

网站发布在 `WorkGo1/WorkGo1.github.io` 的 `main` 分支、独立的 `pi-guide/` 目录。当前为手动发布。更新时将本仓库构建后的 `dist/index.html`、`pi.svg`、`valley.png` 和 `assets/`、`source/`、`examples/` 放到该目录，保留站点其余文件。若从 Hexo 重新生成整站，注意保留读本目录。本仓库、源码和私有发行版仍在 `WorkGo1/pi-guide`。

- 修改正文后运行 `npm.cmd run reader`，同步 `reader/` 中的 GitHub 阅读版。

- `src/Preface.tsx` 保存导读、搭建方法与原书对读，`src/pairings.ts` 给出引用的章节和行号。
- `src/starter.mjs` 是四步教学实现。`src/publish.mjs` 与 `src/tasks.ts` 分别提供六个实验的实现和讲解。修改脚本的分段注释时，应同时更新 `src/Practice.tsx` 中的示例选段。
- `npm.cmd run engine` 用 esbuild 从相邻的固定提交编译 `src/engine.mjs`。构建脚本仅选择循环实际使用的 pi-ai 导出和 pi-schema，保留 Pi 和 TypeBox 许可。预编译文件随本项目提供，阅读和常规构建无需另装 Pi。
- `src/part1.ts` 至 `src/part6.ts` 依次存放六篇课程。每个源码区间标注文件键以及首尾行号，起始行号为 1，包含结束行。
- `src/book.ts` 定义篇目、路线和预估时间。时间包含对照代码和完成练习的估计，实际进度因人而异。
- `src/terms.ts` 保存术语与相关章节。`src/Labs.tsx` 提供六种模拟实验。
- `src/source.json` 记录来源仓库、提交及快照列表。`npm.cmd run snapshot` 从相邻的 Pi 仓库读取固定提交的 Git 对象，重建 `public/source`。日常阅读、测试及构建可直接使用已有快照。
- 升级提交时需要重新核对每一个引用的语义、说明文本中的行号、实验和测试。范围有效仅说明文件中存在这些行。
- 上游代码采用 MIT 许可。版权和许可原文保存在 [public/source/LICENSE.txt](public/source/LICENSE.txt)。Pi 仓库的工作树与教程代码相互独立。
