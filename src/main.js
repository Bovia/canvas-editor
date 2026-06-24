import { CanvasManager } from './editor/canvas-manager.js';
import { DocumentManager } from './editor/document-manager.js';
import { HistoryManager } from './editor/history.js';
import {
  downloadJSON,
  exportPNG,
  exportAllPagesPNG,
} from './editor/export.js';
import { initPanels, updateHistoryButtons, updateCanvasInfo, fitZoom, syncCanvasSizeSelect } from './ui/panels.js';
import { initPageStrip } from './ui/pages.js';
import { initToast, toastSuccess, toastError } from './ui/toast.js';
import { initConfirm, showConfirm } from './ui/confirm.js';
import { initWelcome, showWelcome, hideWelcome } from './ui/welcome.js';
import { initMobileGate, isMobileDevice } from './ui/mobile.js';
import { DRAFT_KEY, DRAFT_DEBOUNCE_MS } from './constants/draft.js';
import { saveRecentEntry } from './constants/recent.js';
import { getTemplate } from './templates/index.js';

const canvasManager = new CanvasManager();
const documentManager = new DocumentManager(canvasManager);
const history = new HistoryManager();
let draftTimer = null;
let editorReady = false;

/** 浏览器刷新进入时不保留草稿，避免开发/误刷新反复弹出恢复提示 */
function discardDraftOnReload() {
  const nav = performance.getEntriesByType('navigation')[0];
  if (nav?.type === 'reload') {
    clearDraft();
  }
}

function isEditorActive() {
  return editorReady && document.getElementById('welcome-screen')?.classList.contains('hidden');
}

async function boot() {
  initToast();
  initConfirm();
  discardDraftOnReload();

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

  initWelcome(handleDesignStart);

  const isMobile = initMobileGate(canvasManager);

  if (isMobile) {
    const tpl = getTemplate('blank-light');
    await loadDesign({ type: 'template', template: tpl });
    await finishEditorBoot();
    hideWelcome();
    return;
  }

  const params = new URLSearchParams(location.search);
  if (params.get('edit') === '1') {
    const restored = await tryRestoreDraft();
    if (restored) {
      await finishEditorBoot();
      hideWelcome();
      return;
    }
  }

  const draft = readDraft();
  if (draft?.pages?.length || draft?.canvas) {
    const restore = await showConfirm('发现未保存草稿，是否恢复？', {
      title: '恢复草稿',
      okText: '恢复',
      cancelText: '新建设计',
    });
    if (restore) {
      await documentManager.loadDocument(draft);
      document.getElementById('doc-name').value = draft.meta?.name || '未命名设计';
      await finishEditorBoot();
      hideWelcome();
      recordRecent(await documentManager.buildDocument());
      return;
    }
    clearDraft();
  }

  showWelcome();
}

async function handleDesignStart(opts) {
  await loadDesign(opts);
  await finishEditorBoot();
  recordRecent(await documentManager.buildDocument());
}

async function loadDesign(opts) {
  if (opts.type === 'blank') {
    await documentManager.loadBlank(opts.width, opts.height);
    document.getElementById('doc-name').value = '未命名设计';
    updateCanvasInfo(opts.width, opts.height);
    syncCanvasSizeSelect(opts.width, opts.height);
  } else if (opts.type === 'template') {
    await documentManager.loadTemplate(opts.template);
    document.getElementById('doc-name').value = opts.template.name || '未命名设计';
    updateCanvasInfo(documentManager.getMeta().width, documentManager.getMeta().height);
    syncCanvasSizeSelect(documentManager.getMeta().width, documentManager.getMeta().height);
  } else if (opts.type === 'document') {
    await documentManager.loadDocument(opts.doc);
    document.getElementById('doc-name').value = opts.doc.meta?.name || '未命名设计';
    updateCanvasInfo(documentManager.getMeta().width, documentManager.getMeta().height);
    syncCanvasSizeSelect(documentManager.getMeta().width, documentManager.getMeta().height);
  }
}

async function finishEditorBoot() {
  if (!editorReady) {
    history.init(canvasManager.fabric, () => updateHistoryButtons(history));
    editorReady = true;
  } else {
    history.init(canvasManager.fabric, () => updateHistoryButtons(history));
  }
  updateHistoryButtons(history);
  fitZoom(canvasManager);
}

function getDesignName() {
  const val = document.getElementById('doc-name').value.trim();
  return val || '未命名设计';
}

function recordRecent(doc) {
  if (doc) saveRecentEntry(doc);
}

function bindTopbar() {
  document.getElementById('btn-new').addEventListener('click', async () => {
    if (isMobileDevice()) {
      toastError('请用电脑编辑');
      return;
    }
    const leave = await showConfirm('新建设计将放弃当前未保存的更改，是否继续？', {
      title: '新建设计',
      okText: '继续',
    });
    if (!leave) return;
    clearDraft();
    showWelcome();
  });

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
      toastSuccess('PNG 已导出');
    } catch {
      toastError('导出失败，请重试');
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
      toastSuccess('全部页面已导出');
    } catch {
      toastError('导出失败，请重试');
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
      hideWelcome();
      await documentManager.loadDocument(doc);
      document.getElementById('doc-name').value = doc.meta?.name || '未命名设计';
      updateCanvasInfo(documentManager.getMeta().width, documentManager.getMeta().height);
      await finishEditorBoot();
      const saved = await documentManager.buildDocument();
      saveDraft(saved);
      recordRecent(saved);
      toastSuccess('项目已打开');
    } catch {
      toastError('无法打开项目文件，请检查 JSON 格式');
    }
    e.target.value = '';
  });
}

async function saveProjectJSON() {
  const doc = await documentManager.buildDocument();
  doc.meta.name = getDesignName();
  downloadJSON(doc);
  saveDraft(doc);
  recordRecent(doc);
  toastSuccess('项目已保存');
}

function bindKeyboard() {
  document.addEventListener('keydown', e => {
    const tag = e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (e.target.isContentEditable) return;
    if (document.body.classList.contains('mobile-readonly')) return;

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
  if (!isEditorActive()) return;
  clearTimeout(draftTimer);
  draftTimer = setTimeout(async () => {
    if (!isEditorActive()) return;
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

function clearDraft() {
  clearTimeout(draftTimer);
  draftTimer = null;
  try {
    localStorage.removeItem(DRAFT_KEY);
  } catch { /* ignore */ }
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
  await documentManager.loadDocument(draft);
  document.getElementById('doc-name').value = draft.meta?.name || '未命名设计';
  updateCanvasInfo(documentManager.getMeta().width, documentManager.getMeta().height);
  return true;
}

boot();
