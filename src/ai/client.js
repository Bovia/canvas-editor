import { incrementUsage, remainingGenerations, AI_DAILY_LIMIT } from '../constants/ai.js';

const API_BASE = import.meta.env.VITE_API_BASE || '';

export async function checkAiStatus() {
  try {
    const res = await fetch(`${API_BASE}/api/ai-status`);
    if (!res.ok) return { available: false, offline: true };
    return res.json();
  } catch {
    return { available: false, offline: true };
  }
}

export async function generateImages({ prompt, style, count, width, height }) {
  const left = remainingGenerations();
  if (left <= 0) {
    throw new Error(`今日生成次数已达上限（${AI_DAILY_LIMIT} 次）`);
  }

  const actualCount = Math.min(count, left);

  const res = await fetch(`${API_BASE}/api/generate-image`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt, style, count: actualCount, width, height }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || data.hint || `请求失败 (${res.status})`);
  }

  incrementUsage(data.images?.length || actualCount);
  return data;
}
