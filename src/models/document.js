/** 文档 / 页面数据模型（Phase 4） */

export function createPageId() {
  return crypto.randomUUID();
}

export function createEmptyPage(index, width, height) {
  return {
    id: createPageId(),
    title: `第 ${index + 1} 页`,
    background: { type: 'color', color: '#f5f5f7', offsetX: 0, offsetY: 0, scale: 1, fit: 'cover' },
    elements: [],
    canvas: null,
  };
}

/** 旧版单页 JSON → 多页 Document */
export function normalizeDocument(doc) {
  if (!doc) throw new Error('Invalid document');

  if (Array.isArray(doc.pages) && doc.pages.length > 0) {
    return {
      version: doc.version || '0.3',
      meta: doc.meta || { name: '未命名设计', width: 1080, height: 1920 },
      activePageIndex: doc.activePageIndex ?? 0,
      pages: doc.pages.map((p, i) => ({
        id: p.id || createPageId(),
        title: p.title || `第 ${i + 1} 页`,
        background: p.background || { type: 'color', color: '#f5f5f7' },
        elements: p.elements || [],
        canvas: p.canvas ?? null,
      })),
    };
  }

  const meta = doc.meta || { name: '未命名设计', width: 1080, height: 1920 };
  return {
    version: '0.3',
    meta,
    activePageIndex: 0,
    pages: [
      {
        id: createPageId(),
        title: '第 1 页',
        background: doc.background || {
          type: 'color',
          color: meta.backgroundColor || '#f5f5f7',
        },
        elements: [],
        canvas: doc.canvas ?? null,
      },
    ],
  };
}

/** 模板 v1（内联 background/elements）→ pages[] */
export function normalizeTemplate(template) {
  if (Array.isArray(template.pages) && template.pages.length > 0) {
    return {
      ...template,
      pages: template.pages.map((p, i) => ({
        id: p.id || createPageId(),
        title: p.title || `第 ${i + 1} 页`,
        background: p.background,
        elements: p.elements || [],
        canvas: p.canvas ?? null,
      })),
    };
  }

  return {
    ...template,
    pages: [
      {
        id: createPageId(),
        title: '第 1 页',
        background: template.background,
        elements: template.elements || [],
        canvas: null,
      },
    ],
  };
}

export function capturePageFromCanvas(canvasManager) {
  return {
    background: canvasManager.getBackgroundState(),
    canvas: canvasManager.toJSON(),
    elements: [],
  };
}
