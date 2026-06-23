import { Point } from 'fabric';

const SNAP_THRESHOLD = 6;
const COLOR_CENTER = '#ff00ff';
const COLOR_EDGE = '#007aff';

/**
 * 拖拽对齐辅助线（Phase 3.1）
 * 吸附：画布中心/四边 + 其他元素边缘/中心
 */
export function initAlignGuides(canvasManager) {
  const canvas = canvasManager.fabric;
  let guideLines = [];
  let isDragging = false;

  canvas.on('object:moving', e => {
    const obj = e.target;
    if (!obj || obj.isBackground) return;
    isDragging = true;
    guideLines = snapAndCollectLines(obj, canvasManager);
  });

  const clearGuides = () => {
    isDragging = false;
    guideLines = [];
    canvas.clearContext(canvas.contextTop);
  };

  canvas.on('object:modified', clearGuides);
  canvas.on('mouse:up', clearGuides);

  canvas.on('after:render', () => {
    if (!isDragging || !guideLines.length) return;
    const ctx = canvas.contextTop;
    canvas.clearContext(ctx);
    ctx.save();
    ctx.setLineDash([4, 4]);
    for (const line of guideLines) {
      ctx.strokeStyle = line.kind === 'center' ? COLOR_CENTER : COLOR_EDGE;
      ctx.lineWidth = 1;
      ctx.beginPath();
      if (line.type === 'v') {
        ctx.moveTo(line.value + 0.5, 0);
        ctx.lineTo(line.value + 0.5, canvasManager.getMeta().height);
      } else {
        ctx.moveTo(0, line.value + 0.5);
        ctx.lineTo(canvasManager.getMeta().width, line.value + 0.5);
      }
      ctx.stroke();
    }
    ctx.restore();
  });
}

function snapAndCollectLines(obj, canvasManager) {
  const { width: cw, height: ch } = canvasManager.getMeta();
  const bounds = obj.getBoundingRect();
  const edges = {
    left: bounds.left,
    right: bounds.left + bounds.width,
    centerX: bounds.left + bounds.width / 2,
    top: bounds.top,
    bottom: bounds.top + bounds.height,
    centerY: bounds.top + bounds.height / 2,
  };

  const verticalTargets = buildVerticalTargets(canvasManager, obj);
  const horizontalTargets = buildHorizontalTargets(canvasManager, obj);

  let dx = 0;
  let dy = 0;
  const lines = [];
  let snappedX = false;
  let snappedY = false;

  for (const edge of ['left', 'right', 'centerX']) {
    if (snappedX) break;
    for (const target of verticalTargets) {
      const diff = target.value - edges[edge];
      if (Math.abs(diff) <= SNAP_THRESHOLD) {
        dx = diff;
        lines.push({ type: 'v', value: target.value, kind: target.kind });
        snappedX = true;
        break;
      }
    }
  }

  for (const edge of ['top', 'bottom', 'centerY']) {
    if (snappedY) break;
    for (const target of horizontalTargets) {
      const diff = target.value - edges[edge];
      if (Math.abs(diff) <= SNAP_THRESHOLD) {
        dy = diff;
        lines.push({ type: 'h', value: target.value, kind: target.kind });
        snappedY = true;
        break;
      }
    }
  }

  if (dx !== 0 || dy !== 0) {
    const center = obj.getCenterPoint();
    obj.setPositionByOrigin(new Point(center.x + dx, center.y + dy), 'center', 'center');
    obj.setCoords();
  }

  return lines;
}

function buildVerticalTargets(canvasManager, movingObj) {
  const { width: cw } = canvasManager.getMeta();
  const targets = [
    { value: 0, kind: 'edge' },
    { value: cw / 2, kind: 'center' },
    { value: cw, kind: 'edge' },
  ];

  for (const other of canvasManager.getObjects()) {
    if (other === movingObj || other.isBackground) continue;
    if (isChildOf(other, movingObj) || isChildOf(movingObj, other)) continue;
    const b = other.getBoundingRect();
    targets.push(
      { value: b.left, kind: 'edge' },
      { value: b.left + b.width / 2, kind: 'center' },
      { value: b.left + b.width, kind: 'edge' },
    );
  }
  return targets;
}

function buildHorizontalTargets(canvasManager, movingObj) {
  const { height: ch } = canvasManager.getMeta();
  const targets = [
    { value: 0, kind: 'edge' },
    { value: ch / 2, kind: 'center' },
    { value: ch, kind: 'edge' },
  ];

  for (const other of canvasManager.getObjects()) {
    if (other === movingObj || other.isBackground) continue;
    if (isChildOf(other, movingObj) || isChildOf(movingObj, other)) continue;
    const b = other.getBoundingRect();
    targets.push(
      { value: b.top, kind: 'edge' },
      { value: b.top + b.height / 2, kind: 'center' },
      { value: b.top + b.height, kind: 'edge' },
    );
  }
  return targets;
}

function isChildOf(obj, parent) {
  return typeof parent?.contains === 'function' && parent.contains(obj, true);
}
