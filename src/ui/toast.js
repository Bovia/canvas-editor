/** Toast 通知（Phase 5） */

let container = null;

export function initToast() {
  container = document.getElementById('toast-container');
}

export function toast(message, { type = 'info', duration = 3200 } = {}) {
  if (!container) initToast();
  if (!container) return;

  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.textContent = message;
  container.appendChild(el);

  requestAnimationFrame(() => el.classList.add('show'));

  const remove = () => {
    el.classList.remove('show');
    setTimeout(() => el.remove(), 200);
  };

  setTimeout(remove, duration);
  el.addEventListener('click', remove);
}

export const toastSuccess = (msg, opts) => toast(msg, { ...opts, type: 'success' });
export const toastError = (msg, opts) => toast(msg, { ...opts, type: 'error' });
export const toastWarning = (msg, opts) => toast(msg, { ...opts, type: 'warning' });
