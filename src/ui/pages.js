/** 多页缩略图条 UI（Phase 4.2） */

import { showConfirm } from './confirm.js';
import { toastWarning } from './toast.js';
import { renderPagePreviewDataUrl } from '../editor/page-thumbnail.js';

const thumbCache = new Map();
let thumbTimer = null;

function pagePreviewStyle(background) {
  if (!background) return 'background:#f5f5f7';
  if (background.type === 'image' && background.imageSrc) {
    return `background:url('${background.imageSrc}') center/cover no-repeat`;
  }
  return `background:${background.color || background.value || '#f5f5f7'}`;
}

export function initPageStrip(documentManager, history, callbacks = {}) {
  const list = document.getElementById('page-strip-list');
  const pageInfo = document.getElementById('page-info');

  const reinitHistory = () => {
    history.init(documentManager.canvasManager.fabric, () => callbacks.onHistoryChange?.());
    callbacks.onHistoryChange?.();
    callbacks.onPageLoaded?.();
  };

  const render = () => {
    const pages = documentManager.getPages();
    const active = documentManager.getActivePageIndex();

    list.innerHTML = pages.map(p => {
      const cached = thumbCache.get(p.id);
      const previewInner = cached
        ? `<img class="page-thumb-img" src="${cached}" alt="" />`
        : `<div class="page-thumb-fallback" style="${pagePreviewStyle(p.background)}"></div>`;
      return `
      <div class="page-thumb ${p.index === active ? 'active' : ''}" data-index="${p.index}" data-page-id="${p.id}" title="${escapeHtml(p.title)}">
        <div class="page-thumb-preview">
          ${previewInner}
          <span class="page-thumb-label">${escapeHtml(p.title)}</span>
        </div>
        <div class="page-thumb-sort">
          <button type="button" class="page-sort-btn" data-dir="left" title="左移" ${p.index === 0 ? 'disabled' : ''}>‹</button>
          <button type="button" class="page-sort-btn" data-dir="right" title="右移" ${p.index === pages.length - 1 ? 'disabled' : ''}>›</button>
        </div>
      </div>`;
    }).join('');

    pageInfo.textContent = `第 ${active + 1} 页 / 共 ${pages.length} 页`;
    bindThumbEvents(render);
  };

  function bindThumbEvents(rerender) {
    list.querySelectorAll('.page-thumb').forEach(thumb => {
      const index = +thumb.dataset.index;

      thumb.addEventListener('click', e => {
        if (e.target.closest('.page-sort-btn')) return;
        documentManager.switchPage(index, { onLoaded: reinitHistory });
        rerender();
      });

      thumb.querySelector('[data-dir="left"]')?.addEventListener('click', async e => {
        e.stopPropagation();
        if (index > 0) {
          await documentManager.movePage(index, index - 1);
          scheduleThumbnailRefresh(documentManager, rerender);
          rerender();
        }
      });

      thumb.querySelector('[data-dir="right"]')?.addEventListener('click', async e => {
        e.stopPropagation();
        if (index < documentManager.getPageCount() - 1) {
          await documentManager.movePage(index, index + 1);
          scheduleThumbnailRefresh(documentManager, rerender);
          rerender();
        }
      });
    });
  }

  document.getElementById('page-add').addEventListener('click', async () => {
    await documentManager.addPage();
    reinitHistory();
    scheduleThumbnailRefresh(documentManager, render);
    render();
  });

  document.getElementById('page-duplicate').addEventListener('click', async () => {
    await documentManager.duplicatePage();
    reinitHistory();
    scheduleThumbnailRefresh(documentManager, render);
    render();
  });

  document.getElementById('page-delete').addEventListener('click', async () => {
    if (documentManager.getPageCount() <= 1) {
      toastWarning('至少保留 1 页');
      return;
    }
    const ok = await showConfirm('确定删除当前页？', { title: '删除页面', okText: '删除' });
    if (!ok) return;
    await documentManager.deletePage();
    reinitHistory();
    scheduleThumbnailRefresh(documentManager, render);
    render();
  });

  documentManager.on('pageschange', () => {
    scheduleThumbnailRefresh(documentManager, render);
    render();
  });
  documentManager.on('pagechange', () => {
    render();
    reinitHistory();
  });

  const canvasManager = documentManager.canvasManager;
  canvasManager.on('modified', () => scheduleThumbnailRefresh(documentManager, render));
  canvasManager.on('changed', () => scheduleThumbnailRefresh(documentManager, render));

  render();
  scheduleThumbnailRefresh(documentManager, render);

  return { render, refreshThumbnails: () => scheduleThumbnailRefresh(documentManager, render, true) };
}

function scheduleThumbnailRefresh(documentManager, render, immediate = false) {
  clearTimeout(thumbTimer);
  const run = async () => {
    try {
      const doc = await documentManager.buildDocument();
      const { width, height } = doc.meta;
      await Promise.all(
        doc.pages.map(async page => {
          const url = await renderPagePreviewDataUrl(page, width, height);
          thumbCache.set(page.id, url);
        }),
      );
      render();
    } catch { /* ignore render errors */ }
  };
  if (immediate) run();
  else thumbTimer = setTimeout(run, 600);
}

function escapeHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
