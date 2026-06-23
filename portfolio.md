---
title: Canvas 图文编辑器
description: 类 Canva 的 Web 端可视化图文编辑工具，支持模板、拖拽排版、文字编辑与高清导出
tags:
  - JavaScript
  - Fabric.js
  - Vite
  - Canvas
date: 2026-06
devices:
  - desktop
  - tablet
demoUrl: https://canva-two-eosin.vercel.app
githubUrl: https://github.com/bovia-s-projects/canva
---

## 为什么做这个

做海报、社交配图时，PS 太重、表单类工具又不够自由。想要一个打开浏览器就能用、能在画布上直接改字拖位置的轻量编辑器，不依赖后端，导出即所得。

## 它解决了什么

提供模板驱动的可视化编辑体验：选中元素即可拖拽、缩放、旋转；双击改字；左侧管理图层与素材；一键导出 PNG 或保存 JSON 继续编辑。适合非设计背景的人快速出图。

## 一个值得说的技术决定

编辑器运行时与导出共用 **Fabric.js 同一渲染管线**。所有元素状态序列化为 JSON，预览和导出读同一份数据，避免「预览好看、导出跑偏」。画布逻辑坐标与视图缩放分离，拖拽换算不受 zoom 影响。

```js
// 导出时离屏重建 canvas，与编辑器使用相同 JSON → Fabric 对象流程
const exportCanvas = new Canvas(null, { width, height });
loadDocumentJSON(exportCanvas, documentState);
exportCanvas.toDataURL({ multiplier: 2 });
```

## 结果

MVP 支持单页画布、文字/图片/背景、内置模板、图层管理与 JSON/PNG 导出。纯前端静态部署，零运维。

后续按 [ROADMAP.md](./ROADMAP.md) 推进；**AI 生图**计划在 1.0 Beta 之后（Phase 6）接入。
