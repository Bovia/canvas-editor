import { checkAiStatus, generateImages } from '../ai/client.js';
import { remainingGenerations, AI_DAILY_LIMIT } from '../constants/ai.js';
import { toastSuccess, toastError, toastWarning } from './toast.js';

let aiAvailable = false;
let aiOffline = false;

export function initAiPanel(canvasManager) {
  const panel = document.getElementById('panel-ai');
  if (!panel) return;

  const promptEl = document.getElementById('ai-prompt');
  const styleEl = document.getElementById('ai-style');
  const countEl = document.getElementById('ai-count');
  const insertEl = document.getElementById('ai-insert-mode');
  const generateBtn = document.getElementById('ai-generate');
  const statusEl = document.getElementById('ai-status');
  const previewEl = document.getElementById('ai-preview-grid');
  const usageEl = document.getElementById('ai-usage');

  refreshUsage(usageEl);
  refreshAiStatus(statusEl, generateBtn, promptEl, styleEl, countEl, insertEl);

  generateBtn.addEventListener('click', async () => {
    const prompt = promptEl.value.trim();
    if (!prompt) {
      toastWarning('请输入图片描述');
      promptEl.focus();
      return;
    }

    if (!aiAvailable) {
      toastError(aiOffline ? '无法连接 AI 服务，请检查网络' : 'AI 服务未配置');
      return;
    }

    generateBtn.disabled = true;
    generateBtn.textContent = '生成中…';
    previewEl.innerHTML = '<p class="ai-preview-loading">正在生成，请稍候…</p>';

    try {
      const meta = canvasManager.getMeta();
      const data = await generateImages({
        prompt,
        style: styleEl.value,
        count: +countEl.value,
        width: meta.width,
        height: meta.height,
      });

      renderPreviews(previewEl, data.images, insertEl.value, canvasManager);
      refreshUsage(usageEl);
      toastSuccess(`已生成 ${data.images.length} 张图片`);
    } catch (e) {
      previewEl.innerHTML = '';
      toastError(e.message || '生成失败');
    } finally {
      generateBtn.disabled = !aiAvailable;
      generateBtn.textContent = '生成图片';
    }
  });
}

async function refreshAiStatus(statusEl, generateBtn, ...inputs) {
  const status = await checkAiStatus();
  aiAvailable = status.available === true;
  aiOffline = status.offline === true;

  if (aiAvailable) {
    if (status.mock) {
      statusEl.textContent = '演示模式：返回占位渐变图（非真实 AI）';
      statusEl.className = 'ai-status ai-status-warn';
    } else if (status.provider === 'openai') {
      statusEl.textContent = 'AI 生图已就绪（DALL·E 3）';
      statusEl.className = 'ai-status ai-status-ok';
    } else if (status.provider === 'pollinations') {
      statusEl.textContent = 'AI 生图已就绪（免费 · Pollinations）';
      statusEl.className = 'ai-status ai-status-ok';
    } else {
      statusEl.textContent = status.label ? `AI 生图已就绪（${status.label}）` : 'AI 生图已就绪';
      statusEl.className = 'ai-status ai-status-ok';
    }
    generateBtn.disabled = false;
    inputs.forEach(el => { el.disabled = false; });
  } else if (aiOffline) {
    statusEl.textContent = '无法连接 AI 服务，请检查网络后刷新';
    statusEl.className = 'ai-status ai-status-warn';
    generateBtn.disabled = true;
    inputs.forEach(el => { el.disabled = true; });
  } else {
    statusEl.textContent = 'AI 服务未启用（可配置 OPENAI_API_KEY 或启用 Pollinations）';
    statusEl.className = 'ai-status ai-status-warn';
    generateBtn.disabled = true;
    inputs.forEach(el => { el.disabled = true; });
  }
}

function refreshUsage(el) {
  if (!el) return;
  const left = remainingGenerations();
  el.textContent = `今日剩余 ${left} / ${AI_DAILY_LIMIT} 次`;
}

function renderPreviews(container, images, insertMode, canvasManager) {
  if (!images?.length) {
    container.innerHTML = '<p class="ai-preview-empty">暂无预览</p>';
    return;
  }

  container.innerHTML = images.map((img, i) => `
    <button type="button" class="ai-preview-item" data-idx="${i}" title="点击插入画布">
      <img src="${img.dataUrl}" alt="生成结果 ${i + 1}" />
    </button>
  `).join('');

  container.querySelectorAll('.ai-preview-item').forEach((btn, i) => {
    btn.addEventListener('click', async () => {
      const url = images[i].dataUrl;
      try {
        if (insertMode === 'background') {
          await canvasManager.setBackgroundFromUrl(url);
          toastSuccess('已设为背景');
        } else {
          await canvasManager.addImageFromUrl(url);
          toastSuccess('已插入画布');
        }
      } catch {
        toastError('插入失败，请重试');
      }
    });
  });
}
