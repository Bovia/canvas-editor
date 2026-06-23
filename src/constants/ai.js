export const AI_DAILY_LIMIT = 10;
export const AI_USAGE_KEY = 'canvas-ai-usage-v1';

export function getTodayUsage() {
  try {
    const raw = localStorage.getItem(AI_USAGE_KEY);
    if (!raw) return { date: todayKey(), count: 0 };
    const data = JSON.parse(raw);
    if (data.date !== todayKey()) return { date: todayKey(), count: 0 };
    return data;
  } catch {
    return { date: todayKey(), count: 0 };
  }
}

export function incrementUsage(n = 1) {
  const usage = getTodayUsage();
  usage.count += n;
  usage.date = todayKey();
  try {
    localStorage.setItem(AI_USAGE_KEY, JSON.stringify(usage));
  } catch { /* quota */ }
  return usage.count;
}

export function remainingGenerations() {
  return Math.max(0, AI_DAILY_LIMIT - getTodayUsage().count);
}

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}
