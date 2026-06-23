import {
  createEmptyPage,
  createPageId,
  normalizeDocument,
  normalizeTemplate,
  capturePageFromCanvas,
} from '../models/document.js';

/** 多页文档管理：切换页时持久化 canvas 状态 */
export class DocumentManager {
  #canvasManager = null;
  #pages = [];
  #activePageIndex = 0;
  #meta = { id: null, name: '未命名设计', width: 1080, height: 1920, createdAt: null };
  #listeners = [];

  constructor(canvasManager) {
    this.#canvasManager = canvasManager;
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

  getMeta() {
    return { ...this.#meta };
  }

  setName(name) {
    this.#meta.name = name;
    this.#canvasManager.setName(name);
  }

  getPageCount() {
    return this.#pages.length;
  }

  getActivePageIndex() {
    return this.#activePageIndex;
  }

  getPages() {
    return this.#pages.map((p, i) => ({
      id: p.id,
      title: p.title,
      index: i,
      background: p.background,
    }));
  }

  async persistCurrentPage() {
    if (!this.#pages.length) return;
    const captured = capturePageFromCanvas(this.#canvasManager);
    const page = this.#pages[this.#activePageIndex];
    page.background = captured.background;
    page.canvas = captured.canvas;
  }

  async loadPageToCanvas(page) {
    const { width, height } = this.#meta;
    await this.#canvasManager.loadFromPageDefinition(page, width, height);
  }

  async switchPage(index, { onLoaded } = {}) {
    if (index < 0 || index >= this.#pages.length) return;
    if (index === this.#activePageIndex) return;

    await this.persistCurrentPage();
    this.#activePageIndex = index;
    await this.loadPageToCanvas(this.#pages[index]);
    onLoaded?.();
    this.#emit('pagechange', index);
  }

  async addPage() {
    await this.persistCurrentPage();
    const page = createEmptyPage(this.#pages.length, this.#meta.width, this.#meta.height);
    this.#pages.push(page);
    this.#activePageIndex = this.#pages.length - 1;
    await this.loadPageToCanvas(page);
    this.#emit('pageschange');
    this.#emit('pagechange', this.#activePageIndex);
  }

  async duplicatePage(index = this.#activePageIndex) {
    await this.persistCurrentPage();
    const source = this.#pages[index];
    if (!source) return;

    const copy = {
      id: createPageId(),
      title: `${source.title} 副本`,
      background: structuredClone(source.background),
      elements: structuredClone(source.elements || []),
      canvas: source.canvas ? JSON.parse(JSON.stringify(source.canvas)) : null,
    };
    this.#pages.splice(index + 1, 0, copy);
    this.#activePageIndex = index + 1;
    await this.loadPageToCanvas(copy);
    this.#emit('pageschange');
    this.#emit('pagechange', this.#activePageIndex);
  }

  async deletePage(index = this.#activePageIndex) {
    if (this.#pages.length <= 1) return false;
    await this.persistCurrentPage();
    this.#pages.splice(index, 1);
    if (this.#activePageIndex >= this.#pages.length) {
      this.#activePageIndex = this.#pages.length - 1;
    } else if (index < this.#activePageIndex) {
      this.#activePageIndex -= 1;
    }
    await this.loadPageToCanvas(this.#pages[this.#activePageIndex]);
    this.#emit('pageschange');
    this.#emit('pagechange', this.#activePageIndex);
    return true;
  }

  async movePage(from, to) {
    if (from === to || from < 0 || to < 0 || from >= this.#pages.length || to >= this.#pages.length) {
      return;
    }
    await this.persistCurrentPage();
    const [page] = this.#pages.splice(from, 1);
    this.#pages.splice(to, 0, page);

    if (this.#activePageIndex === from) {
      this.#activePageIndex = to;
    } else if (from < this.#activePageIndex && to >= this.#activePageIndex) {
      this.#activePageIndex -= 1;
    } else if (from > this.#activePageIndex && to <= this.#activePageIndex) {
      this.#activePageIndex += 1;
    }

    this.#emit('pageschange');
    this.#emit('pagechange', this.#activePageIndex);
  }

  async loadBlank(width, height, name = '未命名设计') {
    this.#meta = {
      id: crypto.randomUUID(),
      name,
      width,
      height,
      createdAt: new Date().toISOString(),
    };
    this.#canvasManager.setName(name);
    this.#pages = [createEmptyPage(0, width, height)];
    this.#activePageIndex = 0;
    await this.loadPageToCanvas(this.#pages[0]);
    this.#emit('pageschange');
    this.#emit('pagechange', 0);
  }

  async loadTemplate(template) {
    const tpl = normalizeTemplate(template);
    this.#meta = {
      id: crypto.randomUUID(),
      name: tpl.name || this.#meta.name,
      width: tpl.width,
      height: tpl.height,
      createdAt: new Date().toISOString(),
    };
    this.#canvasManager.setName(this.#meta.name);
    this.#pages = tpl.pages.map((p, i) => ({
      id: p.id || createPageId(),
      title: p.title || `第 ${i + 1} 页`,
      background: p.background,
      elements: p.elements || [],
      canvas: p.canvas ?? null,
    }));
    this.#activePageIndex = 0;
    await this.loadPageToCanvas(this.#pages[0]);
    this.#emit('pageschange');
    this.#emit('pagechange', 0);
  }

  async loadDocument(doc) {
    const normalized = normalizeDocument(doc);
    this.#meta = {
      id: normalized.meta.id || crypto.randomUUID(),
      name: normalized.meta.name || '未命名设计',
      width: normalized.meta.width || 1080,
      height: normalized.meta.height || 1920,
      createdAt: normalized.meta.createdAt || new Date().toISOString(),
    };
    this.#canvasManager.setName(this.#meta.name);
    this.#pages = normalized.pages;
    this.#activePageIndex = Math.min(
      normalized.activePageIndex ?? 0,
      Math.max(0, this.#pages.length - 1),
    );
    await this.loadPageToCanvas(this.#pages[this.#activePageIndex]);
    this.#emit('pageschange');
    this.#emit('pagechange', this.#activePageIndex);
  }

  async buildDocument() {
    await this.persistCurrentPage();
    return {
      version: '0.3',
      meta: {
        id: this.#meta.id || (this.#meta.id = crypto.randomUUID()),
        name: this.#meta.name,
        width: this.#meta.width,
        height: this.#meta.height,
        createdAt: this.#meta.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      activePageIndex: this.#activePageIndex,
      pages: this.#pages.map(p => ({
        id: p.id,
        title: p.title,
        background: p.background,
        elements: p.elements || [],
        canvas: p.canvas,
      })),
    };
  }

  async resizeDocument(width, height) {
    await this.persistCurrentPage();
    this.#meta.width = width;
    this.#meta.height = height;
    await this.#canvasManager.resize(width, height);
    const captured = capturePageFromCanvas(this.#canvasManager);
    const page = this.#pages[this.#activePageIndex];
    if (page) {
      page.background = captured.background;
      page.canvas = captured.canvas;
    }
    this.#emit('resize');
  }

  get canvasManager() {
    return this.#canvasManager;
  }
}
