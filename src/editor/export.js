import { Canvas, FabricText, FabricImage } from 'fabric';
import {
  BG_SERIALIZE_PROPS,
  applyBackgroundTransform,
  createBackgroundColorRect,
} from './background.js';

/** 导出 PNG 与 JSON 项目文件 */

export function getSafeDesignName(name) {
  const n = (name || '未命名设计').trim() || '未命名设计';
  return n.replace(/[\\/:*?"<>|]/g, '-');
}

export function formatExportDate() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}${m}${day}`;
}

export function buildDocumentMeta(canvasManager) {
  const { width, height, name } = canvasManager.getMeta();
  return {
    version: '0.2',
    meta: {
      name,
      width,
      height,
      createdAt: new Date().toISOString(),
    },
    background: canvasManager.getBackgroundState(),
    canvas: canvasManager.toJSON(),
  };
}

export function downloadJSON(doc, filename) {
  const blob = new Blob([JSON.stringify(doc, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const name = getSafeDesignName(doc.meta?.name);
  a.download = filename || `${name}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function exportPNG(canvasManager, multiplier = 2, designName) {
  const fabric = canvasManager.fabric;
  const prevActive = fabric.getActiveObject();
  fabric.discardActiveObject();
  fabric.requestRenderAll();

  const { width, height, backgroundColor } = canvasManager.getMeta();
  const json = canvasManager.toJSON();

  const el = document.createElement('canvas');
  const exportCanvas = new Canvas(el, {
    width,
    height,
    backgroundColor,
  });

  try {
    await exportCanvas.loadFromJSON(json);
    exportCanvas.backgroundColor = backgroundColor;

    const bg = exportCanvas.getObjects().find(o => o.isBackground);
    if (bg) {
      if (bg.bgType === 'image') {
        applyBackgroundTransform(bg, width, height);
      } else {
        bg.set({ left: 0, top: 0, width, height });
      }
      exportCanvas.sendObjectToBack(bg);
    }

    exportCanvas.renderAll();

    const dataUrl = exportCanvas.toDataURL({
      format: 'png',
      multiplier,
      enableRetinaScaling: false,
    });

    const safeName = getSafeDesignName(designName ?? canvasManager.getMeta().name);
    const date = formatExportDate();

    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${safeName}_${date}.png`;
    a.click();
  } finally {
    exportCanvas.dispose();
    if (prevActive) {
      fabric.setActiveObject(prevActive);
      fabric.requestRenderAll();
    }
  }
}

export async function loadDocumentJSON(canvasManager, doc) {
  const meta = doc.meta || {};
  if (meta.width && meta.height) {
    canvasManager.resize(meta.width, meta.height);
  }
  if (meta.name) {
    canvasManager.setName(meta.name);
  }

  if (doc.canvas) {
    await canvasManager.loadFromJSON(doc.canvas);
  } else if (doc.background) {
    await canvasManager.applyBackgroundState(doc.background);
  } else if (meta.backgroundColor) {
    await canvasManager.setBackgroundColor(meta.backgroundColor);
  }
}

export function createTextObject(opts) {
  return new FabricText(opts.text || '文字', {
    left: opts.left ?? 100,
    top: opts.top ?? 100,
    fontSize: opts.fontSize ?? 32,
    fontWeight: opts.fontWeight ?? 400,
    fill: opts.fill ?? '#1d1d1f',
    fontFamily: opts.fontFamily ?? 'PingFang SC, -apple-system, sans-serif',
    originX: opts.originX ?? 'left',
    originY: opts.originY ?? 'top',
    textAlign: opts.textAlign ?? 'left',
    lineHeight: opts.lineHeight ?? 1.2,
    id: opts.id ?? crypto.randomUUID(),
    layerName: opts.layerName ?? opts.text ?? '文字',
  });
}

export async function createImageObject(src, opts = {}) {
  const img = await FabricImage.fromURL(src, { crossOrigin: 'anonymous' });
  const maxW = opts.maxWidth ?? 400;
  if (img.width > maxW) {
    img.scaleToWidth(maxW);
  }
  img.set({
    left: opts.left ?? 100,
    top: opts.top ?? 100,
    id: opts.id ?? crypto.randomUUID(),
    layerName: opts.layerName ?? '图片',
  });
  return img;
}

export function createBackgroundRect(width, height, color) {
  return createBackgroundColorRect(width, height, color);
}

export { BG_SERIALIZE_PROPS };
