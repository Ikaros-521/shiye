# Shiye 拾页

**[简体中文](README.md)**

A local archive for your ChatGPT, Gemini and Codex conversations: double-click to launch, then search, read, star and export them at any time — no terminal, no path setup, no dependencies to install.

| Main window | Gemini export extension |
|---|---|
| <img src="docs/screenshot-web.png" width="480" alt="Shiye main window"> | <img src="docs/screenshot-extension.png" width="480" alt="Gemini export extension"> |

## Features

- Runs out of the box: Windows and macOS builds bundle the Node runtime
- Local storage: conversations live in an on-device SQLite archive; nothing is uploaded
- Find and read: browse by source, full-text search across titles and content
- **Bulk import / export → Import into another tool** lets you select conversations, projects or all filtered results. Choose Codex, Claude Code, ZCode or WorkBuddy, then set a default folder or choose folders per project. Each conversation gets a separate session. Repeating a batch skips unchanged copies in the same folder.
- Star and export: mark what matters, bulk export to Markdown or Gemini-compatible JSON
- Antigravity: sync local logs or import `transcript.jsonl`, `transcript_full.jsonl` or a ZIP of logs. Copy the Q&A from Continue session or attach the exported `context.md` to a new chat.
- Codex sync: read local Codex sessions in one click, grouped by project and type
- File import: ChatGPT / Gemini export files, including Google Takeout archives
- Gemini browser extension: export the current account's Gemini conversations from the browser
- Backup and migration: cross-platform `.shiye` archives, with a configurable storage location
- Interface defaults to 简体中文 and switches to English in one click

## Download

Grab the latest build from [Releases](https://github.com/Ikaros-521/shiye/releases); every release ships a `SHA256SUMS.txt`:

| File | Platform | How to use |
|---|---|---|
| `Shiye-Windows-x64.zip` | Windows 11 x64 | Unzip and double-click `启动拾页.cmd` |
| `Shiye-macOS-arm64.zip` | macOS 14+ Apple Silicon | Unzip and drag `拾页.app` into Applications |
| `Shiye-Gemini.zip` | Chrome extension | Load under Extensions → Developer mode |

Both desktop packages bundle the Node runtime; nothing needs to be installed.

## Build and run

### Windows (x64)

```bash
python build-windows.py
```

Produces `拾页-Windows-x64.zip`; unzip it and double-click `启动拾页.cmd`. Building requires Python 3 and network access (the Node.js runtime is downloaded and checksum-verified).

### macOS (Apple Silicon)

```bash
./build.sh
```

Produces `拾页.app`. The build machine needs the Xcode command line tools (`swiftc`, `codesign`) and `node`.

### Gemini browser extension

```bash
python build_extension.py
```

Produces `Shiye-Gemini.zip`; load it under Chrome's Extensions > Developer mode. The extension defaults to 简体中文 and can switch to English.

## Importing from hstry

If you already use [hstry](https://github.com/byteowlz/hstry), "Data & settings" copies conversations from your existing library into Shiye in one click, leaving the original untouched. Shiye works fully without hstry.

## Development

No npm dependencies; requires Node.js 24+ (built-in `node:sqlite`).

```bash
node --no-warnings --test "tests/*.test.mjs"
```

### Releasing

Pushing a `v*` tag builds and publishes a Release automatically:

```bash
git tag v1.8.0 && git push origin v1.8.0
```

Alternatively, run the "Release" workflow from the Actions tab and name an existing tag.

## Acknowledgements

- **[hstry](https://github.com/byteowlz/hstry)** — the conversation-parsing adapters originate from this project. Special thanks for open-sourcing it.
- [Node.js](https://nodejs.org/) — the runtime bundled with the builds.

## License

[MIT](LICENSE)
