import { Canvas, FabricText } from 'fabric';
import {
  createTextObject,
  createImageObject,
  createBackgroundRect,
} from './export.js';

let uid = 0;
function nextId() {
  return `el-${++uid}`;
}

export class CanvasManager {
  #canvas = null;
  #width = 1080;
  #height = 1920;
  #name = '未命名设计';
  #backgroundColor = '#f5f5f7';
  #listeners = new Set();
  #historyPaused = false;

  init(canvasEl) {
    this.#canvas = new Canvas(canvasEl, {
      width: this.#width,
      height: this.#height,
      backgroundColor: this.#backgroundColor,
      preserveObjectStacking: true,
      selection: true,
    });

    this.#canvas.on('object:modified', () => this.#emit('modified'));
    this.#canvas.on('object:added', () => this.#emit('changed'));
    this.#canvas.on('object:removed', () => this.#emit('changed'));
    this.#canvas.on('selection:created', e => this.#emit('selection', e.selected?.[0]));
    this.#canvas.on('selection:updated', e => this.#emit('selection', e.selected?.[0]));
    this.#canvas.on('selection:cleared', () => this.#emit('selection', null));

    this.#canvas.on('mouse:dblclick', opt => {
      const target = opt.target;
      if (target instanceof FabricText && !target.isBackground) {
        target.enterEditing();
        target.selectAll();
      }
    });

    return this;
  }

  on(event, fn) {
    this.#listeners.add({ event, fn });
    return () => this.#listeners.delete({ event, fn });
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

  resize(width, height) {
    this.#width = width;
    this.#height = height;
    this.#canvas.setDimensions({ width, height });
    this.#syncBackground();
    this.#canvas.requestRenderAll();
    this.#emit('resize');
  }

  setBackgroundColor(color) {
    this.#backgroundColor = color;
    this.#canvas.backgroundColor = color;
    const bg = this.#canvas.getObjects().find(o => o.isBackground);
    if (bg) {
      bg.set('fill', color);
    } else {
      this.#canvas.add(createBackgroundRect(this.#width, this.#height, color));
      this.#sendBackgroundToBack();
    }
    this.#canvas.requestRenderAll();
    this.#emit('modified');
  }

  async loadTemplate(template) {
    this.pauseHistory();
    this.#canvas.clear();
    this.#width = template.width;
    this.#height = template.height;
    this.#canvas.setDimensions({ width: template.width, height: template.height });

    const bgColor = template.background?.type === 'color'
      ? template.background.value
      : '#f5f5f7';
    this.#backgroundColor = bgColor;
    this.#canvas.backgroundColor = bgColor;

    const bgRect = createBackgroundRect(template.width, template.height, bgColor);
    this.#canvas.add(bgRect);

    for (const el of template.elements || []) {
      if (el.type === 'text') {
        const obj = createTextObject({ ...el, id: nextId() });
        this.#canvas.add(obj);
      }
    }

    this.#canvas.requestRenderAll();
    this.resumeHistory();
    this.#emit('changed');
    this.#emit('resize');
  }

  addHeading() {
    const obj = createTextObject({
      text: '标题文字',
      left: this.#width / 2,
      top: this.#height * 0.15,
      fontSize: 56,
      fontWeight: 700,
      fill: '#1d1d1f',
      originX: 'center',
      textAlign: 'center',
      layerName: '标题',
      id: nextId(),
    });
    this.#canvas.add(obj);
    this.#canvas.setActiveObject(obj);
    this.#canvas.requestRenderAll();
  }

  addBody() {
    const obj = createTextObject({
      text: '正文内容，双击编辑',
      left: this.#width / 2,
      top: this.#height * 0.4,
      fontSize: 24,
      fontWeight: 400,
      fill: '#1d1d1f',
      originX: 'center',
      textAlign: 'center',
      lineHeight: 1.5,
      layerName: '正文',
      id: nextId(),
    });
    this.#canvas.add(obj);
    this.#canvas.setActiveObject(obj);
    this.#canvas.requestRenderAll();
  }

  async addImageFromFile(file) {
    const url = await readFileAsDataURL(file);
    const obj = await createImageObject(url, {
      left: this.#width / 2 - 150,
      top: this.#height / 2 - 150,
      maxWidth: Math.min(500, this.#width * 0.6),
      layerName: file.name.replace(/\.[^.]+$/, '') || '图片',
      id: nextId(),
    });
    this.#canvas.add(obj);
    this.#canvas.setActiveObject(obj);
    this.#canvas.requestRenderAll();
  }

  getActiveObject() {
    return this.#canvas.getActiveObject();
  }

  isTextEditing() {
    const obj = this.#canvas.getActiveObject();
    return obj instanceof FabricText && obj.isEditing === true;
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
    if (obj && !obj.isBackground) {
      this.#canvas.remove(obj);
      this.#canvas.requestRenderAll();
    }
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
    const obj = this.getActiveObject();
    if (!(obj instanceof FabricText)) return;
    obj.set(props);
    this.#canvas.requestRenderAll();
    this.#emit('modified');
  }

  toJSON() {
    return this.#canvas.toJSON(['id', 'layerName', 'isBackground']);
  }

  async loadFromJSON(json) {
    this.pauseHistory();
    await this.#canvas.loadFromJSON(json);
    this.#sendBackgroundToBack();
    this.#canvas.requestRenderAll();
    this.resumeHistory();
    this.#emit('changed');
  }

  #syncBackground() {
    const bg = this.#canvas.getObjects().find(o => o.isBackground);
    if (bg) {
      bg.set({ width: this.#width, height: this.#height });
    }
  }

  #sendBackgroundToBack() {
    const bg = this.#canvas.getObjects().find(o => o.isBackground);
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
