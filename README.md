# Canvas 图文编辑器

类 Canva 的 Web 端可视化图文编辑工具。在画布上直接改字、拖拽排版、缩放元素，一键导出 PNG。

**在线演示：** [canva-two-eosin.vercel.app](https://canva-two-eosin.vercel.app)

## 功能

- **欢迎页**：选画布尺寸，空白开始或从模板创建；最近 5 个项目快速恢复
- **画布编辑**：选中、拖拽、缩放、旋转、对齐辅助线吸附
- **文字**：双击编辑；字号 / 颜色 / 对齐 / 字重 / 行距 / 字体白名单
- **图片**：本地上传，可设为背景并拖拽缩放
- **模板**：9 个内置 JSON 模板（含双页宣传）
- **多页**：页面缩略图条，新增 / 复制 / 删除 / 排序
- **图层**：排序、锁定、双击重命名、组合 / 解组
- **导出**：当前页 PNG（2x）、导出全部页、保存 / 打开 JSON 项目
- **自动保存**：编辑后 debounce 写入本地草稿，刷新可恢复
- **撤销 / 重做**
- **AI 生图**：左侧 AI Tab，描述生成背景/素材（需 Vercel 配置 `OPENAI_API_KEY`）

## AI 生图配置

1. 在 [Vercel 项目设置](https://vercel.com) → Environment Variables 添加 `OPENAI_API_KEY`
2. 重新部署后，编辑器左侧「AI」Tab 即可使用
3. 本地开发：复制 `.env.example` 为 `.env.local`，设置 `OPENAI_API_KEY` 或 `AI_DEV_MOCK=1` 启用 mock

每日生成上限 10 次（浏览器 localStorage 计数）。

## 截图

> 截图文件可放入 [`docs/screenshots/`](./docs/screenshots/) 后取消注释。

<!--
![欢迎页](./docs/screenshots/welcome.png)
![编辑器](./docs/screenshots/editor.png)
-->

## 开发

```bash
npm install
npm run dev
```

## 构建

```bash
npm run build
npm run preview
```

生产构建 gzip 后主包约 **102 KB**（Phase 5 目标 < 150 KB）。

## 快捷键

| 快捷键 | 动作 |
|--------|------|
| `⌘/Ctrl + Z` | 撤销 |
| `⌘/Ctrl + Shift + Z` | 重做 |
| `⌘/Ctrl + D` | 复制选中元素 |
| `⌘/Ctrl + G` | 组合 |
| `⌘/Ctrl + Shift + G` | 解组 |
| `Delete / Backspace` | 删除（编辑文字时不触发） |
| `⌘/Ctrl + S` | 保存 JSON 项目 |
| `Esc` | 取消选中 |

## 贡献模板

模板定义在 `src/templates/definitions/*.json`，由 Vite 自动加载，无需改 JS。

### 1. 新建 JSON 文件

例如 `src/templates/definitions/my-poster.json`：

```json
{
  "id": "my-poster",
  "name": "我的海报",
  "width": 1080,
  "height": 1920,
  "pages": [
    {
      "title": "第 1 页",
      "background": {
        "type": "color",
        "color": "#f5f5f7"
      },
      "elements": [
        {
          "type": "text",
          "text": "标题文字",
          "left": 120,
          "top": 200,
          "width": 840,
          "fontSize": 72,
          "fontWeight": 700,
          "fill": "#1d1d1f",
          "textAlign": "center"
        }
      ]
    }
  ]
}
```

### 2. 规范 checklist

1. **尺寸**：优先 1080×1920 或 1080×1080
2. **安全区**：重要文字距边缘 ≥ 48px
3. **文字层**：标题 + 正文，不超过 4 层
4. **图片背景**：放 `public/templates/`，1920 边长以内，WebP/JPG，< 500KB；JSON 里用相对路径或 `imageSrc`
5. **自测**：改字 → 拖位置 → 导出 PNG → 与预览对比

### 3. 验证

```bash
npm run dev
```

在欢迎页或左侧模板面板中应能看到新模板。

## 文档

- [PRD.md](./PRD.md) — 产品需求文档
- [ROADMAP.md](./ROADMAP.md) — 落地路线图（Phase 0–6，含 AI 生图规划）
- [CHANGELOG.md](./CHANGELOG.md) — 版本变更记录

## 技术栈

- Vite
- Fabric.js
- 原生 CSS（Apple HIG 风格）
