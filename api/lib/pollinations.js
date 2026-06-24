import { parseDimensions, styleHintEn } from './image-utils.js';

const POLLINATIONS_BASE = 'https://image.pollinations.ai/prompt';
const FETCH_TIMEOUT_MS = 90_000;

function buildPollinationsUrl(prompt, width, height, seed) {
  const params = new URLSearchParams({
    width: String(width),
    height: String(height),
    nologo: 'true',
    seed: String(seed),
  });
  return `${POLLINATIONS_BASE}/${encodeURIComponent(prompt)}?${params}`;
}

async function fetchPollinationsImage(prompt, width, height, seed) {
  const url = buildPollinationsUrl(prompt, width, height, seed);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) {
      throw new Error(`Pollinations 服务错误 (${response.status})`);
    }

    const buffer = Buffer.from(await response.arrayBuffer());
    if (!buffer.length) {
      throw new Error('Pollinations 未返回图片数据');
    }

    const contentType = response.headers.get('content-type') || 'image/jpeg';
    const b64 = buffer.toString('base64');
    return { dataUrl: `data:${contentType};base64,${b64}` };
  } catch (e) {
    if (e.name === 'AbortError') {
      throw new Error('生成超时，请稍后重试');
    }
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

/** 通过 Pollinations 免费 API 生成图片 */
export async function generateWithPollinations({ prompt, style, count, size }) {
  const { width, height } = parseDimensions(size);
  const fullPrompt = `${prompt}${styleHintEn(style)}`;
  const images = [];

  for (let i = 0; i < count; i += 1) {
    const seed = Math.floor(Math.random() * 1_000_000_000);
    images.push(await fetchPollinationsImage(fullPrompt, width, height, seed + i));
  }

  return { images, size, provider: 'pollinations' };
}
