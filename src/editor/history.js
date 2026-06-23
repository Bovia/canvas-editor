/** 撤销 / 重做栈 */

import { CANVAS_SERIALIZE_PROPS } from '../constants/serialize.js';

const MAX_HISTORY = 40;

export class HistoryManager {
  #stack = [];
  #index = -1;
  #canvas = null;
  #onChange = null;

  init(canvas, onChange) {
    this.#canvas = canvas;
    this.#onChange = onChange;
    this.#stack = [];
    this.#index = -1;
    this.push();
  }

  push() {
    if (!this.#canvas) return;
    const json = JSON.stringify(this.#canvas.toJSON(CANVAS_SERIALIZE_PROPS));
    if (this.#index >= 0 && this.#stack[this.#index] === json) return;

    this.#stack = this.#stack.slice(0, this.#index + 1);
    this.#stack.push(json);
    if (this.#stack.length > MAX_HISTORY) {
      this.#stack.shift();
    } else {
      this.#index++;
    }
    this.#notify();
  }

  undo() {
    if (!this.canUndo()) return;
    this.#index--;
    this.#restore(this.#stack[this.#index]);
  }

  redo() {
    if (!this.canRedo()) return;
    this.#index++;
    this.#restore(this.#stack[this.#index]);
  }

  canUndo() {
    return this.#index > 0;
  }

  canRedo() {
    return this.#index < this.#stack.length - 1;
  }

  #restore(jsonStr) {
    const data = JSON.parse(jsonStr);
    this.#canvas.loadFromJSON(data).then(() => {
      this.#canvas.requestRenderAll();
      this.#notify();
      this.#onChange?.('restore');
    });
  }

  #notify() {
    this.#onChange?.('stack');
  }
}
