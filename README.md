# 拾页 Shiye

**[English](README.en.md)**

把 ChatGPT、Gemini 和 Codex 的历史对话收进同一个本地档案：双击启动，随时搜索、阅读、收藏和导出，不需要终端、路径配置或安装任何依赖。

| 主界面 | Gemini 导出扩展 |
|---|---|
| <img src="docs/screenshot-web.png" width="480" alt="拾页主界面"> | <img src="docs/screenshot-extension.png" width="480" alt="Gemini 导出扩展"> |

## 功能

- 双击即用：Windows 与 macOS 发行包自带 Node 运行时，无需预装环境
- 本地存档：对话保存在本机 SQLite 档案库中，不上传、不联网同步
- 检索与阅读：按来源浏览，全文搜索标题与内容，直达出处
- 批量导入 / 导出 → 批量导入到其他工具：选择 Codex、Claude Code、ZCode 或 WorkBuddy，勾选对话、项目或全选当前范围。可设默认文件夹，也可逐项目指定目录。每条对话单独创建，重复导入同一目录会跳过内容未变的会话。
- 收藏与导出：标记重要对话，批量导出为 Markdown 或 Gemini 兼容 JSON
- Antigravity（反重力）：同步本机会话或导入 `transcript.jsonl`、`transcript_full.jsonl` 和日志 ZIP。在「继续会话」中复制问答，或将导出包里的 `context.md` 添加到新对话。
- Codex 同步：一键读取本机 Codex 会话，自动按项目和类型分组
- 文件导入：支持 ChatGPT / Gemini 导出文件，以及 Google Takeout 压缩包
- Gemini 浏览器扩展：在浏览器里一键导出当前账号的 Gemini 对话
- 备份与迁移：跨平台 `.shiye` 备份包，可自定义存储位置
- 界面默认简体中文，一键切换 English

## 下载

前往 [Releases](https://github.com/Ikaros-521/shiye/releases) 获取最新版本，每个 Release 都附带 `SHA256SUMS.txt`：

| 文件 | 平台 | 使用方式 |
|---|---|---|
| `Shiye-Windows-x64.zip` | Windows 11 x64 | 解压后双击「启动拾页.cmd」 |
| `Shiye-macOS-arm64.zip` | macOS 14+ Apple Silicon | 解压后将 `拾页.app` 拖入「应用程序」 |
| `Shiye-Gemini.zip` | Chrome 浏览器扩展 | 「管理扩展 → 开发者模式」中加载 |

两个桌面包都自带 Node 运行时，无需预装任何环境。

## 构建与使用

### Windows（x64）

```bash
python build-windows.py
```

生成 `拾页-Windows-x64.zip`，解压后双击「启动拾页.cmd」即可。构建需要 Python 3 与网络（自动下载并校验 Node.js 运行时）。

### macOS（Apple Silicon）

```bash
./build.sh
```

生成 `拾页.app`。构建机需要 Xcode 命令行工具（`swiftc`、`codesign`）和 `node`。

### Gemini 浏览器扩展

```bash
python build_extension.py
```

生成 `Shiye-Gemini.zip`，在 Chrome 的「管理扩展 - 开发者模式」中加载该压缩包。扩展默认显示简体中文，可切换 English。

## 从 hstry 导入

如果你已经在使用 [hstry](https://github.com/byteowlz/hstry)，可以在「数据与设置」中把已有资料库的对话一键复制进拾页，原资料库保持不变。没有 hstry 也可以直接使用拾页的所有功能。

## 开发

无 npm 依赖，需要 Node.js 24+（使用内置 `node:sqlite`）。

```bash
node --no-warnings --test "tests/*.test.mjs"
```

### 发布

推送 `v*` 形式的 tag 即可触发自动构建并发布 Release：

```bash
git tag v1.8.0 && git push origin v1.8.0
```

也可以在 Actions 页面手动运行「Release」工作流并指定已存在的 tag。

## 致谢

- **[hstry](https://github.com/byteowlz/hstry)** — 对话解析适配器源自该项目，感谢 hstry 的开源与启发。
- [Node.js](https://nodejs.org/) — 发行包内置的运行时。

## 许可

[MIT](LICENSE)
