import { Canvas } from 'fabric';
import {
  applyBackgroundTransform,
  createBackgroundColorRect,
  createBackgroundImage,
  normalizeBackgroundState,
} from './background.js';
import { createTextObject } from './export.js';

const THUMB_WIDTH = 48;

/** 离屏渲染单页预览（与导出 PNG 同一套 Fabric 管线） */
export async function renderPagePreviewDataUrl(page, docWidth, docHeight) {
  const normalized = normalizeBackgroundState(page.background);
  const backgroundColor = normalized.type === 'color' ? normalized.color : '#000000';
  const multiplier = THUMB_WIDTH / docWidth;

  const el = document.createElement('canvas');
  const exportCanvas = new Canvas(el, {
    width: docWidth,
    height: docHeight,
    backgroundColor,
  });

  try {
    if (page.canvas) {
      await exportCanvas.loadFromJSON(page.canvas);
    } else {
      exportCanvas.backgroundColor = backgroundColor;
      if (normalized.type === 'image' && normalized.imageSrc) {
        const img = await createBackgroundImage(normalized.imageSrc, docWidth, docHeight, {
          offsetX: normalized.offsetX,
          offsetY: normalized.offsetY,
          scale: normalized.scale,
        });
        exportCanvas.add(img);
      } else {
        exportCanvas.add(createBackgroundColorRect(docWidth, docHeight, normalized.color));
      }
      for (const elDef of page.elements || []) {
        if (elDef.type === 'text') {
          exportCanvas.add(createTextObject(elDef));
        }
      }
    }

    exportCanvas.backgroundColor = backgroundColor;
    const bg = exportCanvas.getObjects().find(o => o.isBackground);
    if (bg) {
      if (bg.bgType === 'image') {
        applyBackgroundTransform(bg, docWidth, docHeight);
      } else {
        bg.set({ left: 0, top: 0, width: docWidth, height: docHeight });
      }
      exportCanvas.sendObjectToBack(bg);
    }

    for (const obj of exportCanvas.getObjects()) {
      if (obj.isPlaceholder) obj.set({ visible: false });
    }

    exportCanvas.renderAll();

    return exportCanvas.toDataURL({
      format: 'jpeg',
      quality: 0.82,
      multiplier,
      enableRetinaScaling: false,
    });
  } finally {
    exportCanvas.dispose();
  }
}

export { THUMB_WIDTH };
