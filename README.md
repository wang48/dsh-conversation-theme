# dsh-conversation-theme

给 DSH 右侧对话界面（对话列 + 详情列）的背景加一个可配置的**背景色预设**，
默认纯黑 `#000`。配置入口：**设置 → 插件 → 插件配置 → 对话区背景**。

- **官方默认**：不覆盖，跟随 DSH 官方主题（暗色 `rgb(21,21,23)` / 亮色白）
- **纯黑** `#000000`
- 常用深色 IDE 灰：VSCode 深色 `#1e1e1e`、GitHub 深色 `#0d1117`、One Dark `#282c34`、
  Dracula `#282a36`、Nord `#2e3440`、Gruvbox `#282828`、Carbon `#161616`
- 浅色 IDE 色：GitHub 浅色 `#ffffff`、One Light `#fafafa`、Quiet Light `#f5f5f5`、
  Solarized 浅色 `#fdf6e3`

卡片为**可折叠**样式（与内置插件配置卡片一致，默认折叠），并排在内置卡片
（Bash/AgentLoop/WebSearch）之后，不在最上面。

## 与外观（明暗主题）的关系

- 暗色主题下只显示深色系预设，浅色主题下只显示浅色系预设；
  「官方默认」两种模式下都可用——避免浅色背景配浅色文字这类不可见组合
  （label 在暗色下近白、浅色下近黑）。
- 切换明暗主题时，若已选预设不属于新主题，自动改用它在该主题下的默认值
  （暗色 → 纯黑；浅色 → 官方默认），不修改已存设置。

## 作用原理

- 右侧对话区（布局网格的 center 列）与详情列都透过 token `--dsw-alias-bg-base`
  取色。插件在 body 上设置 `data-dsh-pbc` 与 `--dsh-pbc-bg`，CSS 规则只在
  `body[data-dsh-pbc]` 下把两列背景与列内 `--dsw-alias-bg-base` 指向该变量，
  因此换色零重绘、即时生效；选「官方默认」时移除属性即可完全还原。
- 选择通过 host 侧注册的 `conversation-theme` 设置命名空间持久化
  （写入 `$DSH_HOME/settings.yaml`），重启后保持。
- 配置卡片注册在 `settings.plugin.item`（key = 命名空间），由
  「设置 → 插件 → 插件配置」tab 按命名空间分发展示。

## 结构

```
package.json        dsh.bundle（cordis.patch.yml）+ dsh.client 声明
cordis.patch.yml    包内自带：把本包注册为 loader 条目（id: conversation-theme）
lib/index.js        host 侧：注册 settings 命名空间 + apply 入口
lib/client.js       browser 侧：注入 CSS、应用预设、注册插件配置卡片
test/               客户端兼容性测试（client-boot.test.cjs）
node_modules/       host 依赖的局部链接（dsh-settings、schemastery）
```

> `node_modules/` 内是指向 DSH 安装目录的软链：Node 在解析 loader 条目时会
> realpath 到本包的真实位置，裸导入只能从包内向上解析，因此把两个 host 依赖
> 链到包内。若 DSH 应用升级后路径变化，重建这两条软链即可。

## 安装（已注册为 web profile 的官方 bundle）

本机已完成：

1. 包软链到 `$DSH_HOME/profiles/node_modules/dsh-conversation-theme`
   （DSH 从 profile 目录解析 bundle 的官方路径）。
2. `$DSH_HOME/profiles/web/package.json` 的 `dsh.profile.bundles` 追加本包名
   —— 插件行由**包内自带**的 `cordis.patch.yml` 插入，与 profile 的用户层
   `cordis.patch.yml` 完全解耦：删掉用户层文件不会影响插件。

> 注意：本机 web profile 的配置热重载（HMR）不可用（web-app 禁用了基础 hmr
> 行），因此改完必须重启服务（文件 → 重试启动）才生效。
> 另外：不要再把本插件的 `insert` 行加进 profile 的用户层
> `cordis.patch.yml`——bundle 层已经插入，再加会重复。

## 卸载

从 `$DSH_HOME/profiles/web/package.json` 的 `dsh.profile.bundles` 移除本包名，
删除软链 `$DSH_HOME/profiles/node_modules/dsh-conversation-theme`，重启服务。

## 测试（改动后必跑）

```sh
# 客户端兼容性测试（模拟模块加载器 + cordis 服务 + 设置行挂载与交互）
ELECTRON_RUN_AS_NODE=1 /Applications/DSH-Desktop.app/Contents/MacOS/DSH-Desktop \
  dsh-conversation-theme/test/client-boot.test.cjs
# 退出码 0 = 全部通过

# 启动测试（备用端口 3399，验证 host 引导 + bundle 服务）
cd "$DSH_HOME" && ELECTRON_RUN_AS_NODE=1 /Applications/DSH-Desktop.app/Contents/MacOS/DSH-Desktop \
  --expose-internals /Applications/DSH-Desktop.app/Contents/Resources/app.asar.unpacked/node_modules/@deepseek-ai/dsh/lib/bin.js \
  web --host 127.0.0.1 --port 3399
# 然后检查 http://127.0.0.1:3399/ 的 __DSH_BOOT__ 是否包含插件条目
```

## 自定义

- 增删预设：编辑 `lib/client.js` 里的 `PRESETS` 表（id + 颜色），并在 `zh`/`en`
  字典里补上 `pbc.preset.<id>` 文案，重启服务。
- 想让输入框/气泡也跟随所选颜色：在 CSS 规则里追加
  `--dsw-specific-input-major: var(--dsh-pbc-bg, #000);`、
  `--dsw-specific-bubble: var(--dsh-pbc-bg, #000);` 等。
- 默认预设：改 host 侧 schema 的 `preset` 默认值（`lib/index.js`）。

## 兼容性说明

CSS 同时使用了当前安装版布局包的 CSS-module 哈希类名（`.pI_x6G_centerCol`
等）与 `[class$="_centerCol"]` 属性兜底；即使未来 dsh 更新导致哈希变化，
属性选择器仍可命中，插件继续生效。
