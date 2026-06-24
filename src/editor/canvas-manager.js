import { Canvas, Group, ActiveSelection, IText } from 'fabric';
import { createTextObject, createImageObject, isTextObject } from './export.js';
import {
  normalizeBackgroundState,
  applyBackgroundTransform,
  syncBackgroundStateFromObject,
  configureBackgroundControls,
  createBackgroundColorRect,
  createBackgroundImage,
  backgroundStateFromObject,
} from './background.js';
import { CANVAS_SERIALIZE_PROPS } from '../constants/serialize.js';
import { initAlignGuides } from './align-guides.js';
import {
  TEXT_PLACEHOLDER,
  applyPlaceholderState,
  getContrastTextColor,
  isEmptyOrPlaceholder,
  prepareTextForEditing,
} from '../constants/text.js';

let uid = 0;
function nextId() {
  return `el-${++uid}`;
}

/** Fabric 隐藏 textarea 挂载点（避免 append 到 body 引发页面滚动/底部白块） */
function ensureTextareaHost() {
  const host = document.getElementById('fabric-textarea-host');
  if (host) {
    IText.ownDefaults.hiddenTextareaContainer = host;
  }
}

function clampFabricTextarea() {
  const ta = document.querySelector('textarea[data-fabric="textarea"]');
  if (!ta) return;
  Object.assign(ta.style, {
    position: 'fixed',
    left: '0',
    top: '0',
    width: '1px',
    height: '1px',
    padding: '0',
    margin: '0',
    opacity: '0',
    border: 'none',
    overflow: 'hidden',
    zIndex: '-1',
  });
  try {
    ta.focus({ preventScroll: true });
  } catch {
    ta.focus();
  }
}

export class CanvasManager {
  #canvas = null;
  #width = 1080;
  #height = 1920;
  #name = '未命名设计';
  #backgroundColor = '#f5f5f7';
  #listeners = [];
  #historyPaused = false;
  #lastUploadSrc = null;
  #emptyClickStart = null;

  init(canvasEl) {
    ensureTextareaHost();

    this.#canvas = new Canvas(canvasEl, {
      width: this.#width,
      height: this.#height,
      backgroundColor: this.#backgroundColor,
      preserveObjectStacking: true,
      selection: true,
      selectionKey: ['metaKey', 'ctrlKey'],
    });

    initAlignGuides(this);

    this.#canvas.on('object:modified', e => {
      const obj = e.target;
      if (obj?.isBackground && obj.bgType === 'image') {
        syncBackgroundStateFromObject(obj, this.#width, this.#height);
      }
      this.#emit('modified');
    });
    this.#canvas.on('object:added', () => this.#emit('changed'));
    this.#canvas.on('object:removed', () => this.#emit('changed'));
    this.#canvas.on('selection:created', e => this.#emit('selection', e.selected?.[0]));
    this.#canvas.on('selection:updated', e => this.#emit('selection', e.selected?.[0]));
    this.#canvas.on('selection:cleared', () => this.#emit('selection', null));

    this.#canvas.on('mouse:down', opt => {
      if (!opt.target) {
        this.#emptyClickStart = { x: opt.scenePoint.x, y: opt.scenePoint.y };
      }
    });

    this.#canvas.on('mouse:up', opt => {
      if (!opt.target && this.#emptyClickStart) {
        const dx = Math.abs(opt.scenePoint.x - this.#emptyClickStart.x);
        const dy = Math.abs(opt.scenePoint.y - this.#emptyClickStart.y);
        if (dx < 4 && dy < 4) {
          const bg = this.getBackgroundObject();
          if (bg) {
            this.#canvas.setActiveObject(bg);
            this.#canvas.requestRenderAll();
          }
        }
      }
      this.#emptyClickStart = null;
    });

    this.#canvas.on('object:scaling', e => {
      const obj = e.target;
      if (obj?.isBackground && obj.bgType === 'image') {
        const scale = Math.max(obj.scaleX || 1, obj.scaleY || 1);
        obj.set({ scaleX: scale, scaleY: scale });
      }
    });

    this.#canvas.on('mouse:dblclick', opt => {
      const target = opt.target;
      if (isTextObject(target) && typeof target.enterEditing === 'function') {
        prepareTextForEditing(target, this.getDefaultTextColor());
        target.enterEditing();
        if (!isEmptyOrPlaceholder(target.text)) target.selectAll();
      }
    });

    this.#canvas.on('text:changed', () => this.#emit('modified'));
    this.#canvas.on('text:editing:entered', () => {
      this.#canvas.calcOffset();
      requestAnimationFrame(() => clampFabricTextarea());
    });
    this.#canvas.on('editing:exited', e => {
      const target = e.target;
      if (isTextObject(target) && isEmptyOrPlaceholder(target.text)) {
        applyPlaceholderState(target, target._savedFill || this.getDefaultTextColor());
        target.setCoords();
      }
      window.scrollTo(0, 0);
      this.#emit('modified');
      this.#emit('changed');
    });

    return this;
  }

  on(event, fn) {
    this.#listeners.push({ event, fn });
    return () => {
      this.#listeners = this.#listeners.filter(l => l.fn !== fn);
    };
  }

  #emit(event, payload) {
    for (const l of this.#listeners) {
      if (l.event === event) l.fn(payload);
    }
  }

  pauseHistory() {
    this.#historyPaused = true;
  }

  resumeHistory() {
    this.#historyPaused = false;
  }

  shouldRecordHistory() {
    return !this.#historyPaused;
  }

  get fabric() {
    return this.#canvas;
  }

  recalcOffset() {
    this.#canvas?.calcOffset();
  }

  getMeta() {
    return {
      width: this.#width,
      height: this.#height,
      name: this.#name,
      backgroundColor: this.#backgroundColor,
    };
  }

  setName(name) {
    this.#name = name;
  }

  getBackgroundObject() {
    return this.#canvas.getObjects().find(o => o.isBackground);
  }

  getDefaultTextColor() {
    const bg = this.getBackgroundObject();
    const color = bg?.bgColor || bg?.fill || this.#backgroundColor || '#f5f5f7';
    return getContrastTextColor(typeof color === 'string' ? color : '#f5f5f7');
  }

  getBackgroundState() {
    return backgroundStateFromObject(this.getBackgroundObject(), this.#backgroundColor);
  }

  getLastUploadSrc() {
    return this.#lastUploadSrc;
  }

  isActiveSelection() {
    const obj = this.getActiveObject();
    return obj?.type === 'activeselection';
  }

  isUserGroupSelected() {
    const obj = this.getActiveObject();
    return obj?.type === 'group';
  }

  canGroup() {
    const active = this.getActiveObject();
    if (!active || active.type !== 'activeselection') return false;
    return active.getObjects().filter(o => !o.isBackground).length >= 2;
  }

  canUngroup() {
    return this.isUserGroupSelected();
  }

  isBackgroundImageSelected() {
    const obj = this.getActiveObject();
    return obj?.isBackground && obj.bgType === 'image';
  }

  groupSelection() {
    const active = this.getActiveObject();
    if (!active || active.type !== 'activeselection') return false;

    const objects = active.getObjects().filter(o => !o.isBackground);
    if (objects.length < 2) return false;

    objects.forEach(obj => active.remove(obj));
    this.#canvas.remove(active);

    const group = new Group(objects, {
      id: nextId(),
      layerName: '组合',
      subTargetCheck: true,
    });
    this.#canvas.add(group);
    this.#canvas.setActiveObject(group);
    this.#canvas.requestRenderAll();
    this.#emit('changed');
    this.#emit('modified');
    return true;
  }

  ungroupSelection() {
    const group = this.getActiveObject();
    if (!group || group.type !== 'group') return false;

    const objects = [...group.getObjects()];
    this.#canvas.discardActiveObject();
    this.#canvas.remove(group);

    for (const obj of objects) {
      group.exitGroup(obj, false);
      obj._set('parent', undefined);
      obj._set('group', undefined);
      obj._set('canvas', this.#canvas);
      this.#canvas.add(obj);
      obj.setCoords();
    }

    if (objects.length > 1) {
      const selection = new ActiveSelection(objects, { canvas: this.#canvas });
      this.#canvas.setActiveObject(selection);
    } else if (objects.length === 1) {
      this.#canvas.setActiveObject(objects[0]);
    }

    this.#canvas.requestRenderAll();
    this.#emit('changed');
    this.#emit('modified');
    return true;
  }

  renameObject(obj, name) {
    if (!obj || obj.isBackground) return;
    const trimmed = (name || '').trim();
    if (!trimmed) return;
    obj.set('layerName', trimmed);
    this.#canvas.requestRenderAll();
    this.#emit('modified');
    this.#emit('changed');
  }

  resize(width, height) {
    this.#width = width;
    this.#height = height;
    this.#canvas.setDimensions({ width, height });
    this.#syncBackground();
    this.#canvas.requestRenderAll();
    this.#emit('resize');
  }

  #removeBackgroundOnly() {
    const bg = this.getBackgroundObject();
    if (bg) this.#canvas.remove(bg);
  }

  async applyBackgroundState(state) {
    const normalized = normalizeBackgroundState(state);
    this.#removeBackgroundOnly();

    if (normalized.type === 'image' && normalized.imageSrc) {
      this.#backgroundColor = '#000000';
      this.#canvas.backgroundColor = this.#backgroundColor;
      const img = await createBackgroundImage(normalized.imageSrc, this.#width, this.#height, {
        offsetX: normalized.offsetX,
        offsetY: normalized.offsetY,
        scale: normalized.scale,
      });
      this.#canvas.add(img);
    } else {
      this.#backgroundColor = normalized.color;
      this.#canvas.backgroundColor = normalized.color;
      this.#canvas.add(createBackgroundColorRect(this.#width, this.#height, normalized.color));
    }

    this.#sendBackgroundToBack();
    this.#canvas.requestRenderAll();
  }

  async setBackgroundColor(color) {
    await this.applyBackgroundState({ type: 'color', color });
    this.#emit('modified');
  }

  async setBackgroundImage(imageSrc, opts = {}) {
    await this.applyBackgroundState({
      type: 'image',
      imageSrc,
      offsetX: opts.offsetX ?? 0,
      offsetY: opts.offsetY ?? 0,
      scale: opts.scale ?? 1,
    });
    this.#emit('modified');
  }

  resetBackgroundPosition() {
    const bg = this.getBackgroundObject();
    if (!bg || bg.bgType !== 'image') return;
    bg.set({ bgOffsetX: 0, bgOffsetY: 0, bgScale: 1 });
    applyBackgroundTransform(bg, this.#width, this.#height);
    this.#canvas.requestRenderAll();
    this.#emit('modified');
  }

  async loadTemplate(template) {
    await this.loadFromPageDefinition(
      {
        background: template.background,
        elements: template.elements || [],
        canvas: template.canvas ?? null,
      },
      template.width,
      template.height,
    );
  }

  async loadFromPageDefinition(page, width, height) {
    this.pauseHistory();
    this.#canvas.clear();
    this.#width = width;
    this.#height = height;
    this.#canvas.setDimensions({ width, height });

    if (page.canvas) {
      await this.#canvas.loadFromJSON(page.canvas);
      this.#refreshBackgroundObject();
      this.#sendBackgroundToBack();
    } else {
      await this.applyBackgroundState(page.background || { type: 'color', color: '#f5f5f7' });
      for (const el of page.elements || []) {
        if (el.type === 'text') {
          const obj = createTextObject({ ...el, id: nextId() });
          this.#canvas.add(obj);
        }
      }
    }

    this.#canvas.requestRenderAll();
    this.resumeHistory();
    this.#emit('changed');
    this.#emit('resize');
  }

  addHeading() {
    const fill = this.getDefaultTextColor();
    const obj = createTextObject({
      text: '标题文字',
      left: this.#width / 2,
      top: this.#height * 0.15,
      fontSize: 56,
      fontWeight: 700,
      fill,
      originX: 'center',
      textAlign: 'center',
      layerName: '标题',
      id: nextId(),
      _savedFill: fill,
    });
    this.#canvas.add(obj);
    this.#canvas.setActiveObject(obj);
    this.#canvas.requestRenderAll();
    if (typeof obj.enterEditing === 'function') {
      obj.enterEditing();
      obj.selectAll();
    }
  }

  addBody() {
    const fill = this.getDefaultTextColor();
    const obj = createTextObject({
      text: '正文内容，双击编辑',
      left: this.#width / 2,
      top: this.#height * 0.4,
      fontSize: 24,
      fontWeight: 400,
      fill,
      originX: 'center',
      textAlign: 'center',
      lineHeight: 1.5,
      layerName: '正文',
      id: nextId(),
      _savedFill: fill,
    });
    this.#canvas.add(obj);
    this.#canvas.setActiveObject(obj);
    this.#canvas.requestRenderAll();
    if (typeof obj.enterEditing === 'function') {
      obj.enterEditing();
      obj.selectAll();
    }
  }

  async addImageFromFile(file) {
    const url = await readFileAsDataURL(file);
    await this.addImageFromUrl(url, {
      layerName: file.name.replace(/\.[^.]+$/, '') || '图片',
    });
  }

  async addImageFromUrl(url, opts = {}) {
    this.#lastUploadSrc = url;
    const obj = await createImageObject(url, {
      left: this.#width / 2 - 150,
      top: this.#height / 2 - 150,
      maxWidth: Math.min(500, this.#width * 0.6),
      layerName: opts.layerName || 'AI 图片',
      id: nextId(),
    });
    this.#canvas.add(obj);
    this.#canvas.setActiveObject(obj);
    this.#canvas.requestRenderAll();
  }

  async setBackgroundFromUrl(url) {
    await this.setBackgroundImage(url);
    return true;
  }

  async setBackgroundFromLastUpload() {
    if (!this.#lastUploadSrc) return false;
    await this.setBackgroundImage(this.#lastUploadSrc);
    return true;
  }

  getActiveObject() {
    return this.#canvas.getActiveObject();
  }

  isTextEditing() {
    const obj = this.#canvas.getActiveObject();
    return isTextObject(obj) && obj.isEditing === true;
  }

  setActiveObject(obj) {
    if (obj) {
      this.#canvas.setActiveObject(obj);
    } else {
      this.#canvas.discardActiveObject();
    }
    this.#canvas.requestRenderAll();
  }

  deleteActive() {
    const obj = this.#canvas.getActiveObject();
    if (!obj || obj.isBackground) return;

    if (obj.type === 'activeselection') {
      obj.getObjects().slice().forEach(o => {
        if (!o.isBackground) this.#canvas.remove(o);
      });
      this.#canvas.discardActiveObject();
    } else {
      this.#canvas.remove(obj);
    }
    this.#canvas.requestRenderAll();
    this.#emit('changed');
  }

  duplicateActive() {
    const obj = this.#canvas.getActiveObject();
    if (!obj || obj.isBackground) return;
    obj.clone().then(cloned => {
      cloned.set({
        left: (obj.left || 0) + 20,
        top: (obj.top || 0) + 20,
        id: nextId(),
        layerName: `${obj.layerName || '副本'} 副本`,
      });
      this.#canvas.add(cloned);
      this.#canvas.setActiveObject(cloned);
      this.#canvas.requestRenderAll();
      this.#emit('changed');
    });
  }

  toggleLockActive() {
    const obj = this.#canvas.getActiveObject();
    if (!obj || obj.isBackground) return;
    const locked = !obj.lockMovementX;
    obj.set({
      lockMovementX: locked,
      lockMovementY: locked,
      lockScalingX: locked,
      lockScalingY: locked,
      lockRotation: locked,
      hasControls: !locked,
    });
    this.#canvas.requestRenderAll();
    this.#emit('modified');
  }

  getObjects() {
    return this.#canvas.getObjects().filter(o => !o.isBackground);
  }

  moveLayer(obj, direction) {
    if (direction === 'up') this.#canvas.bringObjectForward(obj);
    else if (direction === 'down') this.#canvas.sendObjectBackwards(obj);
    else if (direction === 'top') this.#canvas.bringObjectToFront(obj);
    else if (direction === 'bottom') {
      this.#canvas.sendObjectToBack(obj);
      this.#sendBackgroundToBack();
    }
    this.#canvas.requestRenderAll();
    this.#emit('changed');
  }

  removeObject(obj) {
    if (obj.isBackground) return;
    this.#canvas.remove(obj);
    this.#canvas.requestRenderAll();
  }

  updateTextProps(props) {
    const obj = this.getEditableTextObject();
    if (!obj) return;
    obj.set(props);
    this.#canvas.requestRenderAll();
    this.#emit('modified');
  }

  getEditableTextObject() {
    const active = this.getActiveObject();
    if (isTextObject(active)) return active;
    if (active?.type === 'activeselection' && active.size() === 1) {
      const single = active.getObjects()[0];
      if (isTextObject(single)) return single;
    }
    if (active?.type === 'group' && active.size() === 1) {
      const single = active.getObjects()[0];
      if (isTextObject(single)) return single;
    }
    return null;
  }

  toJSON() {
    return this.#canvas.toJSON(CANVAS_SERIALIZE_PROPS);
  }

  async loadFromJSON(json) {
    this.pauseHistory();
    await this.#canvas.loadFromJSON(json);
    this.#refreshBackgroundObject();
    this.#sendBackgroundToBack();
    this.#canvas.requestRenderAll();
    this.resumeHistory();
    this.#emit('changed');
  }

  refreshBackgroundAfterLoad() {
    this.#refreshBackgroundObject();
    this.#sendBackgroundToBack();
    this.#canvas.requestRenderAll();
  }

  #refreshBackgroundObject() {
    const bg = this.getBackgroundObject();
    if (!bg) return;

    if (!bg.bgType) {
      bg.set({
        bgType: 'color',
        bgColor: bg.fill || this.#backgroundColor,
        bgOffsetX: 0,
        bgOffsetY: 0,
        bgScale: 1,
        bgFit: 'cover',
        isBackground: true,
        id: bg.id || 'bg-layer',
        layerName: '背景',
      });
    }

    configureBackgroundControls(bg);

    if (bg.bgType === 'image') {
      applyBackgroundTransform(bg, this.#width, this.#height);
      this.#backgroundColor = '#000000';
      this.#canvas.backgroundColor = this.#backgroundColor;
    } else {
      this.#backgroundColor = bg.bgColor || bg.fill || this.#backgroundColor;
      this.#canvas.backgroundColor = this.#backgroundColor;
      bg.set({ width: this.#width, height: this.#height, left: 0, top: 0 });
    }
  }

  #syncBackground() {
    const bg = this.getBackgroundObject();
    if (!bg) return;
    if (bg.bgType === 'image') {
      applyBackgroundTransform(bg, this.#width, this.#height);
    } else {
      bg.set({ width: this.#width, height: this.#height });
    }
  }

  #sendBackgroundToBack() {
    const bg = this.getBackgroundObject();
    if (bg) this.#canvas.sendObjectToBack(bg);
  }
}

function readFileAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export { CANVAS_SERIALIZE_PROPS };
