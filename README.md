# Canvas 图文编辑器

类 Canva 的 Web 端可视化图文编辑工具。在画布上直接改字、拖拽排版、缩放元素，一键导出 PNG。

## 功能

- 画布编辑：选中、拖拽、缩放、旋转
- 文字：双击编辑、字号/颜色/对齐
- 图片：本地上传
- 模板：内置海报模板
- 图层：排序、锁定、删除
- 导出：PNG（2x）/ JSON 项目文件
- 撤销/重做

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

## 文档

- [PRD.md](./PRD.md) — 产品需求文档
- [ROADMAP.md](./ROADMAP.md) — 落地路线图（Phase 0–6，含 AI 生图规划）
- [CHANGELOG.md](./CHANGELOG.md) — 版本变更记录

## 在线演示

- 生产环境：[canva-two-eosin.vercel.app](https://canva-two-eosin.vercel.app)

## 技术栈

- Vite
- Fabric.js
- 原生 CSS（Apple HIG 风格）
