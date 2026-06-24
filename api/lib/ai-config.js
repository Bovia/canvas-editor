const PROVIDER_LABELS = {
  openai: 'DALL·E 3',
  pollinations: 'Pollinations（免费）',
  mock: '演示占位图',
};

/** 解析 AI 提供方：OpenAI Key > mock 开关 > 默认 Pollinations */
export function resolveAiProvider(env = {}) {
  if (env.OPENAI_API_KEY) {
    return { available: true, provider: 'openai', mock: false, label: PROVIDER_LABELS.openai };
  }

  if (env.AI_DEV_MOCK === '1') {
    return { available: true, provider: 'mock', mock: true, label: PROVIDER_LABELS.mock };
  }

  if (env.AI_DISABLED === '1') {
    return { available: false, provider: null, mock: false, label: null };
  }

  return {
    available: true,
    provider: 'pollinations',
    mock: false,
    label: PROVIDER_LABELS.pollinations,
  };
}

export function buildAiStatus(env = {}) {
  const resolved = resolveAiProvider(env);
  return {
    available: resolved.available,
    provider: resolved.provider,
    dailyLimit: 10,
    mock: resolved.mock,
    label: resolved.label,
  };
}
