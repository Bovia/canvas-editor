/** 确认对话框 — 替代原生 confirm（Phase 5） */

let overlay = null;
let resolveFn = null;

export function initConfirm() {
  overlay = document.getElementById('confirm-overlay');
  if (!overlay) return;

  document.getElementById('confirm-cancel')?.addEventListener('click', () => close(false));
  document.getElementById('confirm-ok')?.addEventListener('click', () => close(true));
  overlay.addEventListener('click', e => {
    if (e.target === overlay) close(false);
  });
}

function close(result) {
  overlay.hidden = true;
  resolveFn?.(result);
  resolveFn = null;
}

export function showConfirm(message, { title = '确认', okText = '确定', cancelText = '取消' } = {}) {
  if (!overlay) initConfirm();
  if (!overlay) return Promise.resolve(window.confirm(message));

  document.getElementById('confirm-title').textContent = title;
  document.getElementById('confirm-message').textContent = message;
  document.getElementById('confirm-ok').textContent = okText;
  document.getElementById('confirm-cancel').textContent = cancelText;
  overlay.hidden = false;

  return new Promise(resolve => {
    resolveFn = resolve;
  });
}
