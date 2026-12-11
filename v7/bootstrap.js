// V7.1.1: tải mỗi module một lần, ghi lỗi khởi động rõ ràng.
let stage = 'js-vi3/main.js';
try {
  await import('../js-vi3/main.js?v=7.1.1');
  if (!window.__app || !window.__GT_READY__) throw new Error('Module chính đã tải nhưng chưa khởi tạo ứng dụng');
  document.getElementById('bootErr')?.remove();
  stage = 'v6/ui.js';
  await import('../v6/ui.js?v=7.1.1');
  stage = 'v7/launch.js';
  await import('./launch.js?v=7.1.1');
} catch (error) {
  const message = `${stage}: ${error?.message || error}`;
  (window.__GT_ERRS__ ||= []).push(message);
  console.error('V7.1.1:', message, error);
  window.dispatchEvent(new Event('gt-boot-failed'));
} finally {
  window.__GT_BOOTING__ = false;
}
