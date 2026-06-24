/** 文字占位与对比色 */

export const TEXT_PLACEHOLDER = '双击编辑文字';
export const PLACEHOLDER_FILL = 'rgba(134, 134, 139, 0.55)';

export function parseHexColor(color) {
  if (!color || typeof color !== 'string') return null;
  if (color.startsWith('#')) {
    let hex = color.slice(1);
    if (hex.length === 3) hex = hex.split('').map(c => c + c).join('');
    if (hex.length !== 6) return null;
    return {
      r: parseInt(hex.slice(0, 2), 16),
      g: parseInt(hex.slice(2, 4), 16),
      b: parseInt(hex.slice(4, 6), 16),
    };
  }
  const match = color.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
  if (match) return { r: +match[1], g: +match[2], b: +match[3] };
  return null;
}

export function getContrastTextColor(bgColor, light = '#ffffff', dark = '#1d1d1f') {
  const rgb = parseHexColor(bgColor);
  if (!rgb) return dark;
  const luminance = (0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b) / 255;
  return luminance < 0.55 ? light : dark;
}

export function isEmptyOrPlaceholder(text) {
  const t = (text || '').trim();
  return !t || t === TEXT_PLACEHOLDER;
}

export function applyPlaceholderState(obj, savedFill) {
  obj.set({
    text: TEXT_PLACEHOLDER,
    fill: PLACEHOLDER_FILL,
    isPlaceholder: true,
    _savedFill: savedFill,
  });
  obj.set('minWidth', Math.max(80, (obj.fontSize || 32) * 2));
}

export function prepareTextForEditing(obj, defaultFill) {
  if (!obj?.isPlaceholder && !isEmptyOrPlaceholder(obj?.text)) return;
  obj.set({
    text: '',
    fill: obj._savedFill || defaultFill,
    isPlaceholder: false,
    minWidth: Math.max(80, (obj.fontSize || 32) * 2),
  });
}
