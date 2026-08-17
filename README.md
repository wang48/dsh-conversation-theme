# dsh-conversation-theme

Configurable background for the right-side conversation surface in
[DeepSeek Harness (DSH)](https://github.com/deepseek-ai/deepseek-harness):
pure black, common dark/light IDE palettes, or the official default.

A DSH out-of-tree bundle plugin. Configurable in
**Settings → Plugins → 插件配置** as a collapsible card.

## Features

- **Pure black** `#000000` (default) and popular IDE palettes:
  VSCode/GitHub/One Dark/Dracula/Nord/Gruvbox/Carbon (dark),
  GitHub/One/Quiet/Solarized Light (light)
- **Scheme-aware**: dark theme offers dark palettes only, light theme light
  palettes only, so labels stay readable; auto-corrects on theme switch
- **Official default** restores DSH's own colors
- Zero-layout-delta selection: brand border + paint-only ring, no reflow
- Only the conversation/details columns are affected; the sidebar is untouched

## Install

See [INSTALL.md](INSTALL.md) for setup, update, uninstall, and
troubleshooting.

Quick start (macOS, DSH Desktop):

```sh
DSH_HOME="$HOME/Library/Application Support/DSH-Desktop/home"
ln -sfn "$PWD" "$DSH_HOME/profiles/node_modules/dsh-conversation-theme"
# append "dsh-conversation-theme" to dsh.profile.bundles in
# "$DSH_HOME/profiles/web/package.json", then fully quit and reopen the app
```

## Test

```sh
ELECTRON_RUN_AS_NODE=1 /Applications/DSH-Desktop.app/Contents/MacOS/DSH-Desktop \
  test/client-boot.test.cjs
```

## License

MIT
