# 安装文档（INSTALL.md）

`dsh-conversation-theme` 的安装、更新、卸载与故障排查。适用于 macOS 上的
DSH Desktop（内置 DeepSeek Harness）；其他平台原理相同，路径按实际
`$DSH_HOME` 调整。

## 1. 前置条件

- 已安装 DSH Desktop（或任意以 `dsh` 运行的 Harness 发行版）
- 找到 DSH 数据目录 `$DSH_HOME`：

  | 形态 | `$DSH_HOME` |
  |---|---|
  | DSH Desktop (macOS) | `~/Library/Application Support/DSH-Desktop/home` |
  | 命令行 dsh | `$HOME/.dsh`（默认，可用环境变量覆盖） |

- 本插件挂载到 **web profile**（GUI 所在的 profile）。

## 2. 安装

### 2.1 方式 A：软链 + profile bundle（推荐，无需 pnpm）

```sh
DSH_HOME="$HOME/Library/Application Support/DSH-Desktop/home"
PLUGIN_DIR="/path/to/dsh-conversation-theme"   # 本仓库目录

# 1) 把包链接到 profile 的共享模块目录（DSH 从该处解析 bundle）
ln -sfn "$PLUGIN_DIR" "$DSH_HOME/profiles/node_modules/dsh-conversation-theme"

# 2) 把包名加入 profile 的 bundle 层
#    编辑 "$DSH_HOME/profiles/web/package.json"，在 dsh.profile.bundles 中追加：
#    "dsh-conversation-theme"
```

`package.json` 中 `dsh.profile.bundles` 应为：

```json
"dsh": {
  "profile": {
    "bundles": [
      "@deepseek-ai/dsh-base",
      "@deepseek-ai/dsh-web-app",
      "dsh-conversation-theme"
    ]
  }
}
```

### 2.2 方式 B：`dsh plugin` 命令（需要 pnpm）

```sh
dsh plugin --profile web add /path/to/dsh-conversation-theme
```

### 2.3 生效

⚠️ **必须完全退出应用再重新打开**（Cmd+Q / 菜单 → 退出，然后重新启动）。
「文件 → 重试启动」在端口未变时只是复用旧服务进程，**不会**重新加载插件。

重启后验证：

- 打开 **设置 → 插件**：插件清单中出现 `conversation-theme`（已启用）
- 打开 **设置 → 插件 → 插件配置**：底部出现「对话区背景」折叠卡片
- 暗色模式下对话区默认为纯黑

## 3. 配置

设置 → 插件 → 插件配置 → 展开「对话区背景」：

- 暗色主题下可选：纯黑、VSCode/GitHub/One Dark、Dracula、Nord、Gruvbox、Carbon
- 浅色主题下可选：GitHub/One/Quiet/Solarized Light
- **官方默认**：两种主题下均可用，还原 DSH 原始配色

选择写入 `$DSH_HOME/settings.yaml` 的 `conversation-theme` 段，重启后保持。

## 4. 更新

```sh
cd /path/to/dsh-conversation-theme
git pull
# 完全退出并重新打开应用
```

（软链安装时改动即时指向新代码，但服务需重启才加载新 bundle。）

## 5. 卸载

```sh
DSH_HOME="$HOME/Library/Application Support/DSH-Desktop/home"

# 1) 从 "$DSH_HOME/profiles/web/package.json" 的 dsh.profile.bundles 移除本包名
# 2) 删除软链
rm "$DSH_HOME/profiles/node_modules/dsh-conversation-theme"
# 3) 可选：删除 settings.yaml 中的 conversation-theme 段
# 4) 完全退出并重新打开应用
```

## 6. 兼容性测试（改动后必跑）

```sh
# 客户端兼容性测试：模拟模块加载器 + cordis 服务 + 设置卡片挂载与交互
ELECTRON_RUN_AS_NODE=1 /Applications/DSH-Desktop.app/Contents/MacOS/DSH-Desktop \
  /path/to/dsh-conversation-theme/test/client-boot.test.cjs
# 退出码 0 = 全部通过
```

## 7. 常见问题

- **重启后没有生效？** 确认是"完全退出再打开"，而不是「重试启动」；
  并确认 `dsh.profile.bundles` 包含本包名、软链存在。
- **插件清单里没有本插件？** 检查 `$DSH_HOME/profiles/web/package.json` 的
  bundles 列表与 `profiles/node_modules` 软链；改动后需完整重启。
- **卡片不在最上面？** 这是预期行为：注册延迟一个微任务，排在内置卡片
  （Bash/AgentLoop/WebSearch）之后。
- **依赖解析失败（ERR_MODULE_NOT_FOUND）？** 本包 `node_modules/` 内有指向
  DSH 安装目录的软链（`dsh-settings`、`schemastery`）。DSH 升级后若安装路径
  变化，重建这两条软链即可：

  ```sh
  APP_NM="/Applications/DSH-Desktop.app/Contents/Resources/app.asar.unpacked/node_modules"
  ln -sfn "$APP_NM/@deepseek-ai/dsh-settings" node_modules/@deepseek-ai/dsh-settings
  ln -sfn "$APP_NM/@deepseek-ai/schemastery"  node_modules/@deepseek-ai/schemastery
  ```
