import { toastWarning } from './toast.js';
import { showConfirm } from './confirm.js';
import { initAiPanel } from './ai-panel.js';
import { TEMPLATES, CANVAS_PRESETS } from '../templates/index.js';
import { FONT_WHITELIST, FONT_WEIGHTS, normalizeFontFamily } from '../constants/fonts.js';
import { isTextObject } from '../editor/export.js';

function templatePreviewStyle(t) {
  if (!t.preview) return 'background:#f5f5f7';
  if (t.preview.startsWith('url(')) {
    return `background:${t.preview}`;
  }
  return `background:${t.preview}`;
}

export function initPanels(documentManager, history, callbacks) {
  const canvasManager = documentManager.canvasManager;

  initNavTabs();
  renderTemplateGrid(documentManager, history);
  initTextPanel(canvasManager);
  initUploadPanel(canvasManager);
  initAiPanel(canvasManager);
  initLayerPanel(canvasManager);
  initFloatToolbar(canvasManager);
  initZoom(canvasManager);
  initCanvasSize(documentManager, history);

  canvasManager.on('selection', obj => {
    updateTextPropsPanel(canvasManager);
    updateFloatToolbar(canvasManager, obj);
    highlightLayerItem(obj);
    refreshFloatToolbars(canvasManager);
  });

  canvasManager.on('changed', () => {
    renderLayerList(canvasManager);
    if (canvasManager.shouldRecordHistory()) {
      history.push();
    }
  });

  canvasManager.on('modified', () => {
    if (canvasManager.shouldRecordHistory()) {
      history.push();
    }
    const obj = canvasManager.getActiveObject();
    updateTextPropsPanel(canvasManager);
  });

  canvasManager.on('resize', () => {
    callbacks.onResize?.();
    fitZoom(canvasManager);
  });

  renderLayerList(canvasManager);
}

function initNavTabs() {
  const navItems = document.querySelectorAll('.nav-item');
  const panels = document.querySelectorAll('.panel-content');

  navItems.forEach(btn => {
    btn.addEventListener('click', () => {
      const panelId = btn.dataset.panel;
      navItems.forEach(b => b.classList.toggle('active', b === btn));
      panels.forEach(p => {
        p.classList.toggle('active', p.id === `panel-${panelId}`);
      });
    });
  });
}

function renderTemplateGrid(documentManager, history) {
  const canvasManager = documentManager.canvasManager;
  const grid = document.getElementById('template-grid');
  grid.innerHTML = TEMPLATES.map(t => `
    <button type="button" class="template-card" data-id="${t.id}">
      <div class="template-card-preview" style="${templatePreviewStyle(t)}">${t.name}</div>
      <div class="template-card-name">${t.width}×${t.height}${t.pages?.length > 1 ? ` · ${t.pages.length}页` : ''}</div>
    </button>
  `).join('');

  grid.querySelectorAll('.template-card').forEach(card => {
    card.addEventListener('click', async () => {
      const tpl = TEMPLATES.find(t => t.id === card.dataset.id);
      if (!tpl) return;
      if (canvasManager.getObjects().length > 0 || documentManager.getPageCount() > 1) {
        const ok = await showConfirm('应用模板将替换全部页面内容，是否继续？', { title: '应用模板' });
        if (!ok) return;
      }
      await documentManager.loadTemplate(tpl);
      syncCanvasSizeSelect(tpl.width, tpl.height);
      history.init(canvasManager.fabric, () => updateHistoryButtons(history));
      updateCanvasInfo(tpl.width, tpl.height);
    });
  });
}

function initTextPanel(canvasManager) {
  document.getElementById('add-heading').addEventListener('click', () => {
    canvasManager.addHeading();
  });
  document.getElementById('add-body').addEventListener('click', () => {
    canvasManager.addBody();
  });

  const fontWeightSelect = document.getElementById('prop-font-weight');
  fontWeightSelect.innerHTML = FONT_WEIGHTS.map(
    w => `<option value="${w.value}">${w.label} (${w.value})</option>`,
  ).join('');

  const fontFamilySelect = document.getElementById('prop-font-family');
  fontFamilySelect.innerHTML = FONT_WHITELIST.map(
    f => `<option value="${f.value}">${f.label}</option>`,
  ).join('');

  const fontSize = document.getElementById('prop-font-size');
  const fontSizeVal = document.getElementById('prop-font-size-val');
  const color = document.getElementById('prop-color');
  const lineHeight = document.getElementById('prop-line-height');
  const lineHeightVal = document.getElementById('prop-line-height-val');
  const alignBtns = document.querySelectorAll('.align-btn');

  fontSize.addEventListener('input', () => {
    fontSizeVal.textContent = fontSize.value;
    canvasManager.updateTextProps({ fontSize: +fontSize.value });
  });

  color.addEventListener('input', () => {
    canvasManager.updateTextProps({ fill: color.value });
  });

  lineHeight.addEventListener('input', () => {
    lineHeightVal.textContent = (+lineHeight.value).toFixed(1);
    canvasManager.updateTextProps({ lineHeight: +lineHeight.value });
  });

  fontWeightSelect.addEventListener('change', () => {
    canvasManager.updateTextProps({ fontWeight: +fontWeightSelect.value });
  });

  fontFamilySelect.addEventListener('change', () => {
    canvasManager.updateTextProps({ fontFamily: fontFamilySelect.value });
  });

  alignBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      alignBtns.forEach(b => b.classList.toggle('active', b === btn));
      canvasManager.updateTextProps({ textAlign: btn.dataset.align });
    });
  });
}

function updateTextPropsPanel(canvasManager) {
  const section = document.getElementById('text-props');
  const obj = canvasManager.getEditableTextObject();
  if (!obj) {
    section.hidden = true;
    return;
  }
  section.hidden = false;
  document.getElementById('prop-font-size').value = obj.fontSize || 32;
  document.getElementById('prop-font-size-val').textContent = Math.round(obj.fontSize || 32);
  document.getElementById('prop-color').value = rgbToHex(obj.isPlaceholder ? obj._savedFill : obj.fill) || '#1d1d1f';
  document.getElementById('prop-line-height').value = obj.lineHeight || 1.2;
  document.getElementById('prop-line-height-val').textContent = (+ (obj.lineHeight || 1.2)).toFixed(1);
  document.getElementById('prop-font-weight').value = String(obj.fontWeight || 400);
  document.getElementById('prop-font-family').value = normalizeFontFamily(obj.fontFamily);
  document.querySelectorAll('.align-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.align === (obj.textAlign || 'left'));
  });
}

function initUploadPanel(canvasManager) {
  const input = document.getElementById('upload-input');
  const zone = document.getElementById('upload-zone');
  const setBgBtn = document.getElementById('set-as-background');
  const bgHint = document.getElementById('upload-bg-hint');

  const markUploadReady = () => {
    setBgBtn.disabled = false;
    bgHint.textContent = '已上传图片，可点击「设为背景」';
  };

  zone.addEventListener('click', () => input.click());
  input.addEventListener('change', async () => {
    if (input.files?.[0]) {
      await canvasManager.addImageFromFile(input.files[0]);
      markUploadReady();
    }
    input.value = '';
  });

  zone.addEventListener('dragover', e => {
    e.preventDefault();
    zone.classList.add('dragover');
  });
  zone.addEventListener('dragleave', () => zone.classList.remove('dragover'));
  zone.addEventListener('drop', async e => {
    e.preventDefault();
    zone.classList.remove('dragover');
    const file = e.dataTransfer.files?.[0];
    if (file?.type.startsWith('image/')) {
      await canvasManager.addImageFromFile(file);
      markUploadReady();
    }
  });

  setBgBtn.addEventListener('click', async () => {
    const ok = await canvasManager.setBackgroundFromLastUpload();
    if (!ok) toastWarning('请先上传一张图片');
  });

  document.getElementById('set-bg-color').addEventListener('click', () => {
    const color = document.getElementById('bg-color-picker').value;
    canvasManager.setBackgroundColor(color);
  });
  document.getElementById('bg-color-picker').addEventListener('input', e => {
    canvasManager.setBackgroundColor(e.target.value);
  });
}

function initLayerPanel(canvasManager) {
  // rendered dynamically
}

function renderLayerList(canvasManager) {
  const list = document.getElementById('layer-list');
  const objects = [...canvasManager.getObjects()].reverse();
  const bg = canvasManager.getBackgroundObject();
  const active = canvasManager.getActiveObject();

  if (!objects.length && !bg) {
    list.innerHTML = `
      <li class="layer-empty">
        <p>画布暂无元素</p>
        <p class="layer-empty-hint">从左侧「文字」添加标题/正文，或在「上传」中拖入图片</p>
      </li>`;
    return;
  }

  let html = objects.map(obj => {
    const isGroup = obj.type === 'group';
    const icon = isGroup ? '▦' : (isTextObject(obj) ? 'T' : '🖼');
    const name = obj.layerName || (isTextObject(obj) ? obj.text?.slice(0, 12) : isGroup ? '组合' : '图片') || '元素';
    const selected = obj === active || (active?.type === 'activeselection' && active.contains?.(obj)) ? 'selected' : '';
    const lockIcon = obj.lockMovementX ? '<span class="layer-lock" title="已锁定">🔒</span>' : '';
    return `
      <li class="layer-item ${selected}" data-id="${obj.id}">
        <span class="layer-item-icon">${icon}</span>
        <span class="layer-item-name">${lockIcon}${escapeHtml(name)}</span>
        <span class="layer-item-actions">
          <button type="button" class="layer-action-btn" data-action="up" title="上移">↑</button>
          <button type="button" class="layer-action-btn" data-action="down" title="下移">↓</button>
          <button type="button" class="layer-action-btn" data-action="delete" title="删除">×</button>
        </span>
      </li>`;
  }).join('');

  if (bg) {
    const bgName = bg.bgType === 'image' ? '背景（图片）' : '背景（纯色）';
    const bgSelected = bg === active ? 'selected' : '';
    html += `
      <li class="layer-item layer-item-bg ${bgSelected}" data-id="${bg.id}">
        <span class="layer-item-icon">▣</span>
        <span class="layer-item-name">${bgName}</span>
      </li>`;
  }

  list.innerHTML = html;

  list.querySelectorAll('.layer-item:not(.layer-item-bg)').forEach(item => {
    const id = item.dataset.id;
    const obj = canvasManager.getObjects().find(o => o.id === id);
    if (!obj) return;

    item.addEventListener('click', e => {
      if (e.target.closest('.layer-action-btn')) return;
      canvasManager.setActiveObject(obj);
    });

    item.querySelector('.layer-item-name')?.addEventListener('dblclick', e => {
      e.stopPropagation();
      startLayerRename(item, obj, canvasManager);
    });

    item.querySelector('[data-action="up"]')?.addEventListener('click', e => {
      e.stopPropagation();
      canvasManager.moveLayer(obj, 'up');
    });
    item.querySelector('[data-action="down"]')?.addEventListener('click', e => {
      e.stopPropagation();
      canvasManager.moveLayer(obj, 'down');
    });
    item.querySelector('[data-action="delete"]')?.addEventListener('click', e => {
      e.stopPropagation();
      canvasManager.removeObject(obj);
    });
  });

  const bgItem = list.querySelector('.layer-item-bg');
  if (bgItem && bg) {
    bgItem.addEventListener('click', () => canvasManager.setActiveObject(bg));
  }
}

function highlightLayerItem(obj) {
  document.querySelectorAll('.layer-item').forEach(item => {
    let selected = obj && item.dataset.id === obj.id;
    if (!selected && obj?.type === 'activeselection') {
      selected = obj.getObjects().some(o => o.id === item.dataset.id);
    }
    item.classList.toggle('selected', selected);
  });
}

function startLayerRename(item, obj, canvasManager) {
  const nameEl = item.querySelector('.layer-item-name');
  if (!nameEl || nameEl.querySelector('input')) return;

  const current = obj.layerName || '';
  const input = document.createElement('input');
  input.type = 'text';
  input.className = 'layer-rename-input';
  input.value = current;
  nameEl.textContent = '';
  nameEl.appendChild(input);
  input.focus();
  input.select();

  const commit = () => {
    canvasManager.renameObject(obj, input.value);
    renderLayerList(canvasManager);
  };

  input.addEventListener('blur', commit);
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      input.blur();
    } else if (e.key === 'Escape') {
      e.stopPropagation();
      renderLayerList(canvasManager);
    }
  });
}

function hideAllFloatToolbars() {
  document.getElementById('float-toolbar').hidden = true;
  document.getElementById('bg-toolbar').hidden = true;
}

/** 根据当前选中态决定是否展示浮动工具条（无选中 → 不展示） */
function refreshFloatToolbars(canvasManager) {
  hideAllFloatToolbars();

  if (canvasManager.isTextEditing()) return;

  const obj = canvasManager.getActiveObject();
  if (!obj) return;

  const toolbar = document.getElementById('float-toolbar');
  const bgToolbar = document.getElementById('bg-toolbar');

  // 纯色背景选中：视为无操作对象，不展示工具条
  if (obj.isBackground) {
    if (obj.bgType !== 'image') return;
    if (positionToolbar(bgToolbar, obj, canvasManager)) {
      bgToolbar.hidden = false;
    }
    return;
  }

  updateFloatToolbar(canvasManager, obj);
  if (positionToolbar(toolbar, obj, canvasManager)) {
    toolbar.hidden = false;
  }
}

function initFloatToolbar(canvasManager) {
  const canvas = canvasManager.fabric;

  document.getElementById('tb-group').addEventListener('click', () => canvasManager.groupSelection());
  document.getElementById('tb-ungroup').addEventListener('click', () => canvasManager.ungroupSelection());
  document.getElementById('tb-duplicate').addEventListener('click', () => canvasManager.duplicateActive());
  document.getElementById('tb-lock').addEventListener('click', () => canvasManager.toggleLockActive());
  document.getElementById('tb-delete').addEventListener('click', () => canvasManager.deleteActive());
  document.getElementById('tb-bg-reset').addEventListener('click', () => canvasManager.resetBackgroundPosition());

  const onTransform = e => {
    if (e.target === canvasManager.getActiveObject()) {
      refreshFloatToolbars(canvasManager);
    }
  };

  canvas.on('selection:created', () => refreshFloatToolbars(canvasManager));
  canvas.on('selection:updated', () => refreshFloatToolbars(canvasManager));
  canvas.on('selection:cleared', () => hideAllFloatToolbars());
  canvas.on('object:moving', onTransform);
  canvas.on('object:scaling', onTransform);
  canvas.on('object:rotating', onTransform);
  canvas.on('text:editing:entered', () => hideAllFloatToolbars());
  canvas.on('editing:exited', () => refreshFloatToolbars(canvasManager));

  document.getElementById('canvas-scroll')?.addEventListener('scroll', () => {
    refreshFloatToolbars(canvasManager);
  });
}

/** 计算工具条位置，成功返回 true，失败返回 false（不展示） */
function positionToolbar(toolbar, obj, canvasManager) {
  const area = document.getElementById('canvas-area');
  const wrapper = document.getElementById('canvas-wrapper');
  if (!area || !wrapper || !obj) return false;

  const areaRect = area.getBoundingClientRect();
  const wrapperRect = wrapper.getBoundingClientRect();
  const { width, height } = canvasManager.getMeta();

  if (wrapperRect.width < 40 || wrapperRect.height < 40) return false;

  const bound = obj.getBoundingRect();
  if (!bound.width || bound.width < 1) return false;

  const scaleX = wrapperRect.width / width;
  const scaleY = wrapperRect.height / height;
  const centerX = wrapperRect.left - areaRect.left + (bound.left + bound.width / 2) * scaleX;
  const topY = wrapperRect.top - areaRect.top + bound.top * scaleY - 44;

  if (
    centerX < 8 ||
    centerX > areaRect.width - 8 ||
    topY < -24 ||
    topY > areaRect.height - 8
  ) {
    return false;
  }

  toolbar.style.left = `${centerX}px`;
  toolbar.style.top = `${Math.max(8, topY)}px`;
  return true;
}

function applyCanvasZoom(scale, canvasManager) {
  const area = document.getElementById('canvas-scroll');
  const wrapper = document.getElementById('canvas-wrapper');
  const { width, height } = canvasManager.getMeta();
  const pct = Math.round(scale * 100);

  currentZoom = scale;
  wrapper.style.width = `${width}px`;
  wrapper.style.height = `${height}px`;
  wrapper.style.transform = `scale(${scale})`;
  wrapper.style.transformOrigin = 'top left';

  const scaledW = width * scale;
  const scaledH = height * scale;
  wrapper.style.marginLeft = `${Math.max(0, (area.clientWidth - scaledW) / 2)}px`;
  wrapper.style.marginTop = `${Math.max(0, (area.clientHeight - scaledH) / 2)}px`;

  document.getElementById('zoom-slider').value = pct;
  document.getElementById('zoom-label').textContent = `${pct}%`;
  canvasManager.recalcOffset();
  refreshFloatToolbars(canvasManager);
}

function updateFloatToolbar(canvasManager, obj) {
  const toolbar = document.getElementById('float-toolbar');
  const bgToolbar = document.getElementById('bg-toolbar');
  const groupBtn = document.getElementById('tb-group');
  const ungroupBtn = document.getElementById('tb-ungroup');

  if (!obj || obj.isBackground) {
    toolbar.hidden = true;
    if (!(obj?.isBackground && obj.bgType === 'image')) {
      bgToolbar.hidden = true;
    }
    return;
  }

  groupBtn.hidden = !canvasManager.canGroup();
  ungroupBtn.hidden = !canvasManager.canUngroup();
}

let currentZoom = 0.5;

function initZoom(canvasManager) {
  const slider = document.getElementById('zoom-slider');

  const applyZoom = val => {
    applyCanvasZoom(val / 100, canvasManager);
    slider.value = val;
  };

  slider.addEventListener('input', () => applyZoom(+slider.value));
  document.getElementById('zoom-out').addEventListener('click', () => applyZoom(Math.max(10, +slider.value - 10)));
  document.getElementById('zoom-in').addEventListener('click', () => applyZoom(Math.min(200, +slider.value + 10)));
  document.getElementById('zoom-fit').addEventListener('click', () => fitZoom(canvasManager));

  window.fitZoom = () => fitZoom(canvasManager);
}

function fitZoom(canvasManager) {
  const area = document.getElementById('canvas-scroll');
  const { width, height } = canvasManager.getMeta();
  const pad = 80;
  const scaleX = (area.clientWidth - pad) / width;
  const scaleY = (area.clientHeight - pad) / height;
  const scale = Math.min(scaleX, scaleY, 1);
  applyCanvasZoom(scale, canvasManager);
}

function initCanvasSize(documentManager, history) {
  const canvasManager = documentManager.canvasManager;
  const select = document.getElementById('canvas-size');
  select.addEventListener('change', async () => {
    const preset = CANVAS_PRESETS[select.value];
    if (!preset) return;
    await documentManager.resizeDocument(preset.width, preset.height);
    updateCanvasInfo(preset.width, preset.height);
    history.push();
  });
}

function syncCanvasSizeSelect(w, h) {
  const key = `${w}x${h}`;
  const select = document.getElementById('canvas-size');
  if (CANVAS_PRESETS[key]) select.value = key;
}

function updateCanvasInfo(w, h) {
  document.getElementById('canvas-info').textContent = `${w} × ${h}`;
}

export function updateHistoryButtons(history) {
  document.getElementById('btn-undo').disabled = !history.canUndo();
  document.getElementById('btn-redo').disabled = !history.canRedo();
}

export { updateCanvasInfo, fitZoom, syncCanvasSizeSelect };

function rgbToHex(color) {
  if (!color || typeof color !== 'string') return '#1d1d1f';
  if (color.startsWith('#')) {
    if (color.length === 4) {
      return `#${color[1]}${color[1]}${color[2]}${color[2]}${color[3]}${color[3]}`;
    }
    return color;
  }
  const match = color.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
  if (match) {
    const hex = n => (+n).toString(16).padStart(2, '0');
    return `#${hex(match[1])}${hex(match[2])}${hex(match[3])}`;
  }
  return '#1d1d1f';
}

function escapeHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
