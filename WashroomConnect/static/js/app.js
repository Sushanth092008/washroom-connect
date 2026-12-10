/**
 * Washroom Connect - Shared Frontend Fetch & Formatting Utilities
 */

window.WashroomApp = (function () {
  function getCsrfToken() {
    const meta = document.querySelector('meta[name="csrf-token"]');
    return meta ? meta.getAttribute('content') || '' : '';
  }

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatDate(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  async function apiFetch(url, options = {}) {
    const headers = Object.assign(
      { 'X-CSRF-Token': getCsrfToken() },
      options.headers || {}
    );
    if (options.body && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }
    const response = await fetch(url, Object.assign({}, options, { headers }));
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data.error || `Request failed (${response.status})`);
    }
    return data;
  }

  function showAlert(el, message, isSuccess = false) {
    if (!el) return;
    el.textContent = message;
    el.classList.remove('hidden', 'alert-success');
    if (isSuccess) el.classList.add('alert-success');
  }

  function hideAlert(el) {
    if (!el) return;
    el.classList.add('hidden');
  }

  return { apiFetch, escapeHtml, formatDate, showAlert, hideAlert };
})();
