import { CanvasManager } from './editor/canvas-manager.js';
import { DocumentManager } from './editor/document-manager.js';
import { HistoryManager } from './editor/history.js';
import {
  downloadJSON,
  exportPNG,
  exportAllPagesPNG,
} from './editor/export.js';
import { initPanels, updateHistoryButtons, updateCanvasInfo, fitZoom } from './ui/panels.js';
import { initPageStrip } from './ui/pages.js';
import { getTemplate } from './templates/index.js';
import { DRAFT_KEY, DRAFT_DEBOUNCE_MS } from './constants/draft.js';

const canvasManager = new CanvasManager();
const documentManager = new DocumentManager(canvasManager);
const history = new HistoryManager();
let draftTimer = null;

async function boot() {
  const canvasEl = document.getElementById('fabric-canvas');
  canvasManager.init(canvasEl);

  initPanels(documentManager, history, {
    onResize: () => fitZoom(canvasManager),
  });

  initPageStrip(documentManager, history, {
    onHistoryChange: () => updateHistoryButtons(history),
    onPageLoaded: () => {
      fitZoom(canvasManager);
      canvasManager.refreshBackgroundAfterLoad();
    },
  });

  bindTopbar();
  bindKeyboard();
  setupAutoSave();

  const restored = await tryRestoreDraft();
  if (!restored) {
    const defaultTpl = getTemplate('creative-poster');
    await documentManager.loadTemplate(defaultTpl);
    updateCanvasInfo(defaultTpl.width, defaultTpl.height);
  }

  history.init(canvasManager.fabric, () => updateHistoryButtons(history));
  updateHistoryButtons(history);
  fitZoom(canvasManager);
}

function getDesignName() {
  const val = document.getElementById('doc-name').value.trim();
  return val || '未命名设计';
}

function bindTopbar() {
  document.getElementById('doc-name').addEventListener('input', e => {
    documentManager.setName(e.target.value.trim() || '未命名设计');
    scheduleDraftSave();
  });

  document.getElementById('btn-undo').addEventListener('click', () => {
    history.undo();
    updateHistoryButtons(history);
    canvasManager.refreshBackgroundAfterLoad();
  });

  document.getElementById('btn-redo').addEventListener('click', () => {
    history.redo();
    updateHistoryButtons(history);
    canvasManager.refreshBackgroundAfterLoad();
  });

  document.getElementById('btn-export').addEventListener('click', async () => {
    const btn = document.getElementById('btn-export');
    btn.disabled = true;
    btn.textContent = '导出中…';
    try {
      await exportPNG(canvasManager, 2, getDesignName(), documentManager.getActivePageIndex());
    } finally {
      btn.disabled = false;
      btn.textContent = '导出 PNG';
    }
  });

  document.getElementById('btn-export-all').addEventListener('click', async () => {
    const btn = document.getElementById('btn-export-all');
    btn.disabled = true;
    try {
      await exportAllPagesPNG(documentManager, history, getDesignName());
    } finally {
      btn.disabled = false;
    }
  });

  document.getElementById('btn-save-json').addEventListener('click', () => {
    saveProjectJSON();
  });

  document.getElementById('btn-load-json').addEventListener('click', () => {
    document.getElementById('load-json-input').click();
  });

  document.getElementById('load-json-input').addEventListener('change', async e => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const doc = JSON.parse(text);
      await documentManager.loadDocument(doc);
      document.getElementById('doc-name').value = doc.meta?.name || '未命名设计';
      updateCanvasInfo(documentManager.getMeta().width, documentManager.getMeta().height);
      history.init(canvasManager.fabric, () => updateHistoryButtons(history));
      fitZoom(canvasManager);
      saveDraft(await documentManager.buildDocument());
    } catch {
      alert('无法打开项目文件，请检查 JSON 格式');
    }
    e.target.value = '';
  });
}

async function saveProjectJSON() {
  const doc = await documentManager.buildDocument();
  doc.meta.name = getDesignName();
  downloadJSON(doc);
  saveDraft(doc);
}

function bindKeyboard() {
  document.addEventListener('keydown', e => {
    const tag = e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (e.target.isContentEditable) return;

    const mod = e.metaKey || e.ctrlKey;

    if (mod && e.key === 'z' && !e.shiftKey) {
      e.preventDefault();
      history.undo();
      updateHistoryButtons(history);
      canvasManager.refreshBackgroundAfterLoad();
    } else if (mod && (e.key === 'Z' || (e.key === 'z' && e.shiftKey))) {
      e.preventDefault();
      history.redo();
      updateHistoryButtons(history);
      canvasManager.refreshBackgroundAfterLoad();
    } else if (mod && e.key === 'g' && !e.shiftKey) {
      e.preventDefault();
      canvasManager.groupSelection();
    } else if (mod && e.key === 'g' && e.shiftKey) {
      e.preventDefault();
      canvasManager.ungroupSelection();
    } else if (mod && e.key === 'd') {
      e.preventDefault();
      canvasManager.duplicateActive();
    } else if (mod && e.key === 's') {
      e.preventDefault();
      saveProjectJSON();
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      if (canvasManager.isTextEditing()) return;
      e.preventDefault();
      canvasManager.deleteActive();
    } else if (e.key === 'Escape') {
      canvasManager.setActiveObject(null);
    }
  });
}

function setupAutoSave() {
  canvasManager.on('modified', scheduleDraftSave);
  canvasManager.on('changed', scheduleDraftSave);
}

function scheduleDraftSave() {
  clearTimeout(draftTimer);
  draftTimer = setTimeout(async () => {
    const doc = await documentManager.buildDocument();
    doc.meta.name = getDesignName();
    saveDraft(doc);
  }, DRAFT_DEBOUNCE_MS);
}

function saveDraft(doc) {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(doc));
  } catch { /* quota */ }
}

function readDraft() {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (raw) return JSON.parse(raw);
    const legacy = localStorage.getItem('canvas-editor-draft');
    if (legacy) {
      localStorage.setItem(DRAFT_KEY, legacy);
      localStorage.removeItem('canvas-editor-draft');
      return JSON.parse(legacy);
    }
  } catch { /* ignore */ }
  return null;
}

async function tryRestoreDraft() {
  const draft = readDraft();
  if (!draft?.pages?.length && !draft?.canvas) return false;

  const restore = confirm('发现未保存草稿，是否恢复？');
  if (!restore) return false;

  await documentManager.loadDocument(draft);
  document.getElementById('doc-name').value = draft.meta?.name || '未命名设计';
  updateCanvasInfo(documentManager.getMeta().width, documentManager.getMeta().height);
  return true;
}

boot();
