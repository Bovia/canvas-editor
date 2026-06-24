import { styleHintZh } from './image-utils.js';

/** 通过 OpenAI DALL·E 3 生成图片 */
export async function generateWithOpenAI({ prompt, style, count, size }, apiKey) {
  const styleHint = styleHintZh(style);
  const images = [];

  for (let i = 0; i < count; i += 1) {
    const response = await fetch('https://api.openai.com/v1/images/generations', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'dall-e-3',
        prompt: prompt + styleHint,
        n: 1,
        size,
        response_format: 'b64_json',
        quality: 'standard',
      }),
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      const msg = err.error?.message || `OpenAI API 错误 (${response.status})`;
      const error = new Error(msg);
      error.status = response.status >= 500 ? 502 : 400;
      throw error;
    }

    const data = await response.json();
    const b64 = data.data?.[0]?.b64_json;
    if (b64) {
      images.push({ dataUrl: `data:image/png;base64,${b64}` });
    }
  }

  if (!images.length) {
    const error = new Error('未收到生成结果，请重试');
    error.status = 502;
    throw error;
  }

  return { images, size, provider: 'openai' };
}
