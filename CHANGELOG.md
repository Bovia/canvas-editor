# Changelog

本文件记录 Canvas 图文编辑器的版本变更。规范见 [ROADMAP.md](./ROADMAP.md)。

## [1.1.0] - 2026-06-23

### Phase 6 — AI 生图

- **AI Tab**：输入描述 → 选风格/数量/插入方式 → 生成预览 → 点击插入画布或设为背景
- **Serverless 代理**：`api/generate-image.js` 调用 OpenAI DALL·E 3，API Key 仅存 Vercel 环境变量
- **用量限制**：客户端每日 10 次（localStorage）
- **本地开发**：`AI_DEV_MOCK=1` 可启用 mock 渐变图；或配置 `OPENAI_API_KEY`

---

## [1.0.0] - 2026-06-23

### Phase 5 — 产品化（对外 Beta）

- **欢迎页**：选尺寸 → 空白画布 / 选模板；支持从最近项目恢复
- **最近项目**：`localStorage` 记录最近 5 个设计，可删除单条
- **Toast 提示**：统一成功/错误/警告 toast，替换裸 `alert`
- **确认对话框**：应用模板、恢复草稿等场景使用自定义 confirm
- **移动端**：只读预览 +「请用电脑编辑」提示；`?edit=1` 可跳过欢迎页直达编辑器
- **README**：功能说明、快捷键表、模板贡献指南

---

## [0.5.0] - 2026-06-23

### Phase 4 — 多页与模板体系

- **文档模型**：`pages[]` + `activePageIndex`；旧版单页 JSON 自动迁移
- **多页 UI**：画布下方缩略图条；新增/复制/删除/排序；底栏「第 N 页 / 共 M 页」
- **模板 JSON 化**：`src/templates/definitions/*.json`（含双页模板「双页宣传」）
- **导出**：默认当前页 PNG；「导出全部」逐页下载

---

## [0.4.0] - 2026-06-23

### Phase 3 — 排版体验

- **对齐辅助线**：拖拽时吸附画布中心/四边及其他元素边缘/中心（6px 阈值）；品红中心线、蓝色边线
- **文字属性**：字重（400/600/700）、行距（1.0–2.0）、字体白名单下拉
- **多选与组合**：框选、`⌘/Ctrl+点击` 追加选中、`⌘G` 组合、`⌘⇧G` 解组、工具条按钮
- **图层面板**：锁定状态图标、双击图层名重命名

---

## [0.3.0] - 2026-06-23

### Phase 2 — 背景系统

- **数据模型**：`background: { type, color | imageSrc, offsetX, offsetY, scale, fit }`，背景层 `isBackground: true` 永置底
- **交互**：上传后「设为背景」；点击空白选中背景；图片背景可拖拽/角点缩放；工具条「重置位置」
- **模板**：规范 `background` + `meta` 字段；新增 2 个图片背景模板（`public/templates/`）
- **存取/导出**：JSON 含 `background` 字段；撤销/重做后背景状态正确；导出 PNG 背景完整

---

## [0.2.0] - 2026-06-23

### Phase 0 — 工程基线

- 首次 Git commit，分支策略 `main` + `feat/*`
- 新增 `vercel.json`，支持 Vercel 静态部署（`npm run build` → `dist/`）
- 生产环境：https://canva-two-eosin.vercel.app
- 文档齐全：`ROADMAP.md`、`CHANGELOG.md`、`PRD.md`
- `portfolio.md` 补充 `demoUrl` / `githubUrl`

### Phase 1 — 稳定性修复

- **导出**：导出前 `discardActiveObject()`，PNG 不含选框；文件名 `{设计名}_{YYYYMMDD}.png`；背景层铺满画布
- **自动保存**：`object:modified` / 变更后 debounce 3s 写入 `localStorage`（`canvas-editor-draft-v1`）；首次打开可恢复草稿
- **快捷键**：补全 `⌘S` 保存、`Esc` 取消选中；编辑文字时 Delete 不删元素
- **空状态**：图层面板引导文案；设计名为空时导出/保存使用「未命名设计」
- README 写入快捷键表

---

## [0.1.0] - 2026-06

### 新增

- 项目脚手架：Vite + Fabric.js + Apple 风 UI
- 单页画布：选中、拖拽、缩放、旋转、双击编辑文字
- 左侧面板：模板 / 文字 / 上传 / 图层
- 6 个内置纯色模板
- 撤销/重做、复制、锁定、删除
- 导出 PNG（2x）、保存/打开 JSON 项目
- 画布缩放与适应窗口
- 文档：`PRD.md`、`portfolio.md`、`README.md`、`ROADMAP.md`

### 已知限制

- 背景仅支持纯色，图片背景平移/缩放未实现（Phase 2）
- 无对齐线、多选、组合（Phase 3）

---

## [Unreleased]

按计划见 [ROADMAP.md](./ROADMAP.md)：

- Phase 6 后续：AI 文案建议、抠图等（P1+）
