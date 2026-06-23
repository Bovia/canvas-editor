/** 多页缩略图条 UI（Phase 4.2） */

import { showConfirm } from './confirm.js';
import { toastWarning } from './toast.js';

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

    list.innerHTML = pages.map(p => `
      <div class="page-thumb ${p.index === active ? 'active' : ''}" data-index="${p.index}" title="${escapeHtml(p.title)}">
        <div class="page-thumb-preview" style="${pagePreviewStyle(p.background)}"></div>
        <span class="page-thumb-label">${escapeHtml(p.title)}</span>
        <div class="page-thumb-sort">
          <button type="button" class="page-sort-btn" data-dir="left" title="左移">‹</button>
          <button type="button" class="page-sort-btn" data-dir="right" title="右移">›</button>
        </div>
      </div>
    `).join('');

    pageInfo.textContent = `第 ${active + 1} 页 / 共 ${pages.length} 页`;

    list.querySelectorAll('.page-thumb').forEach(thumb => {
      const index = +thumb.dataset.index;

      thumb.addEventListener('click', e => {
        if (e.target.closest('.page-sort-btn')) return;
        documentManager.switchPage(index, { onLoaded: reinitHistory });
        render();
      });

      thumb.querySelector('[data-dir="left"]')?.addEventListener('click', async e => {
        e.stopPropagation();
        if (index > 0) {
          await documentManager.movePage(index, index - 1);
          render();
        }
      });

      thumb.querySelector('[data-dir="right"]')?.addEventListener('click', async e => {
        e.stopPropagation();
        if (index < pages.length - 1) {
          await documentManager.movePage(index, index + 1);
          render();
        }
      });
    });
  };

  document.getElementById('page-add').addEventListener('click', async () => {
    await documentManager.addPage();
    reinitHistory();
    render();
  });

  document.getElementById('page-duplicate').addEventListener('click', async () => {
    await documentManager.duplicatePage();
    reinitHistory();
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
    render();
  });

  documentManager.on('pageschange', render);
  documentManager.on('pagechange', () => {
    render();
    reinitHistory();
  });

  render();

  return { render };
}

function escapeHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
