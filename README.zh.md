# dsh-conversation-theme

为 [DeepSeek Harness (DSH)](https://github.com/deepseek-ai/deepseek-harness)
右侧对话界面（对话列 + 详情列）提供可配置的背景色：纯黑、常用深/浅色 IDE
色板，或官方默认。

DSH 树外 bundle 插件。配置入口：**设置 → 插件 → 插件配置**（可折叠卡片）。

## 功能

- **纯黑** `#000000`（默认）及常用 IDE 色板：
  深色 VSCode/GitHub/One Dark/Dracula/Nord/Gruvbox/Carbon，
  浅色 GitHub/One/Quiet/Solarized Light
- **明暗自适应**：暗色主题只提供深色系、浅色主题只提供浅色系，文字始终可读；
  切换主题时自动纠正为对应默认值
- **官方默认**：一键还原 DSH 原始配色
- 选中态零布局变化（品牌色边框 + 纯绘制光圈），不抖动、不重排
- 只影响对话区与详情列，左侧栏不受影响

## 安装

详见 [INSTALL.md](INSTALL.md)（安装 / 更新 / 卸载 / 故障排查）。

快速安装（macOS，DSH Desktop）：

```sh
DSH_HOME="$HOME/Library/Application Support/DSH-Desktop/home"
ln -sfn "$PWD" "$DSH_HOME/profiles/node_modules/dsh-conversation-theme"
# 在 "$DSH_HOME/profiles/web/package.json" 的 dsh.profile.bundles 中追加
# "dsh-conversation-theme"，然后完全退出并重新打开应用
```

## 测试

```sh
ELECTRON_RUN_AS_NODE=1 /Applications/DSH-Desktop.app/Contents/MacOS/DSH-Desktop \
  test/client-boot.test.cjs
```

## 许可证

MIT
