# DSH Backdrop

给 DeepSeek Harness 换一张自己的页面背景：在设置里选一张本地图片，它就会铺满整个页面——窗口、对话区、侧栏都透出这张图。

图片只保存在你自己的浏览器里，不上传、不落盘、不经过任何服务端。插件本身不带任何壁纸，用哪张图完全由你决定。

## 效果

### 默认背景（未设置图片时，与原生一致）

![默认背景 1](docs/images/default-1.png)

![默认背景 2](docs/images/default-2.png)

### 替换背景后

![替换背景后 1](docs/images/with-background-1.png)

![替换背景后 2](docs/images/with-background-2.png)

## 操作说明

1. 打开 **设置**（左下角账号菜单 → 设置，或快捷键 `Ctrl + Alt + ,`）。
2. 左侧选择 **通用设置**。
3. 找到 **页面背景图** 这一行，点 **选择图片**。

![设置页面背景图上传按钮](docs/images/settings-upload.png)

4. 选一张本地图片，背景立即生效，刷新页面后仍然保留。
5. 想换图再点 **更换图片**；想恢复默认就点 **移除**。

## 功能

- **自己上传**：图片来自你本地文件，插件不内置壁纸。
- **无遮罩**：图片按原始亮度显示，不做暗化处理。
- **整页铺满**：`cover` 等比铺满、居中、固定，滚动时不跟着跑。
- **可读性优先**：只把「窗口/对话区/面板页底色」和「左侧栏底色」两层底色变透明；菜单、弹层、卡片、代码块等抬升表面保留自己的背景，文字照常可读。
- **即选即用**：选完立刻生效，无需重启。
- **可以随时关掉**：在插件列表里禁用或卸载，注入的样式和底色覆盖会一起撤掉，页面回到原样。

## 安装

插件以本地目录形式安装（目录里要有 `package.json`）：

1. 克隆本仓库到本地：

   ```bash
   git clone https://github.com/oNindhc/dsh-backdrop.git
   ```

2. 在 DeepSeek Harness 里打开 **插件** → **添加插件**，选择刚克隆的目录。
3. 安装完成后刷新页面，进入 设置 → 通用设置，就能看到「页面背景图」。

> 包名是 `@local/dsh-wallpaper`，仅供本地安装使用；对外仓库叫 dsh-backdrop。

## 工作原理

1. 选图后先在浏览器里用 canvas 等比缩到最长边 2560px、转成 JPEG（质量 0.88），再存进 `localStorage`（键名 `dsh.wallpaper-background.image`）。
2. 把这张图写成页面根元素的内联样式：`background-image` + `background-size: cover` + `background-position: center` + `background-repeat: no-repeat` + `background-attachment: fixed`。
3. 同时通过 DSH 的主题 token 覆盖接口，只覆盖两个 token：
   - `--dsw-alias-bg-base` → `transparent`（窗口底色、对话区、面板页底色）
   - `--dsw-specific-sidebar-fill` → `transparent`（左侧栏、Windows 标题行底色）

   这样每个使用这两个 token 的界面都会自动透出背景图，而不依赖任何第三方包的内部类名。

没有设置图片时，上述三步全部不生效，页面与未安装时完全一致。

## 存储与隐私

- 图片保存在当前浏览器的 `localStorage`，键名 `dsh.wallpaper-background.image`。
- 不上传、不写磁盘、不经过任何服务端。
- 清除站点数据会同时清掉背景图；换浏览器、换设备、无痕窗口都不会带上它。

## 已知边界

- 仅 Web 端生效（`dsh.client.platform` 为 `web`），Electron 桌面端不加载。
- 一次只保存一张图。
- 浅色/深色外观显示同一张图。深色外观下文字对比度最好；浅色外观配深色图片时可能出现对比度不足。
- 插件管理、设置、文件预览、终端等面板共用同一个底色 token，因此也会透明。终端和文档预览在花哨背景上可读性会下降，需要时可在 `client.js` 里追加定向规则把它们恢复成不透明。

## 目录结构

```
.
├── package.json          # 插件清单：bundle patch + client 入口 + 展示资源
├── cordis.patch.yml      # 插入 Host 插件行
├── index.js              # Host 半边（空实现，渲染全在浏览器端）
├── client.js             # 浏览器端：设置行 UI + 背景绘制 + token 覆盖
├── icon.svg              # 插件图标
├── locale/
│   ├── zh.json
│   └── en.json
└── docs/
    ├── DETAIL.md         # 插件详情页文档
    └── images/           # README 与详情页用的截图
```
