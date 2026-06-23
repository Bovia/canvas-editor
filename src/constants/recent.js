/** 最近文件（localStorage，最多 5 条） */

export const RECENT_KEY = 'canvas-editor-recent-v1';
export const RECENT_DOC_PREFIX = 'canvas-editor-recent-doc-';
export const RECENT_MAX = 5;

export function listRecent() {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveRecentEntry(doc) {
  if (!doc?.meta?.name) return;
  const entry = {
    id: doc.meta.id || crypto.randomUUID(),
    name: doc.meta.name,
    width: doc.meta.width,
    height: doc.meta.height,
    pageCount: doc.pages?.length || 1,
    updatedAt: new Date().toISOString(),
  };

  doc.meta.id = entry.id;

  const prevItems = listRecent();
  let items = prevItems.filter(i => i.id !== entry.id);
  items.unshift(entry);
  items = items.slice(0, RECENT_MAX);

  const keepIds = new Set(items.map(i => i.id));
  for (const old of prevItems) {
    if (!keepIds.has(old.id)) {
      localStorage.removeItem(RECENT_DOC_PREFIX + old.id);
    }
  }

  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(items));
    localStorage.setItem(RECENT_DOC_PREFIX + entry.id, JSON.stringify(doc));
  } catch { /* quota */ }

  return entry;
}

export function loadRecentDocument(id) {
  try {
    const raw = localStorage.getItem(RECENT_DOC_PREFIX + id);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function removeRecent(id) {
  const items = listRecent().filter(i => i.id !== id);
  localStorage.setItem(RECENT_KEY, JSON.stringify(items));
  localStorage.removeItem(RECENT_DOC_PREFIX + id);
}
