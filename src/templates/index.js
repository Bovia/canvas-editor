/** 模板加载器 — 从 definitions/*.json 读取（Phase 4.3） */

export const CANVAS_PRESETS = {
  '1080x1920': { width: 1080, height: 1920, label: '竖版海报 1080×1920' },
  '1080x1080': { width: 1080, height: 1080, label: '方形 1080×1080' },
  '750x1334': { width: 750, height: 1334, label: '手机屏 750×1334' },
  '1920x1080': { width: 1920, height: 1080, label: '横版 1920×1080' },
};

const templateModules = import.meta.glob('./definitions/*.json', { eager: true });

export const TEMPLATES = Object.values(templateModules)
  .map(m => m.default)
  .sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'));

export function getTemplate(id) {
  return TEMPLATES.find(t => t.id === id);
}
