/**
 * Washroom Connect - Administrator Authentication & Operations Controller
 */

(function () {
  const { apiFetch, escapeHtml, showAlert, hideAlert } = window.WashroomApp;
  const pageEl = document.querySelector('[data-page]');
  if (!pageEl) return;
  const page = pageEl.getAttribute('data-page');

  // 1. Admin Login / First-run Setup
  if (page === 'login') {
    const alertEl = document.getElementById('auth-alert');
    const loginForm = document.getElementById('admin-login-form');
    const setupForm = document.getElementById('admin-setup-form');

    apiFetch('/api/auth/bootstrap-status').then((status) => {
      document.getElementById('login-email').value = status.defaultEmail;
      document.getElementById('setup-email').value = status.defaultEmail;
      if (status.needsSetup) {
        document.getElementById('auth-heading').textContent = 'Initialize Administrator Account';
        document.getElementById('auth-subtitle').textContent =
          'First-run setup: create your local administrator password (hashed with Werkzeug).';
        loginForm.classList.add('hidden');
        setupForm.classList.remove('hidden');
      }
    });

    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      hideAlert(alertEl);
      try {
        await apiFetch('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({
            email: document.getElementById('login-email').value,
            password: document.getElementById('login-password').value,
          }),
        });
        window.location.href = '/admin';
      } catch (err) {
        showAlert(alertEl, err.message);
      }
    });

    setupForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      hideAlert(alertEl);
      try {
        await apiFetch('/api/auth/setup-admin', {
          method: 'POST',
          body: JSON.stringify({
            name: document.getElementById('setup-name').value,
            email: document.getElementById('setup-email').value,
            password: document.getElementById('setup-password').value,
          }),
        });
        window.location.href = '/admin';
      } catch (err) {
        showAlert(alertEl, err.message);
      }
    });
  }

  // 2. Admin Dashboard & Washroom Management
  if (page === 'admin') {
    const alertEl = document.getElementById('admin-alert');
    const complaintsSec = document.getElementById('admin-complaints-section');
    const washroomsSec = document.getElementById('admin-washrooms-section');
    const editForm = document.getElementById('complaint-edit-form');
    let cachedComplaints = [];

    async function loadAdminData() {
      const me = await apiFetch('/api/auth/me');
      if (!me.user) {
        window.location.href = '/login';
        return;
      }
      document.getElementById('admin-identity').textContent =
        `Signed in as ${me.user.name} (${me.user.email})`;

      const stats = await apiFetch('/api/admin/stats');
      document.getElementById('adm-washrooms').textContent = stats.total_washrooms;
      document.getElementById('adm-total').textContent = stats.total_complaints;
      document.getElementById('adm-pending').textContent = stats.pending_complaints;
      document.getElementById('adm-resolved').textContent = stats.resolved_complaints;
      document.getElementById('adm-critical').textContent = stats.critical_safety_complaints;

      const params = new URLSearchParams();
      const s = document.getElementById('adm-search').value.trim();
      const st = document.getElementById('adm-filter-status').value;
      const pr = document.getElementById('adm-filter-priority').value;
      if (s) params.set('search', s);
      if (st) params.set('status', st);
      if (pr) params.set('priority', pr);

      const compData = await apiFetch(`/api/admin/complaints?${params.toString()}`);
      cachedComplaints = compData.complaints;
      const cBody = document.getElementById('admin-complaints-body');
      cBody.innerHTML = cachedComplaints
        .map(
          (c) => `
        <tr>
          <td class="mono accent">${escapeHtml(c.complaint_id)}</td>
          <td><strong>${escapeHtml(c.category)}</strong><div class="muted small">${escapeHtml(c.washroom_name)} &middot; ${escapeHtml(c.building)}</div></td>
          <td>${escapeHtml(c.priority)}</td>
          <td>${escapeHtml(c.status)}</td>
          <td class="text-right"><button type="button" class="link-btn edit-comp-btn" data-id="${escapeHtml(c.complaint_id)}">Manage</button></td>
        </tr>`
        )
        .join('');

      cBody.querySelectorAll('.edit-comp-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-id');
          const item = cachedComplaints.find((x) => x.complaint_id === id);
          if (!item) return;
          document.getElementById('edit-complaint-id').value = item.complaint_id;
          document.getElementById('edit-complaint-title').textContent = `Manage ${item.complaint_id}: ${item.category}`;
          document.getElementById('edit-complaint-desc').textContent = item.description;
          document.getElementById('edit-status').value = item.status;
          document.getElementById('edit-priority').value = item.priority;
          document.getElementById('edit-remarks').value = item.admin_remarks || '';
          editForm.classList.remove('hidden');
          editForm.scrollIntoView({ behavior: 'smooth' });
        });
      });

      const wrData = await apiFetch('/api/washrooms?include_inactive=true');
      const wBody = document.getElementById('admin-washrooms-body');
      wBody.innerHTML = wrData.washrooms
        .map(
          (w) => `
        <tr>
          <td><span class="mono muted small">${escapeHtml(w.washroom_code)}</span><br><strong>${escapeHtml(w.washroom_name)}</strong></td>
          <td>${escapeHtml(w.building)} &middot; ${escapeHtml(w.floor)}</td>
          <td>${escapeHtml(w.operational_status)}</td>
          <td class="text-right"><button type="button" class="link-btn toggle-wr-btn" data-id="${w.id}" data-active="${w.is_active}">${w.is_active ? 'Deactivate' : 'Reactivate'}</button></td>
        </tr>`
        )
        .join('');

      wBody.querySelectorAll('.toggle-wr-btn').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const id = btn.getAttribute('data-id');
          const nextActive = btn.getAttribute('data-active') === '0';
          await apiFetch(`/api/admin/washrooms/${encodeURIComponent(id)}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ is_active: nextActive ? 1 : 0 }),
          });
          showAlert(alertEl, 'Washroom status updated.', true);
          loadAdminData();
        });
      });
    }

    document.getElementById('tab-complaints-btn').addEventListener('click', () => {
      complaintsSec.classList.remove('hidden');
      washroomsSec.classList.add('hidden');
    });
    document.getElementById('tab-washrooms-btn').addEventListener('click', () => {
      complaintsSec.classList.add('hidden');
      washroomsSec.classList.remove('hidden');
    });
    document.getElementById('adm-refresh-btn').addEventListener('click', loadAdminData);
    document.getElementById('cancel-edit-complaint').addEventListener('click', () => {
      editForm.classList.add('hidden');
    });

    editForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = document.getElementById('edit-complaint-id').value;
      try {
        await apiFetch(`/api/admin/complaints/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          body: JSON.stringify({
            status: document.getElementById('edit-status').value,
            priority: document.getElementById('edit-priority').value,
            admin_remarks: document.getElementById('edit-remarks').value,
          }),
        });
        showAlert(alertEl, `Updated ${id} in SQLite.`, true);
        editForm.classList.add('hidden');
        loadAdminData();
      } catch (err) {
        showAlert(alertEl, err.message);
      }
    });

    document.getElementById('washroom-create-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const facilities = document
          .getElementById('wr-facilities')
          .value.split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        await apiFetch('/api/admin/washrooms', {
          method: 'POST',
          body: JSON.stringify({
            washroom_code: document.getElementById('wr-code').value,
            washroom_name: document.getElementById('wr-name').value,
            building: document.getElementById('wr-building').value,
            floor: document.getElementById('wr-floor').value,
            block: document.getElementById('wr-block').value,
            gender_category: document.getElementById('wr-gender').value,
            accessibility: document.getElementById('wr-access').value,
            operational_status: document.getElementById('wr-status').value,
            facilities,
            maintenance_notes: '',
          }),
        });
        e.target.reset();
        showAlert(alertEl, 'Washroom record added successfully.', true);
        loadAdminData();
      } catch (err) {
        showAlert(alertEl, err.message);
      }
    });

    document.getElementById('admin-logout-btn').addEventListener('click', async () => {
      await apiFetch('/api/auth/logout', { method: 'POST' });
      window.location.href = '/login';
    });

    loadAdminData().catch((err) => showAlert(alertEl, err.message));
  }
})();
