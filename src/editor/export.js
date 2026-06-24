import { Canvas, IText, FabricImage } from 'fabric';
import { applyBackgroundTransform, createBackgroundColorRect } from './background.js';
import { normalizeFontFamily } from '../constants/fonts.js';
import { TEXT_PLACEHOLDER } from '../constants/text.js';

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

export function buildDocumentMeta(documentManager) {
  return documentManager.buildDocument();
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

export async function exportPNG(canvasManager, multiplier = 2, designName, pageIndex = 0) {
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

    for (const obj of exportCanvas.getObjects()) {
      if (obj.isPlaceholder) obj.set({ visible: false });
    }

    exportCanvas.renderAll();

    const dataUrl = exportCanvas.toDataURL({
      format: 'png',
      multiplier,
      enableRetinaScaling: false,
    });

    const safeName = getSafeDesignName(designName ?? canvasManager.getMeta().name);
    const date = formatExportDate();
    const pageSuffix = pageIndex > 0 ? `_p${pageIndex + 1}` : '';

    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${safeName}${pageSuffix}_${date}.png`;
    a.click();
  } finally {
    exportCanvas.dispose();
    if (prevActive) {
      fabric.setActiveObject(prevActive);
      fabric.requestRenderAll();
    }
  }
}

export async function exportAllPagesPNG(documentManager, history, designName) {
  const total = documentManager.getPageCount();
  const current = documentManager.getActivePageIndex();
  const safeName = getSafeDesignName(designName);
  const date = formatExportDate();

  for (let i = 0; i < total; i++) {
    await documentManager.switchPage(i, {
      onLoaded: () => history.init(documentManager.canvasManager.fabric, () => {}),
    });
    await exportPNG(documentManager.canvasManager, 2, `${safeName}_p${i + 1}`, 0);
    await new Promise(r => setTimeout(r, 300));
  }

  await documentManager.switchPage(current, {
    onLoaded: () => history.init(documentManager.canvasManager.fabric, () => {}),
  });
}

export function isTextObject(obj) {
  if (!obj || obj.isBackground) return false;
  const t = obj.type;
  return t === 'i-text' || t === 'text' || t === 'textbox';
}

export function createTextObject(opts) {
  const fontSize = opts.fontSize ?? 32;
  const text = new IText(opts.text || TEXT_PLACEHOLDER, {
    left: opts.left ?? 100,
    top: opts.top ?? 100,
    fontSize,
    fontWeight: opts.fontWeight ?? 400,
    fill: opts.fill ?? '#1d1d1f',
    fontFamily: normalizeFontFamily(opts.fontFamily),
    originX: opts.originX ?? 'left',
    originY: opts.originY ?? 'top',
    textAlign: opts.textAlign ?? 'left',
    lineHeight: opts.lineHeight ?? 1.2,
    editable: true,
    minWidth: Math.max(80, fontSize * 2),
    id: opts.id ?? crypto.randomUUID(),
    layerName: opts.layerName ?? opts.text ?? '文字',
    isPlaceholder: opts.isPlaceholder ?? false,
    _savedFill: opts._savedFill,
  });
  text.setControlsVisibility?.({ mtr: false });
  return text;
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
