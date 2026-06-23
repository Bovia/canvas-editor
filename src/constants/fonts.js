/** 字体白名单 — 仅允许列表内字体，避免导出缺失 */
export const FONT_WHITELIST = [
  { label: 'PingFang SC', value: 'PingFang SC, -apple-system, sans-serif' },
  { label: 'System', value: '-apple-system, BlinkMacSystemFont, sans-serif' },
  { label: 'Helvetica Neue', value: 'Helvetica Neue, Helvetica, Arial, sans-serif' },
  { label: 'Noto Sans SC', value: 'Noto Sans SC, sans-serif' },
];

export const FONT_WEIGHTS = [
  { label: '常规', value: 400 },
  { label: '半粗', value: 600 },
  { label: '粗体', value: 700 },
];

export function normalizeFontFamily(fontFamily) {
  if (!fontFamily) return FONT_WHITELIST[0].value;
  const match = FONT_WHITELIST.find(f => fontFamily.startsWith(f.label) || fontFamily === f.value);
  return match?.value ?? FONT_WHITELIST[0].value;
}
