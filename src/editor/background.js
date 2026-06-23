import { Rect, FabricImage } from 'fabric';

/** 背景层序列化字段（预览 = 导出 = JSON） */
export const BG_SERIALIZE_PROPS = [
  'id',
  'layerName',
  'isBackground',
  'bgType',
  'bgColor',
  'bgImageSrc',
  'bgOffsetX',
  'bgOffsetY',
  'bgScale',
  'bgFit',
];

export function normalizeBackgroundState(bg) {
  if (!bg) {
    return { type: 'color', color: '#f5f5f7', offsetX: 0, offsetY: 0, scale: 1, fit: 'cover' };
  }
  if (bg.type === 'image') {
    return {
      type: 'image',
      imageSrc: bg.imageSrc,
      offsetX: bg.offsetX ?? 0,
      offsetY: bg.offsetY ?? 0,
      scale: bg.scale ?? 1,
      fit: 'cover',
    };
  }
  return {
    type: 'color',
    color: bg.color || bg.value || '#f5f5f7',
    offsetX: 0,
    offsetY: 0,
    scale: 1,
    fit: 'cover',
  };
}

export function computeCoverScale(imageW, imageH, canvasW, canvasH, userScale = 1) {
  const base = Math.max(canvasW / imageW, canvasH / imageH);
  return base * userScale;
}

export function computeBackgroundPlacement(imageW, imageH, canvasW, canvasH, offsetX, offsetY, userScale = 1) {
  const scale = computeCoverScale(imageW, imageH, canvasW, canvasH, userScale);
  const scaledW = imageW * scale;
  const scaledH = imageH * scale;
  const defaultLeft = (canvasW - scaledW) / 2;
  const defaultTop = (canvasH - scaledH) / 2;
  return {
    scale,
    left: defaultLeft + offsetX,
    top: defaultTop + offsetY,
  };
}

export function applyBackgroundTransform(bgObj, canvasW, canvasH) {
  if (bgObj.bgType !== 'image') return;
  const { scale, left, top } = computeBackgroundPlacement(
    bgObj.width,
    bgObj.height,
    canvasW,
    canvasH,
    bgObj.bgOffsetX ?? 0,
    bgObj.bgOffsetY ?? 0,
    bgObj.bgScale ?? 1,
  );
  bgObj.set({ scaleX: scale, scaleY: scale, left, top });
  bgObj.setCoords();
}

export function syncBackgroundStateFromObject(bgObj, canvasW, canvasH) {
  if (bgObj.bgType !== 'image') return;
  const iw = bgObj.width;
  const ih = bgObj.height;
  const baseScale = Math.max(canvasW / iw, canvasH / ih);
  const currentScale = bgObj.scaleX || 1;
  const userScale = currentScale / baseScale;
  const scaledW = iw * currentScale;
  const scaledH = ih * currentScale;
  const defaultLeft = (canvasW - scaledW) / 2;
  const defaultTop = (canvasH - scaledH) / 2;
  bgObj.set({
    bgOffsetX: (bgObj.left || 0) - defaultLeft,
    bgOffsetY: (bgObj.top || 0) - defaultTop,
    bgScale: userScale,
  });
}

export function configureBackgroundControls(bgObj) {
  if (!bgObj?.isBackground) return;
  bgObj.set({
    lockRotation: true,
    hasRotatingPoint: false,
  });
  if (bgObj.bgType === 'image') {
    bgObj.set({
      lockScalingFlip: true,
      uniformScaling: true,
    });
    bgObj.setControlsVisibility?.({ mtr: false });
  } else {
    bgObj.set({
      lockMovementX: true,
      lockMovementY: true,
      lockScalingX: true,
      lockScalingY: true,
      hasControls: false,
      selectable: true,
      evented: true,
    });
  }
}

export function createBackgroundColorRect(width, height, color) {
  return new Rect({
    left: 0,
    top: 0,
    width,
    height,
    fill: color,
    selectable: true,
    evented: true,
    lockMovementX: true,
    lockMovementY: true,
    lockScalingX: true,
    lockScalingY: true,
    lockRotation: true,
    hasControls: false,
    isBackground: true,
    bgType: 'color',
    bgColor: color,
    bgOffsetX: 0,
    bgOffsetY: 0,
    bgScale: 1,
    bgFit: 'cover',
    layerName: '背景',
    id: 'bg-layer',
  });
}

export async function createBackgroundImage(imageSrc, canvasW, canvasH, opts = {}) {
  const img = await FabricImage.fromURL(imageSrc, { crossOrigin: 'anonymous' });
  img.set({
    isBackground: true,
    bgType: 'image',
    bgImageSrc: imageSrc,
    bgOffsetX: opts.offsetX ?? 0,
    bgOffsetY: opts.offsetY ?? 0,
    bgScale: opts.scale ?? 1,
    bgFit: 'cover',
    lockRotation: true,
    lockScalingFlip: true,
    uniformScaling: true,
    hasRotatingPoint: false,
    layerName: '背景',
    id: 'bg-layer',
  });
  configureBackgroundControls(img);
  applyBackgroundTransform(img, canvasW, canvasH);
  return img;
}

export function backgroundStateFromObject(bgObj, fallbackColor = '#f5f5f7') {
  if (!bgObj) {
    return { type: 'color', color: fallbackColor, offsetX: 0, offsetY: 0, scale: 1, fit: 'cover' };
  }
  if (bgObj.bgType === 'image') {
    return {
      type: 'image',
      imageSrc: bgObj.bgImageSrc,
      offsetX: bgObj.bgOffsetX ?? 0,
      offsetY: bgObj.bgOffsetY ?? 0,
      scale: bgObj.bgScale ?? 1,
      fit: 'cover',
    };
  }
  return {
    type: 'color',
    color: bgObj.bgColor || bgObj.fill || fallbackColor,
    offsetX: 0,
    offsetY: 0,
    scale: 1,
    fit: 'cover',
  };
}
