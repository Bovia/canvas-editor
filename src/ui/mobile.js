/** 移动端只读预览门控（Phase 5） */

export function isMobileDevice() {
  return (
    window.matchMedia('(max-width: 768px)').matches ||
    /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)
  );
}

export function initMobileGate(canvasManager) {
  if (!isMobileDevice()) return false;

  const overlay = document.getElementById('mobile-overlay');
  if (overlay) overlay.hidden = false;

  canvasManager.fabric.selection = false;
  canvasManager.fabric.skipTargetFind = true;
  canvasManager.fabric.defaultCursor = 'default';
  canvasManager.fabric.hoverCursor = 'default';

  document.body.classList.add('mobile-readonly');
  return true;
}
