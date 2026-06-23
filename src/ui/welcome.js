import { CANVAS_PRESETS, TEMPLATES } from '../templates/index.js';
import { listRecent, loadRecentDocument, removeRecent } from '../constants/recent.js';
import { showConfirm } from './confirm.js';
import { toastError } from './toast.js';

let welcomeEl = null;
let onStartCallback = null;

export function initWelcome(onStart) {
  welcomeEl = document.getElementById('welcome-screen');
  onStartCallback = onStart;
  if (!welcomeEl) return;

  renderRecent();
  renderSizes();
  renderTemplates();

  document.getElementById('welcome-open-file')?.addEventListener('click', () => {
    document.getElementById('load-json-input')?.click();
  });
}

export function showWelcome() {
  welcomeEl?.classList.remove('hidden');
  document.getElementById('app-shell')?.classList.add('editor-hidden');
  renderRecent();
}

export function hideWelcome() {
  welcomeEl?.classList.add('hidden');
  document.getElementById('app-shell')?.classList.remove('editor-hidden');
}

function renderRecent() {
  const list = document.getElementById('welcome-recent-list');
  const section = document.getElementById('welcome-recent-section');
  if (!list) return;

  const items = listRecent();
  if (!items.length) {
    section.hidden = true;
    return;
  }

  section.hidden = false;
  list.innerHTML = items.map(item => `
    <button type="button" class="recent-card" data-id="${item.id}">
      <span class="recent-card-name">${escapeHtml(item.name)}</span>
      <span class="recent-card-meta">${item.width}×${item.height} · ${item.pageCount}页</span>
      <span class="recent-card-time">${formatRelative(item.updatedAt)}</span>
      <button type="button" class="recent-card-remove" data-remove="${item.id}" title="移除">×</button>
    </button>
  `).join('');

  list.querySelectorAll('.recent-card').forEach(card => {
    card.addEventListener('click', async e => {
      if (e.target.closest('.recent-card-remove')) return;
      const doc = loadRecentDocument(card.dataset.id);
      if (!doc) {
        toastError('找不到该项目的本地记录');
        removeRecent(card.dataset.id);
        renderRecent();
        return;
      }
      await startDesign({ type: 'document', doc });
    });
  });

  list.querySelectorAll('.recent-card-remove').forEach(btn => {
    btn.addEventListener('click', async e => {
      e.stopPropagation();
      const ok = await showConfirm('从最近列表中移除？', { title: '移除记录' });
      if (!ok) return;
      removeRecent(btn.dataset.remove);
      renderRecent();
    });
  });
}

function renderSizes() {
  const grid = document.getElementById('welcome-size-grid');
  if (!grid) return;

  grid.innerHTML = Object.entries(CANVAS_PRESETS).map(([key, p]) => `
    <button type="button" class="size-card" data-size="${key}">
      <span class="size-card-label">${p.label.split(' ')[0]}</span>
      <span class="size-card-dim">${p.width} × ${p.height}</span>
    </button>
  `).join('');

  grid.querySelectorAll('.size-card').forEach(card => {
    card.addEventListener('click', () => {
      const preset = CANVAS_PRESETS[card.dataset.size];
      if (preset) startDesign({ type: 'blank', width: preset.width, height: preset.height });
    });
  });
}

function renderTemplates() {
  const grid = document.getElementById('welcome-template-grid');
  if (!grid) return;

  const picks = TEMPLATES.slice(0, 6);
  grid.innerHTML = picks.map(t => `
    <button type="button" class="template-pick" data-id="${t.id}">
      <div class="template-pick-preview" style="${previewStyle(t)}"></div>
      <span class="template-pick-name">${escapeHtml(t.name)}</span>
    </button>
  `).join('');

  grid.querySelectorAll('.template-pick').forEach(btn => {
    btn.addEventListener('click', () => {
      const tpl = TEMPLATES.find(t => t.id === btn.dataset.id);
      if (tpl) startDesign({ type: 'template', template: tpl });
    });
  });
}

async function startDesign(opts) {
  hideWelcome();
  await onStartCallback?.(opts);
}

function previewStyle(t) {
  if (!t.preview) return 'background:#f5f5f7';
  return t.preview.startsWith('url(') ? `background:${t.preview}` : `background:${t.preview}`;
}

function formatRelative(iso) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return '刚刚';
  if (mins < 60) return `${mins} 分钟前`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} 小时前`;
  const days = Math.floor(hours / 24);
  return `${days} 天前`;
}

function escapeHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
